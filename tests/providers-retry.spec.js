const { test, expect } = require('@playwright/test');

/* A failed providers lookup must not be cached: the next account-panel open
   retries it, and a successful answer is kept for later opens. */
test('a failed providers lookup is retried on the next call', async ({ page }) => {
  let calls = 0;
  await page.route('**/auth/v1/settings', async route => {
    calls++;
    if (calls === 1) return route.fulfill({ status: 503, json: { error: 'down' } });
    return route.fulfill({ json: { external: { google: true } } });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof CLOUD === 'object' && typeof CLOUD.providers === 'function');
  const results = await page.evaluate(async () => {
    const first = await CLOUD.providers(200);
    const second = await CLOUD.providers(200);
    const third = await CLOUD.providers(200);
    return { first, second, third };
  });
  expect(results.first).toEqual({});
  expect(results.second).toEqual({ google: true });
  expect(results.third).toEqual({ google: true });
  expect(calls).toBe(2);
});
