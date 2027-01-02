const { test, expect } = require('@playwright/test');

/* The rank is the count of pilots ahead. PostgREST returns the count in
   content-range, so the rows themselves are waste: ask for one row only. */
test('the rank count asks for one row, not the whole board', async ({ page }) => {
  await page.goto('/pilot.html');
  const r = await page.evaluate(async () => {
    const seen = [];
    const realFetch = window.fetch;
    window.fetch = (u, init) => {
      const h = (init && init.headers) || {};
      seen.push({ url: String(u), range: h.Range || h.range || null, prefer: h.Prefer || h.prefer || null });
      return Promise.resolve(new Response('[]', { status: 200, headers: { 'content-range': '0-0/4' } }));
    };
    try { await mirrorMainRank('1200'); } finally { window.fetch = realFetch; }
    return seen;
  });
  expect(r.length).toBe(1);
  expect(r[0].url).toContain('/rest/v1/leaderboard_global?mode=eq.endless&score=gt.1200&select=user_id');
  expect(r[0].range).toBe('0-0');
  expect(r[0].prefer).toBe('count=exact');
});
