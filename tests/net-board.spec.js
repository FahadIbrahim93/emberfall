const { test, expect } = require('@playwright/test');

test('local board rows cut names before escaping and show a missing name as blank', async ({ page }) => {
  await page.route('**/auth/v1/settings', r => r.fulfill({ json: { external: {} } }));
  await page.route('**/rest/v1/**', r => r.fulfill({ json: [] }));
  await page.goto('/');
  const names = await page.evaluate(() => {
    DB.set('board.main', [
      { n: 'abcdefghij<&', s: 1200, w: 2 },
      { n: null, s: 900, w: 1 }
    ]);
    const el = document.getElementById('globalBoard');
    renderBoard(el, 'main', null);
    return [...el.querySelectorAll('.nm')].map(node => node.textContent);
  });
  expect(names[0]).toBe('abcdefghij<&');
  expect(names[1]).toBe('');
});

test('avatar profile lookups encode each user id', async ({ page }) => {
  const seen = [];
  await page.route('**/auth/v1/settings', r => r.fulfill({ json: { external: {} } }));
  await page.route('**/rest/v1/**', async route => {
    const url = route.request().url();
    seen.push(url);
    if (url.includes('/rpc/standings_page')) {
      await route.fulfill({
        json: {
          watermark: '2026-11-11T00:00:00.000Z',
          rows: [{
            place: 1, source_mode: 'endless', user_id: 'abc+def', callsign: 'ACE_1',
            score: '1200', wave: 3, ship: 'vesper', paint: 'gold'
          }]
        }
      });
      return;
    }
    await route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.evaluate(() => NET.renderMirrorBoards());
  await expect.poll(() => seen.some(url => url.includes('/rest/v1/profiles'))).toBe(true);
  const profileRead = seen.find(url => url.includes('/rest/v1/profiles'));
  expect(profileRead).toBeTruthy();
  expect(profileRead).toContain('id=in.(abc%2Bdef)');
});
