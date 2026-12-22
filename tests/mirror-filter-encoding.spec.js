const { test, expect } = require('@playwright/test');

/* Mirror filter values are built into the PostgREST query string by hand. A
   user id or day that carries a reserved character must not break out of its
   filter, so each read encodes its value. */

test('the my-rank read encodes the user id', async ({ page }) => {
  const seen = [];
  await page.route('**/auth/v1/settings', r => r.fulfill({ json: { external: {} } }));
  await page.route('**/rest/v1/**', async route => {
    const url = route.request().url();
    seen.push(url);
    if (url.includes('/rpc/pilot_dossier')) { await route.fulfill({ json: null }); return; }
    await route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.evaluate(() => {
    CLOUD.user = { id: 'abc+def' };
    CLOUD.profile = { callsign: 'ACE_1' };
    return NET.paintMyRank([], 'endless');
  });
  const read = seen.find(url => url.includes('/leaderboard_global') && url.includes('user_id=eq.'));
  expect(read).toBeTruthy();
  expect(read).toContain('user_id=eq.abc%2Bdef');
  expect(read).toContain('mode=eq.endless');
});

test('the my-stats reads encode the user id', async ({ page }) => {
  const seen = [];
  await page.route('**/auth/v1/settings', r => r.fulfill({ json: { external: {} } }));
  await page.route('**/rest/v1/**', async route => {
    const url = route.request().url();
    seen.push(url);
    await route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.evaluate(async () => {
    CLOUD.user = { id: 'abc+def' };
    await CLOUD.stats();
  });
  const globalRead = seen.find(url => url.includes('/leaderboard_global'));
  const scoresRead = seen.find(url => url.includes('/player_scores'));
  expect(globalRead).toBeTruthy();
  expect(globalRead).toContain('user_id=eq.abc%2Bdef');
  expect(scoresRead).toBeTruthy();
  expect(scoresRead).toContain('user_id=eq.abc%2Bdef');
});
