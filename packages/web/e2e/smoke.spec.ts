import { test, expect, type Page, type ConsoleMessage } from '@playwright/test';

// E2e smoke suite (AGENTS.md §2): assert CHEAPLY AND PRECISELY in code — zero console errors and
// expected DOM present — as the primary pass/fail signal. Screenshots are saved as artifacts only;
// we never READ them to decide pass/fail.
//
// WHY this exists: `@react-three/fiber@9` + `@react-three/drei@10` require React 19. Under React 18
// the R3F reconciler read a missing React internal AT IMPORT TIME and white-screened the ENTIRE app
// (`Cannot read properties of undefined (reading 'S') ... createReconciler`). Because the crash was
// at import, even the hub (which never touches R3F) went blank. The sidescroller-canvas assertion
// below is the one that would have gone red on that bug.

const SCREENSHOT_DIR = 'e2e/screenshots';

// A page-scoped sink for the two failure channels that a white-screen crash shows up on:
//   - `console` messages of type 'error' (React/R3F throw here)
//   - `pageerror` (uncaught exceptions bubble here — this is where the reconciler TypeError landed)
// We record the FULL text so a failure report shows the actual error, not just a count.
function collectErrors(page: Page): { errors: string[] } {
  const errors: string[] = [];
  page.on('console', (msg: ConsoleMessage) => {
    if (msg.type() === 'error') errors.push(`[console.error] ${msg.text()}`);
  });
  page.on('pageerror', (err: Error) => {
    errors.push(`[pageerror] ${err.message}`);
  });
  return { errors };
}

// Enter the Realm from the hub landing screen: fill a name and click through. The app then connects
// over ws and renders the hub door list once the server's `welcome` arrives.
async function enterRealm(page: Page): Promise<void> {
  await page.goto('/');
  const nameInput = page.getByPlaceholder('your name');
  await expect(nameInput).toBeVisible();
  await nameInput.fill('e2e-tester');
  await page.getByRole('button', { name: /Enter the Realm/i }).click();
}

test('hub loads clean — zero console errors, both doors present', async ({ page }) => {
  const { errors } = collectErrors(page);

  await enterRealm(page);

  // The hub renders a `.door` button per Place. Assert the two POC doors by their real names so this
  // fails if the door list didn't render (the white-screen symptom) OR if a Place went missing.
  const triviaDoor = page.locator('.door', { hasText: 'Trivia Night' });
  const coinDoor = page.locator('.door', { hasText: 'Coin Dash' });
  await expect(triviaDoor).toBeVisible();
  await expect(coinDoor).toBeVisible();

  await page.screenshot({ path: `${SCREENSHOT_DIR}/hub.png`, fullPage: true });

  // Primary signal: no error surfaced on either channel while rendering the hub.
  expect(errors, `console/page errors on hub:\n${errors.join('\n')}`).toEqual([]);
});

test('trivia renders clean — zero console errors, question + options present', async ({ page }) => {
  const { errors } = collectErrors(page);

  await enterRealm(page);
  await page.locator('.door', { hasText: 'Trivia Night' }).click();

  // Trivia view: an <h2> holds the question and each choice is an `.option` button (Room.tsx). The
  // first question is deterministic server-side ('Which planet is known as the Red Planet?').
  const question = page.locator('.game h2');
  await expect(question).toBeVisible();
  await expect(question).toHaveText(/\?$/); // a real question string ends with '?'
  const options = page.locator('.option');
  await expect(options).toHaveCount(4); // seeded questions each have 4 options

  await page.screenshot({ path: `${SCREENSHOT_DIR}/trivia.png`, fullPage: true });

  expect(errors, `console/page errors in trivia:\n${errors.join('\n')}`).toEqual([]);
});

test('sidescroller renders clean — zero console errors, WebGL canvas has non-zero size', async ({
  page,
}) => {
  const { errors } = collectErrors(page);

  await enterRealm(page);
  await page.locator('.door', { hasText: 'Coin Dash' }).click();

  // THE regression assertion: the R3F <Canvas> must mount a real <canvas> with a non-zero drawing
  // surface. Under the React-18 bug the whole app was blank, so this canvas never existed.
  const canvas = page.locator('.orthoWorld canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box, 'canvas should have a layout box').not.toBeNull();
  expect(box!.width, 'canvas width').toBeGreaterThan(0);
  expect(box!.height, 'canvas height').toBeGreaterThan(0);

  await page.screenshot({ path: `${SCREENSHOT_DIR}/sidescroller.png`, fullPage: true });

  expect(errors, `console/page errors in sidescroller:\n${errors.join('\n')}`).toEqual([]);
});

test('coin rain renders through the engine facade — zero console errors, OrthoWorld canvas has non-zero size', async ({
  page,
}) => {
  const { errors } = collectErrors(page);

  await enterRealm(page);
  await page.locator('.door', { hasText: 'Coin Rain' }).click();

  // Coin Rain renders WITHOUT touching Three — it composes the <OrthoWorld> facade, which mounts the
  // same `.sidescroller` wrapper + R3F <canvas>. This asserts the facade actually produced a real,
  // sized WebGL surface for a game that never imports Three (POC-CHARTER row 13).
  const canvas = page.locator('.orthoWorld canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box, 'canvas should have a layout box').not.toBeNull();
  expect(box!.width, 'canvas width').toBeGreaterThan(0);
  expect(box!.height, 'canvas height').toBeGreaterThan(0);

  await page.screenshot({ path: `${SCREENSHOT_DIR}/coinrain.png`, fullPage: true });

  expect(errors, `console/page errors in coin rain:\n${errors.join('\n')}`).toEqual([]);
});
