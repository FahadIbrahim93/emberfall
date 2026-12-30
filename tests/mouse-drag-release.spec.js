const { test, expect } = require('@playwright/test');

/* v4.32.1 — a mouse press on the field must survive leaving the window.
   onCanvasPointerDown set INPUT.mouseDown with no pointer capture, so a
   press that ended outside the page never delivered pointerup: no mouseup
   reaches the document when the button comes up over browser chrome or
   another window, and the ship kept firing until the player clicked again.
   Capture the mouse pointer on press so the release always arrives. */

async function playing(page) {
  await page.goto('/', { waitUntil: 'load' });
  await page.keyboard.press('Space');                      // arm
  await expect(page.locator('#s-title')).toHaveClass(/on/, { timeout: 9000 });
  await page.getByRole('button', { name: /Launch intercept/i }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForTimeout(500);   // past the title fade, which covers the field
}

async function pressField(page) {
  const box = await page.locator('#game').boundingBox();
  await page.evaluate(() => {
    window.__pid = null;
    document.getElementById('game').addEventListener('pointerdown', e => { window.__pid = e.pointerId; }, true);
  });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}

test('a mouse press captures the pointer, so a release outside the window stops fire', async ({ page }) => {
  await playing(page);
  await pressField(page);
  // the press is live: the weapon holds fire until the button comes up
  expect(await page.evaluate(() => INPUT.mode)).toBe('mouse');
  expect(await page.evaluate(() => INPUT.mouseDown)).toBe(true);
  const pid = await page.evaluate(() => window.__pid);
  expect(pid, 'the press must carry a pointer id').not.toBeNull();
  expect(await page.evaluate(id => document.getElementById('game').hasPointerCapture(id), pid),
    'a mouse press must capture the pointer so pointerup still arrives off-window').toBe(true);
  await page.mouse.up();
  expect(await page.evaluate(() => INPUT.mouseDown), 'releasing the button stops fire').toBe(false);
  // the browser drops the capture on pointerup; nothing is left holding it
  expect(await page.evaluate(() => {
    const cv = document.getElementById('game');
    for (let id = 0; id < 8; id++) if (cv.hasPointerCapture(id)) return true;
    return false;
  }), 'the capture must not outlive the press').toBe(false);
});
