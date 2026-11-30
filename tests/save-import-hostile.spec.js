const { test, expect } = require('@playwright/test');

/* A save code is pasted text: every field it carries is attacker-shaped.
   Before v4.32.1 a crafted board wave or tour record reached innerHTML raw
   and ran script under the production CSP. Each hostile field below must
   arrive as inert text, and real v3/v4 codes must keep importing. */
const IMG = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
const encode = payload => Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');

async function openTitle(page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.keyboard.press('Space');
  await expect(page.locator('#s-title')).toHaveClass(/on/, { timeout: 7000 });
  const close = page.locator('#btnNotesClose');
  try {
    await close.waitFor({ state: 'visible', timeout: 2500 });
    await close.click();
  } catch { /* already seen — dialog not shown */ }
  await expect(page.locator('#s-notes')).not.toHaveClass(/on/);
}

async function importCode(page, code) {
  await page.locator('#btnHangar').click();
  await page.locator('#hgtab-yard').click();
  await page.locator('#btnImport').click();
  await page.locator('#saveCode').fill(code);
  await page.locator('#btnSaveImport').click();
  await expect(page.locator('#saveMsg')).toHaveText('Save imported. Welcome back, pilot.');
  await page.locator('#btnSaveClose').click();
}

/* draw every surface that reads imported fields */
const renderAll = page => page.evaluate(() => {
  renderBoard($('tab-scores'), 'daily', null);
  renderBoard($('tab-scores'), 'main', null);
  renderHangar();
  renderSkyLog();
  renderFeats();
});

async function expectInert(page) {
  expect(await page.locator('[onerror]').count()).toBe(0);
  expect(await page.locator('#tab-scores img, #tourWall img, #tab-sky img').count()).toBe(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
}

test('a hostile save code imports as inert text in every field', async ({ page }) => {
  const row = { n: IMG, s: 999999, w: IMG, k: IMG, p: IMG, f: IMG, m: IMG, d: IMG };
  const code = encode({
    v: 4,
    meta: {
      alloy: 0, tourBest: 99,
      tourRecords: { w0: IMG, w1: 6, ['<b>']: 4 },
      skyLog: [{ k: IMG, w: IMG, d: IMG, a: IMG, t: Date.now(), m: IMG }],
      sky: { comets: IMG, golden: IMG }
    },
    boards: { main: [row], daily: [row] },
    callsign: IMG
  });
  await openTitle(page);
  await importCode(page, code);
  await renderAll(page);
  await expectInert(page);

  await expect(page.locator('#tab-scores .wv').first()).toHaveText('W01');
  await expect(page.locator('#tab-scores .nm').first()).toContainText('<img');
  await expect(page.locator('#tourWall .tw').first()).toContainText(/sealed · wave \d+$/);
  await expect(page.locator('#tourWall .tw').nth(1)).toContainText('sealed · wave 6');
  expect(await page.evaluate(() => Object.keys(META.tourRecords))).toEqual(['w1']);
  await expect(page.locator('#tab-sky')).toContainText('W01');

  /* the cleaned state is what persisted: a reload renders it inert too */
  await openTitle(page);
  await renderAll(page);
  await expectInert(page);
});

test('valid v3 and v4 save codes still import', async ({ page }) => {
  const v3 = encode({
    v: 3,
    meta: {
      alloy: 4321, tourBest: 2, tourRecords: { w0: 12, w1: 9 },
      skyLog: [{ k: 'comet', w: 4, d: 1, a: 30, t: 1700000000000, m: 'endless' }]
    },
    boards: { main: [{ n: 'ACE', s: 12345, w: 7, k: 'vesper' }] },
    callsign: 'ACE'
  });
  await openTitle(page);
  await importCode(page, v3);
  await renderAll(page);
  await expect(page.locator('#tab-scores .nm').first()).toContainText('ACE');
  await expect(page.locator('#tab-scores .wv').first()).toHaveText('W07');
  await expect(page.locator('#tourWall .tw').nth(1)).toContainText('sealed · wave 9');
  await expect(page.locator('#tab-sky')).toContainText('W04');
  expect(await page.evaluate(() => META.alloy)).toBe(4321);

  /* export what v3 restored (a v4 code), wipe the device, restore from it */
  await page.locator('#hgtab-yard').click();
  await page.locator('#btnExport').click();
  const v4 = await page.locator('#saveCode').inputValue();
  expect(JSON.parse(Buffer.from(v4, 'base64').toString('utf8')).v).toBe(4);
  await page.locator('#btnSaveClose').click();
  await page.evaluate(() => localStorage.clear());

  await openTitle(page);
  expect(await page.evaluate(() => META.alloy)).toBe(0);
  await importCode(page, v4);
  await renderAll(page);
  await expect(page.locator('#tab-scores .nm').first()).toContainText('ACE');
  await expect(page.locator('#tab-scores .wv').first()).toHaveText('W07');
  await expect(page.locator('#tourWall .tw').nth(1)).toContainText('sealed · wave 9');
  expect(await page.evaluate(() => [META.alloy, META.tourRecords.w0, META.skyLog.length])).toEqual([4321, 12, 1]);
});
