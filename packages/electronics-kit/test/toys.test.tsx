import { act, draw, find, named, press, words } from "./page";

import assert from "node:assert/strict";
import { test } from "node:test";

import { BitSwitches } from "../src/bits";
import { CircuitBuilder, circuitBoard } from "../src/circuit";
import { TinyCpu, cpuProgram } from "../src/cpu";
import { LogicGates, singleGate } from "../src/gates";
import { OnePixel, pixelColor } from "../src/pixel";

/** What a toy told the page. */
function listener() {
  const told: string[] = [];
  return {
    told,
    onUse: () => void told.push("used"),
    onPass: () => void told.push("passed"),
  };
}
const goal = () => find(".splat-frame")!.getAttribute("data-goal");

test("bit switches make a number, and tell the page once", async () => {
  const { told, ...page } = listener();
  await draw(<BitSwitches bits={4} targets={[5]} {...page} />);
  assert.equal(goal(), "open");
  await press("Switch worth 4", "Switch worth 1");
  assert.match(words(), /Yes! You made 5\./);
  assert.deepEqual(told, ["used"]);
  await press("Finish");
  assert.equal(goal(), "done");
  assert.deepEqual(told, ["used", "passed"]);
  await press("Start again");
  assert.equal(goal(), "open");
  assert.deepEqual(told, ["used", "passed"]);
});

test("bit switches with nothing to make are free play", async () => {
  await draw(<BitSwitches show="letter" />);
  assert.equal(goal(), null);
  await press("Switch worth 64", "Switch worth 1");
  assert.match(words(".splat-toy-readouts"), /65.*A/);
});

test("a gate lights its lamp, and fills in its table", async () => {
  const { told, ...page } = listener();
  const circuit = singleGate("and", ["Key", "Code"]);
  await draw(<LogicGates circuit={circuit} goal="lamp" {...page} />);
  await press("Key");
  assert.equal(goal(), "open");
  await press("Code");
  assert.match(words(), /You lit the lamp!/);
  assert.deepEqual(told, ["used", "passed"]);
});

test("a pixel mixes a color", async () => {
  await draw(<OnePixel targets={[pixelColor("red")!]} />);
  const red = find('[data-channel="red"] input') as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )!.set!.call(red, "255");
    red.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  assert.match(words(), /You matched red!/);
  await press("Finish");
  assert.equal(goal(), "done");
  assert.match(words(), /You matched every color!/);
});

test("the CPU does one line for each step, and goes back to line 1", async () => {
  await draw(<TinyCpu program={cpuProgram("add-two-numbers")!} />);
  const next = () => words("[data-next] .splat-toy-line-number");
  assert.equal(next(), "Line 1");
  await press("Step");
  assert.equal(next(), "Line 2");
  assert.match(words(".splat-frame-bar"), /1 step/);
  await press("Reset");
  assert.equal(next(), "Line 1");
});

test("a circuit's gaps are filled, and its bulb lights", async () => {
  const { told, ...page } = listener();
  await draw(
    <CircuitBuilder board={circuitBoard("build-the-loop")!} {...page} />,
  );
  await press(/Gap A: Empty$/, "Wire", /Gap B: Empty$/, "Bulb");
  assert.equal(goal(), "open");
  await press(/Gap C: Empty$/, "Wire");
  assert.equal(goal(), "done");
  assert.deepEqual(told, ["used", "passed"]);
});

test("the page names a toy, says what to do, and dresses its frame", async () => {
  await draw(
    <BitSwitches
      title="Count to 255"
      about="Try every switch."
      frame={{
        kind: "Math",
        logo: <a href="https://example.test">Example</a>,
        tools: <button>Share</button>,
        className: "mine",
        "data-place": "lesson-1",
      }}
    />,
  );
  assert.equal(words(".splat-frame-title"), "Count to 255");
  assert.equal(words(".splat-frame-kind"), "Math");
  assert.equal(words(".splat-frame-logo"), "Example");
  assert.match(words(".splat-toy-about"), /Try every switch\./);
  assert.ok(named("Share"));
  assert.ok(find('.splat-frame.mine[data-place="lesson-1"]'));
});
