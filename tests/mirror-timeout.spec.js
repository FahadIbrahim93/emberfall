const { test, expect } = require('@playwright/test');

/* A stalled mirror request must reject so the board can show its fallback.
   The route hangs far longer than the timeout the test asks for. */
test('a stalled mirror request times out', async ({ page }) => {
  await page.route('**/rest/v1/slow-probe*', route => new Promise(resolve => {
    setTimeout(() => { route.fulfill({ json: [] }).catch(() => {}).finally(resolve); }, 4000);
  }));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof mirrorJson === 'function');
  const started = Date.now();
  const result = await page.evaluate(() => mirrorJson('/rest/v1/slow-probe', { timeoutMs: 80 })
    .then(() => 'resolved', e => String(e && e.message || e)));
  expect(result).toBe('mirror timeout');
  expect(Date.now() - started).toBeLessThan(2000);
});
