// Runtime smoke test: evaluate js/main.js against a minimal DOM stub so a
// temporal-dead-zone or top-level crash fails the suite instead of shipping.
// Run as a child process so the stubs never leak into the other tests.

const noop = () => {};

function fakeElement() {
  return {
    style: { setProperty: noop },
    classList: { add: noop, remove: noop, toggle: noop },
    dataset: {},
    hidden: false,
    inert: false,
    childElementCount: 0,
    addEventListener: noop,
    removeEventListener: noop,
    setAttribute: noop,
    removeAttribute: noop,
    append: noop,
    appendChild: noop,
    replaceChildren: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: noop,
    closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }),
    style: { setProperty: noop },
    contains: () => false,
    tagName: "DIV",
  };
}

const menuList = fakeElement();

globalThis.document = {
  body: { dataset: {} },
  activeElement: null,
  getElementById: (id) => (id === "menuList" ? menuList : null),
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => fakeElement(),
};

globalThis.window = {
  location: { hash: "#menu" },
  history: { replaceState: noop, pushState: noop, back: noop },
  addEventListener: noop,
  removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop }),
  setTimeout: () => 0,
  clearTimeout: noop,
};

globalThis.localStorage = { getItem: () => null, setItem: noop };

globalThis.Audio = class {
  constructor() {
    this.preload = "";
    this.volume = 1;
  }
  cloneNode() {
    return { volume: 1, play: () => Promise.resolve() };
  }
  play() {
    return Promise.resolve();
  }
};

globalThis.Image = class {
  constructor() {
    this.complete = true;
    this.naturalWidth = 1;
    this.onload = null;
    this.onerror = null;
  }
  set src(value) {
    this._src = value;
    if (this.onload) this.onload();
  }
  get src() {
    return this._src;
  }
  decode() {
    return Promise.resolve();
  }
};

// Stop the loader's 20s fallback timer from keeping the process alive.
globalThis.setTimeout = () => 0;
globalThis.clearTimeout = noop;

try {
  await import("../js/main.js");
  console.log("main.js evaluated without throwing");
} catch (error) {
  console.error(error && error.stack ? error.stack : error);
  process.exitCode = 1;
}
