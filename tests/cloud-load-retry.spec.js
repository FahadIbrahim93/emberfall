const { test, expect } = require('@playwright/test');

/* One failed client start must not stick for the whole session.
   The first createClient call throws; the next load() must try again. */
test('a failed client start is retried on the next load', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof CLOUD === 'object' && typeof CLOUD.load === 'function');
  const result = await page.evaluate(async () => {
    CLOUD.sb = null; CLOUD.loading = null; CLOUD.user = null;
    let calls = 0;
    window.supabase = {
      createClient() {
        calls++;
        if (calls === 1) throw new Error('boom');
        return { auth: { onAuthStateChange() { } } };
      }
    };
    const first = await CLOUD.load();
    const second = await CLOUD.load();
    return { first: first ? 'client' : 'null', second: second ? 'client' : 'null', calls };
  });
  expect(result.first).toBe('null');
  expect(result.second).toBe('client');
  expect(result.calls).toBe(2);
});
