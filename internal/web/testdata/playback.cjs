// Runs the real app.js against a minimal page and checks step playback.
// Called by TestPlayback in static_test.go.
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function element() {
  const classes = new Set();
  return {
    style: {}, dataset: {}, options: [], value: "5", textContent: "", innerHTML: "",
    scrollTop: 0, clientHeight: 100, parentElement: { scrollTop: 0, clientHeight: 100, getBoundingClientRect: () => ({ top: 0 }) },
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, on = !classes.has(c)) => (on ? classes.add(c) : classes.delete(c), on),
    },
    addEventListener() {}, appendChild() {}, prepend() {}, setAttribute() {},
    getBoundingClientRect: () => ({ top: 0 }),
    querySelector: element,
    querySelectorAll: () => [],
    insertAdjacentHTML() {}, remove() {}, replaceChildren() {}, append() {},
  };
}

const page = {};
const timers = [];
const listeners = {};
const requests = [];
const context = {
  console, URL,
  document: {
    getElementById: (id) => (page[id] ??= element()),
    createElement: element,
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    body: element(),
    documentElement: element(),
  },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
  scrollTo: (_, y) => { context.scrollY = y; },
  setTimeout: (fn) => timers.push(fn),
  clearTimeout: (id) => { timers[id - 1] = null; },
  fetch: () => new Promise((resolve) => requests.push(resolve)),
};
context.window = context;
vm.createContext(context);
const animations = fs.readdirSync(path.join(__dirname, "../static")).filter((f) => /^anim-.*\.js$/.test(f));
for (const file of ["learn.js", "app.js", ...animations]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static", file), "utf8"), context, { filename: file });
}
const { AlgorithmAnimator, SandboxAnimator } = vm.runInContext("({ AlgorithmAnimator, SandboxAnimator })", context);

function runTimers() {
  while (timers.some(Boolean)) {
    const i = timers.findIndex(Boolean);
    const fn = timers[i];
    timers[i] = null;
    fn();
  }
}

for (const [Animator, button] of [[AlgorithmAnimator, "anim-play"], [SandboxAnimator, "sandbox-play"]]) {
  const a = new Animator(element(), null, element(), {});
  a.steps = [{ state: "one" }, { state: "two" }, { state: "three" }];

  a.togglePlay();
  assert.equal(page[button].textContent, "Pause", `${button} while playing`);
  runTimers();
  assert.equal(a.currentStep, 2, `${button} reaches the last step`);
  assert.equal(page[button].textContent, "Play", `${button} after the last step`);

  a.togglePlay();
  assert.equal(a.currentStep, 0, `${button} on the last step replays from the start`);
  assert.equal(a.isPlaying, true);
  a.pause();
  assert.equal(page[button].textContent, "Play", `${button} after pausing`);

  a.steps = [];
  a.togglePlay();
  assert.equal(a.isPlaying, false, `${button} with nothing to play`);
}

const sandbox = new SandboxAnimator(element(), null, element(), {});
sandbox.executionTrace = { steps: [{ lineNum: 1 }, { lineNum: 2 }] };
sandbox.buildStepsFromTrace();
sandbox.clear();
sandbox.reset();
assert.equal(sandbox.steps.length, 0, "Reset after Clear must not bring the old run back");
assert.equal(page["sandbox-step-counter"].textContent, "Step 0/0");

// The shape detect_array_highlights in tracer.py sends.
const cells = sandbox.renderArray([4, 7, 9], { pointers: { mid: 1 }, window: null, annotations: [] });
assert.match(cells, /ptr-mid/, "the sandbox marks pointers on the array");

context.document.getElementById("code-lines").innerHTML = "chapter code";
context.document.getElementById("sandbox-code").classList.add("hidden");
vm.runInContext("initSandboxAnimator()", context);
vm.runInContext("sandboxState.animator.setCode('x = 1')", context);
assert.equal(page["code-lines"].innerHTML, "chapter code", "the sandbox must leave the chapter's code alone");
assert.equal(page["sandbox-code"].classList.contains("hidden"), false, "without CodeMirror the textarea is the editor");

// Every lesson animation must get from its first step to its last.
const registry = vm.runInContext("animationRegistry", context);
assert.ok(Object.keys(registry).length >= 30, "animations are registered");
for (const [id, Animator] of Object.entries(registry)) {
  const a = new Animator(element(), element(), element(), {});
  assert.doesNotThrow(() => {
    a.mount();
    a.steps.forEach((_, i) => a.goToStep(i));
  }, `animation ${id}`);
  assert.ok(a.steps.length > 1, `animation ${id} has steps`);
}

// A view opens at its top; a deliberate return goes back to where it was left.
function scrollTo(y) {
  context.scrollY = y;
  listeners.scroll.forEach((fn) => fn());
}
const place = vm.runInContext("placeView", context);
place("lesson");
scrollTo(700);
place("practice-list");
assert.equal(context.scrollY, 0, "a tool opens at its top");
scrollTo(1500);
place("problem");
assert.equal(context.scrollY, 0, "a problem opens at its description");
scrollTo(300);
place("practice-list", true);
assert.equal(context.scrollY, 1500, "Problems returns to the same place in the list");
place("lesson", true);
assert.equal(context.scrollY, 700, "closing a tool returns to the same place in the lesson");

// The last problem clicked wins, however late the others load.
(async () => {
  requests.length = 0;
  vm.runInContext('openProblem("slow"); openProblem("fast")', context);
  const reply = (id) => ({ ok: true, json: async () => ({ id, title: id, difficulty: "Easy", testCases: [], starterCode: {} }) });
  requests[1](reply("fast"));
  await new Promise(setImmediate);
  requests[0](reply("slow"));
  await new Promise(setImmediate);
  assert.equal(vm.runInContext("practiceState.currentProblem.id", context), "fast");
})().catch((e) => { console.error(e); process.exit(1); });
