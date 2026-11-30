/* tools/xss-audit.js — per-operand innerHTML audit used by deadscan.js.

   Every `.innerHTML =` right-hand side, and every return value of the markup
   helpers the audit trusts, is tokenized. Each operand beside a binary `+`
   (at any depth: map callbacks, ternary arms, nested groups) and the sink's
   own value must be one of:
     - a string or number literal, or a unary/arithmetic numeric expression;
     - a call to an escaping or numeric helper (SAFE_CALLS, Math.*);
     - pad2()/String() of an operand that itself passes;
     - `.length`, `.toFixed()`, or a `.join()` of a chain whose own
       concatenations were audited;
     - a bare local identifier or an UPPER_CASE repo constant.
   Anything else — a member read or index on data (`r.w`, `x['w' + i]`), or
   a call the audit cannot see into — is a finding unless an allowlist entry
   in deadscan.js names that exact operand with a review date and reason.

   Known limit: markup assembled into a local before the sink (`head`, `dot`)
   is trusted as a bare identifier; only the expression at the sink is read. */

const SAFE_CALLS = new Set(['esc', 'fmt', 'fmtScore', 'padN', 'toRoman', 'fitChip', 'avatarUrl',
  'rowHtml', 'moreHtml', 'avIcon', 'encodeURIComponent', 'Number', 'parseInt', 'parseFloat']);
/* calls whose result is their argument's text — the argument must pass */
const PASS_THROUGH = new Set(['pad2', 'String']);
/* helpers trusted above whose return values are audited like sinks */
const MARKUP_HELPERS = ['rowHtml', 'moreHtml', 'avIcon', 'fitChip'];
const KEYWORDS = new Set(['return', 'typeof', 'void', 'case', 'else', 'new', 'in', 'of', 'delete', 'throw']);

function tokenize(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < s.length && s[j] !== c) { if (s[j] === '\\') j++; j++; }
      out.push({ t: 'str', v: s.slice(i, j + 1) }); i = j + 1; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < s.length && /[\w$]/.test(s[j])) j++;
      out.push({ t: 'id', v: s.slice(i, j) }); i = j; continue;
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(s[i + 1] || ''))) {
      let j = i; while (j < s.length && /[\w.]/.test(s[j])) j++;
      out.push({ t: 'num', v: s.slice(i, j) }); i = j; continue;
    }
    const three = s.slice(i, i + 3), two = s.slice(i, i + 2);
    if (['===', '!==', '...'].includes(three)) { out.push({ t: 'op', v: three }); i += 3; continue; }
    if (['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '++', '--', '?.', '+=', '-='].includes(two)) {
      out.push({ t: 'op', v: two }); i += 2; continue;
    }
    out.push({ t: 'op', v: c }); i++;
  }
  return out;
}

const isOpen = v => v === '(' || v === '[' || v === '{';
const isClose = v => v === ')' || v === ']' || v === '}';
const norm = ops => ops.reduce((s, o, k) =>
  s + (k && /^[\w$]/.test(o.v) && /[\w$]$/.test(ops[k - 1].v) ? ' ' : '') + o.v, '');

/* a `+` is binary when the token before it ends an operand */
function binaryPlus(tk, k) {
  if (tk[k].v !== '+') return false;
  const p = tk[k - 1];
  if (!p) return false;
  if (p.t === 'str' || p.t === 'num') return true;
  if (p.t === 'id') return !KEYWORDS.has(p.v);
  return p.v === ')' || p.v === ']';
}

/* indices whose `+` sits inside an escaping call's arguments: esc('M' + t.lvl) */
function escapedMask(tk) {
  const mask = new Array(tk.length).fill(false), stack = [];
  for (let k = 0; k < tk.length; k++) {
    const v = tk[k].v;
    if (isOpen(v)) {
      const callee = v === '(' && tk[k - 1] && tk[k - 1].t === 'id' ? tk[k - 1].v : null;
      const viaMath = callee && tk[k - 2] && tk[k - 2].v === '.' && tk[k - 3] && tk[k - 3].v === 'Math';
      const esc = !!callee && (viaMath || (SAFE_CALLS.has(callee) && !(tk[k - 2] && tk[k - 2].v === '.')));
      stack.push(esc || (stack.length && stack[stack.length - 1]));
    } else if (isClose(v)) stack.pop();
    mask[k] = stack.length ? stack[stack.length - 1] : false;
  }
  return mask;
}

