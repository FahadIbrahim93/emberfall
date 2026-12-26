const { test, expect } = require('@playwright/test');

/* A browser drops the screen wake lock when the page hides. Returning to the
   game must ask for a fresh lock instead of keeping a stale released one. */
test('screen wake lock is re-acquired after the browser releases it', async ({ page }) => {
  await page.addInitScript(() => {
    window.wakeTest = { requests: 0, released: 0, active: null };
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async () => {
          wakeTest.requests++;
          const listeners = [];
          const lock = {
            released: false,
            release: async () => {
              lock.released = true;
              wakeTest.released++;
              listeners.forEach(fn => fn());
            },
            addEventListener: (type, fn) => { if (type === 'release') listeners.push(fn); }
          };
          wakeTest.active = lock;
          return lock;
        }
      }
    });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof keepAwake === 'function');
  const result = await page.evaluate(async () => {
    keepAwake(true);
    await new Promise(r => setTimeout(r, 20));
    const first = wakeTest.requests;
    await wakeTest.active.release();          // browser drops the lock, e.g. tab hidden
    keepAwake(true);                          // resuming should request a new lock
    await new Promise(r => setTimeout(r, 20));
    const second = wakeTest.requests;
    keepAwake(false);
    await new Promise(r => setTimeout(r, 20));
    return { first, second, released: wakeTest.released, activeReleased: wakeTest.active.released };
  });
  expect(result.first).toBe(1);
  expect(result.second).toBe(2);
  expect(result.released).toBe(2);
  expect(result.activeReleased).toBe(true);
});
