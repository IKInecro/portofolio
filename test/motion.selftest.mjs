import test from "node:test";
import assert from "node:assert/strict";
import {
  screenMotion,
  staggerIndex,
  motionAllowed,
  lockNav,
  unlockNav,
  isNavLocked,
  transitionScreen,
  swapPanel,
  flipFrom,
} from "../js/motion.js";

test("arah transisi forward dan back", () => {
  assert.deepEqual(screenMotion("forward"), { enterX: 28, exitX: -18 });
  assert.deepEqual(screenMotion("back"), { enterX: -28, exitX: 18 });
});

test("stagger dibatasi delapan item", () => {
  assert.equal(staggerIndex(0, 8), 0);
  assert.equal(staggerIndex(7, 8), 7);
  assert.equal(staggerIndex(20, 8), 7);
});

test("nav lock bisa dibuka tutup", () => {
  unlockNav();
  assert.equal(isNavLocked(), false);
  lockNav();
  assert.equal(isNavLocked(), true);
  unlockNav();
});

test("reduced motion mematikan animasi", async () => {
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  assert.equal(motionAllowed(), false);
  let calls = 0;
  const el = { animate: () => { calls += 1; return { finished: Promise.resolve(), cancel() {} }; } };
  await transitionScreen({ animate: el.animate }, el, "forward");
  await swapPanel(el, () => {});
  assert.equal(calls, 0);
  delete globalThis.window;
});

test("swapPanel tetap menjalankan update tanpa Web Animations API", async () => {
  let updated = false;
  await swapPanel({}, () => { updated = true; });
  assert.equal(updated, true);
});

test("flipFrom aman tanpa Web Animations", async () => {
  const resolved = await flipFrom(null, null);
  assert.equal(resolved, undefined);
});