const STOP = new Set([',', '?', ':', '=>', ';', '=', '||', '&&', '??', '+', '+=', '-=']);
function operandsAround(tk, k) {
  let depth = 0, a = k - 1;
  for (; a >= 0; a--) {
    const v = tk[a].v;
    if (isClose(v)) { depth++; continue; }
    if (isOpen(v)) { if (depth === 0) break; depth--; continue; }
    if (depth === 0 && (STOP.has(v) || (tk[a].t === 'id' && KEYWORDS.has(v) && v !== 'new' && v !== 'typeof'))) break;
  }
  let b = k + 1;
  depth = 0;
  for (; b < tk.length; b++) {
    const v = tk[b].v;
    if (isOpen(v)) { depth++; continue; }
    if (isClose(v)) { if (depth === 0) break; depth--; continue; }
    if (depth === 0 && STOP.has(v) && !(b === k + 1 && v === '+')) break;
  }
  return [tk.slice(a + 1, k), tk.slice(k + 1, b)];
}

/* split at depth-0 tokens matching pred; returns [parts, separators] */
function splitTop(ops, pred) {
  const parts = [[]], seps = [];
  let depth = 0;
  for (let k = 0; k < ops.length; k++) {
    const v = ops[k].v;
    if (isOpen(v)) depth++;
    else if (isClose(v)) depth--;
    if (depth === 0 && !isClose(v) && pred(ops, k)) { seps.push(v); parts.push([]); continue; }
    parts[parts.length - 1].push(ops[k]);
  }
  return [parts, seps];
}
function matchClose(ops, k) {
  let depth = 0;
  for (let j = k; j < ops.length; j++) {
    if (isOpen(ops[j].v)) depth++;
    else if (isClose(ops[j].v) && --depth === 0) return j;
  }
  return -1;
}

/* what reaches the markup when this expression is concatenated or assigned */
function classify(ops) {
  while (ops.length && ops[0].v === '(' && matchClose(ops, 0) === ops.length - 1) ops = ops.slice(1, -1);
  if (!ops.length) return [];
  const [q] = splitTop(ops, (o, k) => o[k].v === '?');
  if (q.length > 1) {
    const rest = ops.slice(q[0].length + 1);
    let depth = 0, nest = 0, cut = -1;
    for (let k = 0; k < rest.length; k++) {
      const v = rest[k].v;
      if (isOpen(v)) depth++; else if (isClose(v)) depth--;
      else if (depth === 0 && v === '?') nest++;
      else if (depth === 0 && v === ':') { if (nest === 0) { cut = k; break; } nest--; }
    }
    if (cut < 0) return [norm(ops)];
    return classify(rest.slice(0, cut)).concat(classify(rest.slice(cut + 1)));
  }
  const [alt] = splitTop(ops, (o, k) => o[k].v === '||' || o[k].v === '??');
  if (alt.length > 1) return alt.flatMap(classify);
  const [and] = splitTop(ops, (o, k) => o[k].v === '&&');
  if (and.length > 1) return classify(and[and.length - 1]);
  const [plus] = splitTop(ops, binaryPlus);
  if (plus.length > 1) return [];                       // each operand is audited at its own `+`
  const [arith] = splitTop(ops, (o, k) => /^[-*/%]$/.test(o[k].v) && k > 0 &&
    (o[k - 1].t !== 'op' || o[k - 1].v === ')' || o[k - 1].v === ']'));
  if (arith.length > 1) return [];                      // - * / % always yield a number
  return atomSafe(ops) ? [] : [norm(ops)];
}

