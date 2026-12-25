const { test, expect } = require('@playwright/test');

/* Alt-tabbing away with a key held sends no keyup: the browser keeps the key
   down in the page's bookkeeping. The run pauses, but returning to the game
   left the ship drifting and firing until the pilot pressed and released that
   key again. A lost focus must drop every held key. */
test('a held key is dropped when the window loses focus', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof INPUT !== 'undefined' && typeof GAME !== 'undefined');
  const r = await page.evaluate(() => {
    const key = (type, code, k) =>
      window.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true }));
    key('keydown', 'KeyA', 'a');
    key('keydown', 'Space', ' ');
    const held = { a: INPUT.keys.KeyA === true, space: INPUT.keys.Space === true };
    window.dispatchEvent(new Event('blur'));
    const after = { a: INPUT.keys.KeyA === true, space: INPUT.keys.Space === true };
    /* the keyboard must work again straight away, with no stale repeat */
    key('keydown', 'KeyD', 'd');
    const again = INPUT.keys.KeyD === true;
    key('keyup', 'KeyD', 'd');
    return { held, after, again, cleared: INPUT.keys.KeyD === false };
  });
  expect(r.held).toEqual({ a: true, space: true });   // the keys did register
  expect(r.after).toEqual({ a: false, space: false }); // and focus loss released them
  expect(r.again).toBe(true);                          // a later press still works
  expect(r.cleared).toBe(true);
});
