const { test, expect } = require('@playwright/test');

/* A stalled auth settings request must not hang the account panel.
   The route hangs far longer than the timeout the test asks for. */
test('a stalled providers request times out', async ({ page }) => {
  await page.route('**/auth/v1/settings', route => new Promise(resolve => {
    setTimeout(() => { route.fulfill({ json: { external: {} } }).catch(() => {}).finally(resolve); }, 4000);
  }));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof CLOUD === 'object' && typeof CLOUD.providers === 'function');
  const started = Date.now();
  const result = await page.evaluate(() => CLOUD.providers(80));
  expect(result).toEqual({});
  expect(Date.now() - started).toBeLessThan(2000);
});