function atomSafe(ops) {
  const s = norm(ops), first = ops[0];
  if (ops.length === 1 && first.t === 'str') return !(first.v[0] === '`' && first.v.includes('${'));
  if (ops.length === 1 && (first.t === 'num' || first.t === 'id')) return true;
  if (['+', '-', '!', '~'].includes(first.v) || first.v === 'typeof' || first.v === 'void') return true;
  if (/^Math\.\w+\(/.test(s) || /\.length$/.test(s) || /\.toFixed\([^)]*\)$/.test(s)) return true;
  if (first.t === 'id' && ops[1] && ops[1].v === '(') {
    if (SAFE_CALLS.has(first.v)) return true;
    const close = matchClose(ops, 1);
    if (PASS_THROUGH.has(first.v) && close === ops.length - 1) return classify(ops.slice(2, -1)).length === 0;
  }
  if (/\.join\([^()]*\)$/.test(s) && ops.some(o => o.v === 'map' || o.v === 'filter')) return true;
  if (/^[A-Z][A-Z0-9_]*(\.[A-Za-z_$][\w$]*)*$/.test(s)) return true;
  return false;
}

/* all unsafe operands in an expression that ends up in markup */
function auditExpression(src) {
  const tk = tokenize(src), mask = escapedMask(tk), bad = classify(tk.slice());
  for (let k = 0; k < tk.length; k++) {
    if (!binaryPlus(tk, k) || mask[k]) continue;
    for (const side of operandsAround(tk, k)) bad.push(...classify(side));
  }
  return [...new Set(bad)];
}

/* from i, read to the depth-0 `;` (or the closing bracket that ends the
   enclosing expression); with block=true read one balanced { } instead */
function takeExpr(src, i, block) {
  let depth = 0, inStr = null, j = i;
  for (; j < src.length && j - i < 6000; j++) {
    const c = src[j];
    if (inStr) { if (c === '\\') { j++; continue; } if (c === inStr) inStr = null; continue; }
    if (c === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); if (j < 0) j = src.length; continue; }
    if (c === '/' && src[j + 1] === '*') { j = src.indexOf('*/', j + 2) + 1; if (j <= 0) j = src.length; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break;
      depth--;
      if (block && depth === 0) return src.slice(i, j + 1);
    } else if (c === ';' && depth === 0 && !block) break;
  }
  return src.slice(i, j);
}

function findSinks(src) {
  const re = /\.innerHTML\s*\+?=/g, out = [];
  let m;
  while ((m = re.exec(src))) out.push({ line: lineOf(src, m.index), expr: takeExpr(src, re.lastIndex, false) });
  return out;
}

/* return values of the trusted markup helpers defined in this source */
function findHelperReturns(src, names = MARKUP_HELPERS) {
  const out = [];
  for (const name of names) {
    const arrow = new RegExp('(?:const|let)\\s+' + name + '\\s*=\\s*(?:\\([^)]*\\)|[\\w$]+)\\s*=>\\s*', 'g');
    const decl = new RegExp('function\\s+' + name + '\\s*\\([^)]*\\)\\s*', 'g');
    for (const re of [arrow, decl]) {
      let m;
      while ((m = re.exec(src))) {
        const at = re.lastIndex, line = lineOf(src, m.index);
        if (src[at] !== '{') { out.push({ name, line, expr: takeExpr(src, at, false) }); continue; }
        const body = takeExpr(src, at, true), ret = /\breturn\b/g;
        let r;
        while ((r = ret.exec(body))) out.push({ name, line, expr: takeExpr(body, ret.lastIndex, false) });
      }
    }
  }
  return out;
}

function lineOf(src, i) { return src.slice(0, i).split('\n').length; }

/* allow entries: { file, op: string | RegExp, reviewed, why }; `used` collects hits */
function auditSource(src, file, allow = [], used = new Set()) {
  const fails = [];
  const check = (where, expr) => {
    for (const op of auditExpression(expr)) {
      const hit = allow.find(a => a.file === file && (a.op instanceof RegExp ? a.op.test(op) : a.op === op));
      if (hit) used.add(hit);
      else fails.push(file + ':' + where + ': unescaped operand `' + op + '`');
    }
  };
  for (const s of findSinks(src)) check(s.line, s.expr);
  for (const h of findHelperReturns(src)) check(h.line + ' (' + h.name + ')', h.expr);
  return fails;
}

module.exports = { SAFE_CALLS, MARKUP_HELPERS, tokenize, auditExpression, findSinks, findHelperReturns, auditSource };
