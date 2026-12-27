const { test, expect } = require('@playwright/test');

/* A controller's Start button used to walk out of any dialog: on the title
   it launched a run from behind the settings panel, and while flying it
   toggled pause under the boon draft or the game-over screen. The keyboard
   already refuses action keys behind a dialog (onKeyDown reads the modal
   stack), so Start must read the same stack. The pause menu stays a toggle. */
test('pad Start stays out of an open dialog, then works again', async ({ page }) => {
  await page.addInitScript(() => {
    window.padTest = { start: false };
    const pad = {
      connected: true, index: 0, id: 'test pad',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    navigator.getGamepads = () => {
      pad.buttons[9] = { pressed: window.padTest.start, value: window.padTest.start ? 1 : 0 };
      return [pad];
    };
  });
  await page.goto('/', { waitUntil: 'load' });
  await page.keyboard.press('Space');
  await expect(page.locator('#s-title')).toHaveClass(/on/, { timeout: 9000 });

  const withDialog = await page.evaluate(() => {
    $('s-set').classList.add('on');
    window.padTest.start = false; pollGamepad();   // sample: Start is up
    window.padTest.start = true; pollGamepad();    // edge: Start pressed behind the panel
    return { state: GAME.state, panel: $('s-set').classList.contains('on') };
  });
  expect(withDialog.state, 'Start must not launch a run from behind a dialog').toBe('title');
  expect(withDialog.panel, 'the dialog stays up').toBe(true);

  const afterDialog = await page.evaluate(() => {
    $('s-set').classList.remove('on');
    window.padTest.start = false; pollGamepad();
    window.padTest.start = true; pollGamepad();
    return GAME.state;
  });
  expect(afterDialog, 'the same press works once the dialog is gone').not.toBe('title');
});
