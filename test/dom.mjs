/**
 * The few DOM parts the charts touch, with a 2D context that records calls.
 * Enough to draw every chart in Node. It is not a browser: no layout, no CSS.
 */
class Style {
  setProperty(name, value) {
    this[name] = value;
  }
  getPropertyValue(name) {
    return this[name] ?? "";
  }
  removeProperty(name) {
    delete this[name];
  }
}

export class FakeElement {
  children = [];
  dataset = {};
  style = new Style();
  attributes = {};
  listeners = {};
  parent = null;
  text = "";
  className = "";
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    const names = new Set();
    this.classList = {
      add: (name) => names.add(name),
      remove: (name) => names.delete(name),
      toggle: (name, on = !names.has(name)) => (on ? names.add(name) : names.delete(name)),
      contains: (name) => names.has(name),
    };
    if (tag === "canvas") this.context = recorder(this);
  }
  get isConnected() {
    return this.parent !== null;
  }
  get textContent() {
    return this.text + this.children.map((child) => child.textContent).join(" ");
  }
  set textContent(value) {
    this.children = [];
    this.text = String(value);
  }
  append(...nodes) {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }
  appendChild(node) {
    this.append(node);
    return node;
  }
  replaceChildren(...nodes) {
    this.text = "";
    this.children = [];
    this.append(...nodes);
  }
  contains(node) {
    return node === this || this.children.some((child) => child.contains(node));
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }
  toggleAttribute(name, on = !(name in this.attributes)) {
    if (on) this.attributes[name] = "";
    else delete this.attributes[name];
  }
  after(...nodes) {
    this.parent?.append(...nodes);
  }
  get clientWidth() {
    return size.w;
  }
  get clientHeight() {
    return this.className === "cc-zoom-strip" ? 32 : size.h;
  }
  offsetLeft = 0;
  offsetTop = 0;
  removeAttribute(name) {
    delete this.attributes[name];
  }
  addEventListener(type, handler, options) {
    (this.listeners[type] ??= []).push(handler);
    options?.signal?.addEventListener("abort", () => this.removeEventListener(type, handler));
  }
  removeEventListener(type, handler) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((item) => item !== handler);
  }
  fire(type, event = {}) {
    for (const handler of this.listeners[type] ?? []) handler({ preventDefault() {}, ...event });
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, right: size.w, bottom: size.h, width: size.w, height: size.h };
  }
  getContext() {
    return this.context;
  }
}

/** CSS size that every fake element reports. */
export const size = { w: 600, h: 270 };

/** A real canvas throws here. It ignores NaN in paths, and so do the tests. */
function refuse(name, args) {
  const bad = args.some((value) => typeof value === "number" && !Number.isFinite(value));
  if (name.endsWith("Gradient") && bad) throw new TypeError(`${name}(${args}): not finite`);
  const radii = { arc: [2], arcTo: [4], ellipse: [2, 3], createRadialGradient: [2, 5] }[name] ?? [];
  if (!bad && radii.some((at) => args[at] < 0)) throw new RangeError(`${name}(${args}): negative radius`);
}

function recorder(canvas) {
  const log = [];
  const state = { font: "", fillStyle: "", strokeStyle: "" };
  const gradient = (name, args) => {
    refuse(name, args);
    log.push(["gradient", ...args]);
    return {
      addColorStop(at, color) {
        if (!(at >= 0 && at <= 1)) throw new RangeError(`addColorStop(${at})`);
        if (!color || /NaN|undefined|null/.test(color)) throw new SyntaxError(`addColorStop(${color})`);
        log.push(["stop", at, color]);
      },
    };
  };
  return new Proxy(
    {
      canvas,
      log,
      measureText: (text) => ({ width: String(text).length * 6 }),
      getLineDash: () => [],
      createLinearGradient: (...args) => gradient("createLinearGradient", args),
      createRadialGradient: (...args) => gradient("createRadialGradient", args),
    },
    {
      get: (target, name) =>
        target[name] ??
        state[name] ??
        ((...args) => {
          refuse(name, args);
          log.push([name, ...args.map((v) => (Array.isArray(v) ? v.join() : v))]);
        }),
      set: (_target, name, value) => {
        state[name] = value;
        log.push(["set", name, typeof value === "object" ? "gradient" : value]);
        return true;
      },
    },
  );
}

const frames = [];
const observer = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const document = new FakeElement("document");
Object.assign(document, {
  createElement: (tag) => new FakeElement(tag),
  body: new FakeElement("body"),
  documentElement: new FakeElement("html"),
  hidden: false,
});
const media = { matches: false, addEventListener() {}, removeEventListener() {} };

Object.assign(globalThis, {
  document,
  HTMLElement: FakeElement,
  ResizeObserver: observer,
  IntersectionObserver: observer,
  MutationObserver: observer,
  getComputedStyle: (el) => el.style,
  requestAnimationFrame: (callback) => frames.push(callback),
  cancelAnimationFrame() {},
});
globalThis.window = Object.assign(new FakeElement("window"), {
  devicePixelRatio: 1,
  innerWidth: 1200,
  innerHeight: 800,
  matchMedia: () => media,
});

/** Run the queued animation frames, and those they queue, up to `count` rounds. */
export function runFrames(count = 1) {
  for (let i = 0; i < count && frames.length > 0; i++) {
    for (const callback of frames.splice(0)) callback(performance.now() + i * 16);
  }
}
