const { test, expect } = require('@playwright/test');

/* AU.gate(key, ms) answers true when that voice already fired inside the
   window. Every sfx bank entry returns on a true gate. The per-family death
   voice inverted that test, so the first kill of a family was silent and a
   swarm re-fired the same voice on every call. This pins the contract: the
   first death of a family plays, the next one inside the window does not. */
test('a death voice plays once, then holds its gate', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof AU !== 'undefined' && typeof AU.death === 'function');
  const result = await page.evaluate(() => {
    const realTone = AU.tone, realHiss = AU.hiss, wasReady = AU.ready, lastAt = AU.lastAt;
    const realCtx = AU.ctx;
    let played = 0;
    AU.ready = true;
    AU.ctx = { currentTime: 0 };   // headless has no audio graph: the voices are counted, not played
    AU.lastAt = {};
    AU.tone = () => { played++; };
    AU.hiss = () => { played++; };
    try {
      AU.death('drone', 1);        // light frame: the pop voice
      const first = played;
      AU.death('drone', 1);        // same family, inside the 70 ms window
      const second = played;
      AU.death('warden', 1);       // another family keeps its own gate
      const third = played;
      return { first, second, third };
    } finally {
      AU.tone = realTone; AU.hiss = realHiss; AU.ready = wasReady; AU.lastAt = lastAt; AU.ctx = realCtx;
    }
  });
  expect(result.first).toBeGreaterThan(0);
  expect(result.second).toBe(result.first);
  expect(result.third).toBeGreaterThan(result.first);
});
