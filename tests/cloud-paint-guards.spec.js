const { test, expect } = require('@playwright/test');

/* CLOUD.paint() runs again on every auth, storage, visibility and posting-mode
   change, so it must not throw on a missing element, and a render that fails
   halfway must leave the avatar picker clean enough to build on the next call. */
const boot = async page => {
  await page.route('**/auth/v1/settings', r => r.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ external: { email: true } }) }));
  await page.goto('http://127.0.0.1:8123/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof CLOUD !== 'undefined');
  await page.evaluate(() => CLOUD.open());
};

test('paint survives a missing callsign field', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    CLOUD.user = { id: 'u1', email: 'a@b.test', is_anonymous: false };
    CLOUD.profile = { callsign: 'ACE', avatar: 'vesper' };
    document.getElementById('cloudCallsign').remove();
    try {
      CLOUD.paint();
      return { threw: null, status: document.getElementById('cloudStatus').textContent };
    } catch (e) {
      return { threw: String((e && e.message) || e) };
    }
  });
  expect(r.threw).toBeNull();
  expect(r.status).toContain('worldwide boards');
});

test('avatar picker stays retryable after a failed build', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const pick = document.getElementById('avPick');
    pick.innerHTML = '';
    delete pick.dataset.built;
    const realDraw = CLOUD.drawAv;
    let n = 0;
    CLOUD.drawAv = (c, id) => {
      if (++n === 2) throw new Error('boom');
      return realDraw.call(CLOUD, c, id);
    };
    let threw = null;
    try { CLOUD.paintProfile(); } catch (e) { threw = String((e && e.message) || e); }
    const afterFail = {
      threw,
      built: pick.dataset.built || null,
      buttons: pick.querySelectorAll('button').length
    };
    CLOUD.drawAv = realDraw;
    CLOUD.paintProfile();
    return {
      afterFail,
      afterRetry: pick.querySelectorAll('button').length,
      wanted: typeof AVATARS !== 'undefined' ? AVATARS.length : -1
    };
  });
  expect(r.afterFail.threw).toBe('boom');
  expect(r.afterFail.built).toBeNull();
  expect(r.afterFail.buttons).toBe(0);
  expect(r.afterRetry).toBe(r.wanted);
});
