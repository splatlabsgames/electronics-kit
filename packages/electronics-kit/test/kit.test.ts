import assert from "node:assert/strict";
import test from "node:test";

import {
  AMPS_BURN,
  KIT_BOARDS,
  KIT_PARTS,
  type KitGame,
  type KitMove,
  type KitState,
  MOST_PLACED,
  PORT_ROOM,
  boardJunctions,
  chipSeat,
  fanSpin,
  freeGame,
  kitKeeps,
  kitKeepsTime,
  kitMove,
  kitOffers,
  kitRestore,
  kitRoom,
  kitSays,
  kitStart,
  kitTick,
  lampWarmth,
  runKit,
  solveKit,
} from "../src/engine";

const small = freeGame("small");
const medium = freeGame("medium");

/** The board `seconds` later, or as it is when its goal is reached. */
function wait(game: KitGame, state: KitState, seconds: number): KitState {
  let now = state;
  for (let done = 0; done < seconds && !now.reached; done += 0.04)
    now = kitTick(game, now, 0.04);
  return now;
}

function build(game: KitGame, moves: readonly KitMove[]): KitState {
  return moves.reduce<KitState>(
    (state, move) => kitMove(game, state, move),
    kitStart(game),
  );
}

function near(actual: number, expected: number, within: number, what = "") {
  assert.ok(
    Math.abs(actual - expected) <= within,
    `${what} ${actual} is not within ${within} of ${expected}`,
  );
}

test("the sums share a push between two resistors", () => {
  // 9 volts over 1000 and 2000 ohms: 3 milliamps, and 6 volts in the middle.
  const solved = solveKit(3, 0, [
    { kind: "source", plus: 1, minus: 0, volts: 9, ohms: 0.001 },
    { kind: "resistor", a: 1, b: 2, ohms: 1000 },
    { kind: "resistor", a: 2, b: 0, ohms: 2000 },
  ]);
  assert.ok(solved.settled);
  near(solved.volts[2]!, 6, 0.001, "the middle");
  near(solved.amps[1]!, 0.003, 0.00001, "the current");
  near(solved.amps[0]!, 0.003, 0.00001, "out of the battery");
});

test("the sums settle with a diode, either way round", () => {
  const diode = { saturation: 2.3e-18, slope: 0.05 };
  const forward = solveKit(3, 0, [
    { kind: "source", plus: 1, minus: 0, volts: 4.5, ohms: 0.5 },
    { kind: "resistor", a: 1, b: 2, ohms: 220 },
    { kind: "diode", a: 2, b: 0, ...diode },
  ]);
  assert.ok(forward.settled);
  // About 1.8 volts across the diode, and the rest across the resistor.
  near(forward.volts[2]!, 1.8, 0.1, "across the diode");
  near(forward.amps[2]!, forward.amps[1]!, 1e-6, "one current in the loop");
  const backward = solveKit(3, 0, [
    { kind: "source", plus: 1, minus: 0, volts: 4.5, ohms: 0.5 },
    { kind: "resistor", a: 1, b: 2, ohms: 220 },
    { kind: "diode", a: 0, b: 2, ...diode },
  ]);
  assert.ok(backward.settled);
  near(backward.amps[1]!, 0, 1e-6, "nothing gets through");
});

test("a loose end and a short are answers, not errors", () => {
  const loose = solveKit(4, 0, [
    { kind: "source", plus: 1, minus: 0, volts: 4.5, ohms: 0.5 },
    { kind: "resistor", a: 1, b: 2, ohms: 0.01 },
  ]);
  assert.ok(loose.volts.every(Number.isFinite));
  near(loose.amps[0]!, 0, 1e-6, "out of the battery");
  const short = solveKit(2, 0, [
    { kind: "source", plus: 1, minus: 0, volts: 4.5, ohms: 0.5 },
    { kind: "resistor", a: 1, b: 0, ohms: 0.01 },
  ]);
  assert.ok(short.amps[0]! > 8);
});

test("the small board has its ports and one row of breadboard", () => {
  const board = KIT_BOARDS.find((each) => each.id === "small")!;
  const junctions = boardJunctions(board);
  assert.equal(
    new Set(junctions.map((each) => each.id)).size,
    junctions.length,
  );
  assert.ok(junctions.some((each) => each.id === "battery.plus"));
  assert.equal(junctions.filter((each) => !each.builtIn).length, board.rows);
  assert.equal(board.numbers, false);
  // Its own parts, then the fun ones.
  assert.deepEqual(kitOffers(small), [
    "wire",
    "resistor",
    "led",
    "fan",
    "sign",
    "lamp",
  ]);
});

test("an LED with a resistor lights, and a bigger resistor dims it", () => {
  const lit = (size: string) => {
    const state = build(small, [
      { place: "resistor", at: ["battery.plus", "row1"], pick: size },
      { place: "led", at: ["row1", "battery.minus"] },
    ]);
    return runKit(small, state);
  };
  const bright = lit("small");
  assert.equal(bright.things[1]!.level, "bright");
  near(bright.things[1]!.amps, 0.012, 0.002, "the LED's current");
  assert.equal(bright.lit, 1);
  assert.equal(bright.why, null);
  assert.equal(kitSays(bright), "Electricity is going round.");
  assert.equal(lit("medium").things[1]!.level, "dim");
  assert.equal(lit("big").things[1]!.level, "dim");
});

test("an LED with no resistor burns out, and a new one burns again", () => {
  const moves: KitMove[] = [
    { place: "wire", at: ["battery.plus", "row1"] },
    { place: "led", at: ["row1", "battery.minus"] },
  ];
  const state = build(small, moves);
  assert.deepEqual(state.burnt, [2]);
  const run = runKit(small, state);
  assert.equal(run.lit, 0);
  assert.equal(run.hot, false);
  assert.ok(run.things[1]!.burnt);
  assert.match(kitSays(run), /burnt out/);
  assert.deepEqual(kitMove(small, state, { mend: 2 }).burnt, [2]);
  // With a resistor in the path, the new one is safe.
  const mended = [
    { remove: 1 },
    { place: "resistor", at: ["battery.plus", "row1"] },
    { mend: 2 },
  ].reduce((now, move) => kitMove(small, now, move as KitMove), state);
  assert.deepEqual(mended.burnt, []);
  assert.equal(runKit(small, mended).lit, 1);
  assert.ok(runKit(small, mended).things[1]!.amps < AMPS_BURN);
});

test("a wire across the battery is too hot", () => {
  const run = runKit(
    small,
    build(small, [{ place: "wire", at: ["battery.plus", "battery.minus"] }]),
  );
  assert.ok(run.hot);
  assert.equal(run.why, null);
  assert.match(kitSays(run), /^Too hot!/);
});

test("the block says why no LED is lit", () => {
  const why = (moves: KitMove[]) => runKit(small, build(small, moves)).why;
  assert.equal(why([]), "empty");
  assert.equal(why([{ place: "wire", at: ["battery.plus", "row1"] }]), "path");
  const loop: KitMove[] = [
    { place: "wire", at: ["battery.plus", "switch.a"] },
    { place: "wire", at: ["switch.b", "button.a"] },
    { place: "resistor", at: ["button.b", "row1"] },
    { place: "led", at: ["row1", "battery.minus"] },
  ];
  assert.equal(why(loop), "switch");
  assert.equal(why([...loop, { set: "switch", on: true }]), "button");
  assert.equal(
    why([...loop, { set: "switch", on: true }, { set: "button", on: true }]),
    null,
  );
  assert.equal(
    why([
      { place: "resistor", at: ["battery.plus", "row1"] },
      { place: "led", at: ["battery.minus", "row1"] },
    ]),
    "backwards",
  );
  // A loop with nothing to light is not dark for a reason.
  const bare = runKit(
    small,
    build(small, [
      { place: "resistor", at: ["battery.plus", "battery.minus"] },
    ]),
  );
  assert.equal(bare.why, null);
  assert.match(kitSays(bare), /nothing to light/);
});

test("a flipped LED is the other way round", () => {
  const state = build(small, [
    { place: "resistor", at: ["battery.plus", "row1"] },
    { place: "led", at: ["battery.minus", "row1"] },
  ]);
  assert.ok(runKit(small, state).things[1]!.backwards);
  const flipped = kitMove(small, state, { flip: 2 });
  assert.deepEqual(flipped.placed[1]!.at, ["row1", "battery.minus"]);
  assert.equal(runKit(small, flipped).lit, 1);
  // A resistor has no way round, so it stays as it is.
  assert.equal(
    kitMove(small, state, { flip: 1 }).placed[0]!.at[0],
    "battery.plus",
  );
});

test("the knob turns an LED down", () => {
  const moves: KitMove[] = [
    { place: "resistor", at: ["battery.plus", "row1"] },
    { place: "led", at: ["row1", "knob.a"] },
    { place: "wire", at: ["knob.b", "battery.minus"] },
  ];
  const level = (to: number) =>
    runKit(small, build(small, [...moves, { turn: "knob", to }])).things[1]!
      .level;
  assert.equal(level(1), "bright");
  assert.equal(level(0), "dim");
  assert.equal(build(small, [{ turn: "knob", to: 7 }]).knobs.knob, 1);
  assert.equal(
    build(small, [{ turn: "battery", to: 0 }]).knobs.battery,
    undefined,
  );
});

test("a move that can't be made changes nothing", () => {
  const start = kitStart(small);
  const same = (move: KitMove) =>
    assert.equal(kitMove(small, start, move), start, JSON.stringify(move));
  same({ place: "wire", at: ["battery.plus"] });
  same({ place: "wire", at: ["battery.plus", "battery.plus"] });
  same({ place: "wire", at: ["battery.plus", "nowhere"] });
  same({ set: "knob", on: true });
  // A port takes only so many legs.
  const full = build(
    small,
    Array.from({ length: PORT_ROOM + 1 }, (_, index) => ({
      place: "resistor" as const,
      at: ["switch.a", `row${index + 1}`],
    })),
  );
  assert.equal(full.placed.length, PORT_ROOM);
  assert.equal(kitRoom(small, full)["switch.a"], 0);
  assert.ok(MOST_PLACED >= 40);
});

test("a wire takes the next color, and a part its first pick", () => {
  const state = build(small, [
    { place: "wire", at: ["row1", "row2"] },
    { place: "wire", at: ["row2", "row3"] },
    { place: "led", at: ["row3", "row4"], pick: "green" },
    { place: "led", at: ["row4", "row5"], pick: "purple" },
  ]);
  assert.deepEqual(
    state.placed.map((each) => each.pick),
    ["yellow", "blue", "green", "red"],
  );
  assert.equal(
    kitMove(small, state, { pick: 1, as: "white" }).placed[0]!.pick,
    "white",
  );
  assert.equal(
    kitMove(small, state, { pick: 1, as: "big" }).placed[0]!.pick,
    "yellow",
  );
  const names = runKit(small, state).things.map((thing) => thing.name);
  assert.deepEqual(names, ["Wire 1", "Wire 2", "LED 1", "LED 2"]);
});

test("every part has its legs and a pick", () => {
  for (const part of KIT_PARTS) {
    const legs: Partial<Record<string, number>> = {
      transistor: 3,
      timer: 8,
      gates: 14,
    };
    assert.equal(part.legs.length, legs[part.id] ?? 2, part.id);
    assert.ok(part.picks.length > 0, part.id);
  }
});

// ---- time and more parts ----

/** A board with everything on it, for the parts no board of ours has yet. */
const bench: KitGame = {
  board: {
    ...small.board,
    builtIn: [
      {
        id: "battery",
        name: "Battery",
        kind: "battery",
        volts: 9,
        taps: [3, 6],
      },
      { id: "button", name: "Push button", kind: "button" },
      { id: "buzzer", name: "Buzzer", kind: "buzzer" },
      { id: "meter", name: "Meter", kind: "meter" },
      { id: "light", name: "Light sensor", kind: "light" },
    ],
    rows: 12,
    drawers: KIT_PARTS.map((part) => part.id),
  },
  project: null,
};

/** The board `seconds` later. */
function later(game: KitGame, state: KitState, seconds: number): KitState {
  let now = state;
  for (let done = 0; done < seconds; done += 0.04)
    now = kitTick(game, now, 0.04);
  return now;
}

test("the sums settle with a transistor, which lets through 100 times its base's current", () => {
  // 5 volts, a resistor to the collector and a much bigger one to the base.
  const transistor = {
    kind: "transistor",
    collector: 2,
    base: 3,
    emitter: 0,
    saturation: 1e-14,
    slope: 0.025_85,
    gain: 100,
  } as const;
  const solved = solveKit(4, 0, [
    { kind: "source", plus: 1, minus: 0, volts: 5, ohms: 0.5 },
    { kind: "resistor", a: 1, b: 2, ohms: 1000 },
    { kind: "resistor", a: 1, b: 3, ohms: 470_000 },
    transistor,
  ]);
  assert.equal(solved.settled, true);
  const base = solved.amps[2]!;
  near(base, (5 - 0.65) / 470_000, 0.000_000_2, "base amps");
  near(solved.amps[3]! / base, 100, 1, "gain");
  near(solved.amps[1]!, solved.amps[3]!, 0.000_001, "collector amps");
});

test("a transistor is a switch that a push button works", () => {
  const wired = build(bench, [
    { place: "resistor", at: ["battery.plus", "row1"], pick: "medium" },
    { place: "led", at: ["row1", "row2"] },
    { place: "transistor", at: ["row2", "row3", "battery.minus"] },
    { place: "resistor", at: ["button.b", "row3"], pick: "big" },
    { place: "wire", at: ["battery.plus", "button.a"] },
  ]);
  assert.equal(wired.placed.length, 5);
  assert.equal(runKit(bench, wired).lit, 0);
  const down = kitMove(bench, wired, { set: "button", on: true });
  const run = runKit(bench, down);
  assert.equal(run.lit, 1);
  const transistor = run.things.find((thing) => thing.part === "transistor")!;
  // On hard: what the resistor and the LED let through, not 100 times the base's.
  near(transistor.amps, (9 - 1.9) / 1000, 0.000_5, "collector amps");
  near(transistor.legs[1]!, (9 - 0.7) / 10_000, 0.000_05, "base amps");
  near(
    transistor.legs.reduce((sum, amps) => sum + amps, 0),
    0,
    1e-9,
    "legs",
  );
  assert.ok(transistor.volts < 0.3, "the transistor is on hard");
  assert.equal(kitKeepsTime(down), false);
  assert.equal(kitTick(bench, down, 0.04), down);
});

test("a capacitor fills through a resistor in the right time", () => {
  // 10,000 ohms and 100 millionths of a farad: 63% full after one second.
  const wired = build(bench, [
    { place: "resistor", at: ["battery.plus", "row1"], pick: "big" },
    { place: "capacitor", at: ["row1", "battery.minus"], pick: "medium" },
  ]);
  assert.equal(kitKeepsTime(wired), true);
  const capacitor = wired.placed[1]!.id;
  assert.equal(wired.charge[capacitor] ?? 0, 0);
  const second = later(bench, wired, 1);
  near(second.charge[capacitor]!, 9 * (1 - Math.exp(-1)), 0.05, "after 1 s");
  const full = later(bench, second, 12);
  near(full.charge[capacitor]!, 9, 0.01, "full");
  // Full, nothing changes, and the tick gives the same board back.
  assert.equal(kitTick(bench, full, 0.04), full);
  // Off the board, it is forgotten.
  assert.deepEqual(kitMove(bench, full, { remove: capacitor }).charge, {});
});

test("an LED behind a capacitor lights only while it fills", () => {
  const wired = build(bench, [
    { place: "resistor", at: ["battery.plus", "row1"], pick: "medium" },
    { place: "led", at: ["row1", "row2"] },
    { place: "capacitor", at: ["row2", "battery.minus"], pick: "medium" },
  ]);
  assert.equal(runKit(bench, wired).lit, 1);
  const after = later(bench, wired, 3);
  const run = runKit(bench, after);
  assert.equal(run.lit, 0);
  assert.equal(run.why, "capacitor");
  assert.equal(after.burnt.length, 0);
  // The wrong way round, it says so.
  const flipped = later(
    bench,
    build(bench, [
      { place: "resistor", at: ["battery.plus", "row1"], pick: "medium" },
      { place: "capacitor", at: ["battery.minus", "row1"], pick: "small" },
    ]),
    1,
  );
  assert.match(
    kitSays(runKit(bench, flipped)),
    /capacitor is the wrong way round/,
  );
});

test("a battery's taps give part of its push, and the meter reads it", () => {
  assert.ok(
    boardJunctions(bench.board).some(
      (junction) =>
        junction.id === "battery.tap6" &&
        junction.name === "Battery, 6 volt end",
    ),
  );
  const read = (from: string) =>
    runKit(
      bench,
      build(bench, [
        { place: "wire", at: ["meter.a", from] },
        { place: "wire", at: ["meter.b", "battery.minus"] },
      ]),
    ).meters.meter!;
  near(read("battery.tap3"), 3, 0.01, "3 volt end");
  near(read("battery.tap6"), 6, 0.01, "6 volt end");
  near(read("battery.plus"), 9, 0.01, "9 volt end");
  // A meter is no path for the electricity, and a wire across one cell is.
  const metered = build(bench, [
    { place: "wire", at: ["meter.a", "battery.plus"] },
    { place: "wire", at: ["meter.b", "battery.minus"] },
  ]);
  assert.equal(runKit(bench, metered).flowing, false);
  const short = build(bench, [
    { place: "wire", at: ["battery.tap3", "battery.tap6"] },
  ]);
  assert.equal(runKit(bench, short).hot, true);
});

test("the buzzer sounds with enough electricity in it", () => {
  const wired = build(bench, [
    { place: "wire", at: ["battery.tap3", "buzzer.a"] },
    { place: "resistor", at: ["buzzer.b", "battery.minus"], pick: "big" },
  ]);
  assert.deepEqual(runKit(bench, wired).sounding, []);
  const louder = kitMove(bench, wired, {
    pick: wired.placed[1]!.id,
    as: "small",
  });
  const run = runKit(bench, louder);
  assert.deepEqual(run.sounding, ["buzzer"]);
  assert.match(kitSays(run), /Buzz/);
});

test("the light sensor lets more through in the light", () => {
  const wired = build(bench, [
    { place: "wire", at: ["battery.plus", "light.a"] },
    { place: "resistor", at: ["light.b", "row1"] },
    { place: "led", at: ["row1", "battery.minus"] },
  ]);
  const bright = kitMove(bench, wired, { light: 1 });
  assert.equal(runKit(bench, bright).things[2]!.level, "bright");
  const dark = kitMove(bench, wired, { light: 0 });
  assert.equal(runKit(bench, dark).lit, 0);
  // The small board has no light sensor to shine on.
  const start = kitStart(small);
  assert.equal(kitMove(small, start, { light: 1 }), start);
});

test("a diode lets electricity through one way only", () => {
  const moves: KitMove[] = [
    { place: "diode", at: ["battery.tap6", "row1"] },
    { place: "resistor", at: ["row1", "row2"], pick: "medium" },
    { place: "led", at: ["row2", "battery.minus"] },
  ];
  const wired = build(bench, moves);
  const run = runKit(bench, wired);
  assert.equal(run.lit, 1);
  near(run.things[0]!.volts, 0.7, 0.1, "volts across the diode");
  const flipped = kitMove(bench, wired, { flip: wired.placed[0]!.id });
  const dark = runKit(bench, flipped);
  assert.equal(dark.lit, 0);
  assert.equal(dark.why, "backwards");
  assert.match(kitSays(dark), /diode is the wrong way round/);
});

test("two transistors and two capacitors blink two LEDs in turn", () => {
  const wired = build(bench, [
    { place: "wire", at: ["battery.plus", "row7"] },
    { place: "resistor", at: ["row7", "row5"], pick: "medium" },
    { place: "led", at: ["row5", "row1"] },
    { place: "resistor", at: ["row7", "row6"], pick: "medium" },
    { place: "led", at: ["row6", "row3"] },
    { place: "resistor", at: ["row7", "row2"], pick: "big" },
    { place: "resistor", at: ["row7", "row4"], pick: "big" },
    { place: "capacitor", at: ["row1", "row4"], pick: "medium" },
    { place: "capacitor", at: ["row3", "row2"], pick: "medium" },
    { place: "transistor", at: ["row1", "row2", "row8"] },
    { place: "transistor", at: ["row3", "row4", "row8"] },
    { place: "wire", at: ["row8", "battery.minus"] },
  ]);
  assert.equal(wired.placed.length, 12);
  // Each LED's turns at being bright, over five seconds.
  const turns = [0, 0];
  const was = [false, false];
  let both = 0;
  let now = wired;
  for (let tick = 0; tick < 125; tick += 1) {
    now = kitTick(bench, now, 0.04);
    const leds = runKit(bench, now).things.filter(
      (thing) => thing.part === "led",
    );
    const bright = leds.map((led) => led.level === "bright");
    bright.forEach((on, index) => {
      if (on && !was[index]) turns[index]! += 1;
      was[index] = on;
    });
    if (tick > 25 && bright[0] && bright[1]) both += 1;
  }
  assert.ok(turns[0]! >= 3 && turns[1]! >= 3, `turns ${turns.join(" ")}`);
  assert.ok(both < 10, `both bright for ${both} ticks`);
  assert.deepEqual(now.burnt, []);
});

test("a kept board comes back, without what does not fit", () => {
  const wired = later(
    bench,
    build(bench, [
      { place: "resistor", at: ["battery.plus", "row1"], pick: "big" },
      { place: "capacitor", at: ["row1", "battery.minus"], pick: "medium" },
      { place: "wire", at: ["battery.tap3", "row2"] },
      { remove: 3 },
      { place: "led", at: ["row2", "row3"], pick: "green" },
      { light: 0.25 },
    ]),
    0.5,
  );
  assert.ok(wired.near);
  assert.ok(wired.clock);
  const worthKeeping = kitKeeps(wired);
  assert.equal("near" in worthKeeping || "clock" in worthKeeping, false);
  const kept: unknown = JSON.parse(JSON.stringify(worthKeeping));
  const back = kitRestore(bench, kept)!;
  assert.deepEqual(back, worthKeeping);
  assert.equal(back.next, 5);
  // The same board on the small kit: no tap, no capacitor's row 1 problem.
  const onSmall = kitRestore(small, kept)!;
  assert.deepEqual(
    onSmall.placed.map((each) => each.part),
    ["resistor", "capacitor", "led"],
  );
  assert.equal(onSmall.light, 0.25);
  // Rubbish is no board, and rubbish on a board is left out.
  assert.equal(kitRestore(small, null), null);
  assert.equal(kitRestore(small, "[]"), null);
  assert.equal(kitRestore(small, { placed: 3 }), null);
  const rubbish = kitRestore(small, {
    placed: [
      { id: 1, part: "wire", at: ["row1", "row1"], pick: "red" },
      { id: 2, part: "laser", at: ["row1", "row2"], pick: "red" },
      { id: 3, part: "wire", at: ["row1", "nowhere"], pick: "red" },
      { id: 4, part: "wire", at: ["row1", "row2"], pick: "mauve" },
      { id: 4, part: "wire", at: ["row3", "row4"], pick: "red" },
      null,
    ],
    knobs: { knob: 7, other: 0.5 },
    closed: { switch: true, button: true },
    burnt: [4, 9],
    light: "bright",
    reached: true,
  })!;
  assert.deepEqual(rubbish.placed, [
    {
      id: 4,
      part: "wire",
      at: ["row1", "row2"],
      holes: [0, 0],
      pick: "yellow",
    },
  ]);
  assert.deepEqual(rubbish.knobs, { knob: 1 });
  assert.deepEqual(rubbish.closed, { switch: true });
  assert.deepEqual(rubbish.burnt, []);
  assert.equal(rubbish.light, 0.5);
  assert.equal(rubbish.reached, false);
});

test("a leg goes in the hole the student picks", () => {
  const picked = build(small, [
    { place: "wire", at: ["battery.plus", "row1"], holes: [null, 3] },
    { place: "resistor", at: ["row1", "row3"], holes: [1, 4] },
    { place: "led", at: ["row3", "row6"] },
  ]);
  assert.deepEqual(
    picked.placed.map((each) => each.holes),
    [
      [0, 3],
      [1, 4],
      // With no hole asked for, the first free one of each.
      [0, 0],
    ],
  );
  // A hole takes one leg, and a column has five.
  for (const hole of [3, 9])
    assert.equal(
      kitMove(small, picked, {
        place: "wire",
        at: ["row1", "row8"],
        holes: [hole, 0],
      }),
      picked,
    );
  assert.equal(kitRoom(small, picked).row1, 3);
  // A flipped LED's legs swap holes with it.
  const flipped = kitMove(small, picked, { flip: 3 });
  assert.deepEqual(flipped.placed[2]!.at, ["row6", "row3"]);
  // Whichever holes, the column is one junction.
  const lit = build(small, [
    { place: "wire", at: ["battery.plus", "row1"], holes: [null, 4] },
    { place: "resistor", at: ["row1", "row3"], holes: [0, 2] },
    { place: "led", at: ["row3", "row6"], holes: [4, 1] },
    { place: "wire", at: ["row6", "battery.minus"], holes: [3, null] },
  ]);
  assert.equal(runKit(small, lit).lit, 1);
  assert.deepEqual(kitMove(small, lit, { flip: 3 }).placed[2]!.holes, [1, 4]);
  // A kept board keeps its holes.
  const kept: unknown = JSON.parse(JSON.stringify(lit));
  assert.deepEqual(
    kitRestore(small, kept)!.placed.map((each) => each.holes),
    lit.placed.map((each) => each.holes),
  );
});

test("the medium board has values in ohms, and a battery with three ends to pick", () => {
  assert.equal(medium.board.numbers, true);
  const names = boardJunctions(medium.board).map((each) => each.name);
  assert.ok(names.includes("Battery, 9 volt end"));
  assert.ok(names.includes("Battery, 3 volt end"));
  assert.ok(names.includes("Meter, red end"));
  assert.ok(names.includes("Row 24"));
  // A resistor is picked by its ohms here, and by its size on the small board.
  const ohms = build(medium, [
    { place: "resistor", at: ["row1", "row2"], pick: "47000" },
    { place: "resistor", at: ["row3", "row4"], pick: "medium" },
  ]);
  assert.deepEqual(
    ohms.placed.map((each) => each.pick),
    ["47000", "100"],
  );
  const sizes = build(small, [
    { place: "resistor", at: ["row1", "row2"], pick: "47000" },
  ]);
  assert.equal(sizes.placed[0]!.pick, "small");
  // 9 volts through 1,000 ohms and an LED: bright. Through 100: burnt out.
  const lit = (pick: string) =>
    build(medium, [
      { place: "resistor", at: ["battery.plus", "row1"], pick },
      { place: "led", at: ["row1", "battery.minus"] },
    ]);
  assert.equal(runKit(medium, lit("1000")).things[1]!.level, "bright");
  assert.deepEqual(lit("100").burnt, [2]);
});

const large = freeGame("large");

test("the large board has rails, and a chip sits across two blocks", () => {
  const junctions = boardJunctions(large.board);
  // Three blocks of 18 columns, and a hole in each rail over each column.
  assert.equal(junctions.find((each) => each.id === "row54")?.room, 5);
  assert.equal(junctions.find((each) => each.id === "railRed")?.room, 18);
  assert.equal(junctions.find((each) => each.id === "railBlue")?.room, 18);
  // Its first leg is at the bottom left, and its last at the top left.
  assert.deepEqual(chipSeat(large.board, 8, 3), {
    at: ["row21", "row22", "row23", "row24", "row6", "row5", "row4", "row3"],
    holes: [0, 0, 0, 0, 4, 4, 4, 4],
  });
  // It moves left to fit, and a press in the last block seats it above.
  assert.equal(chipSeat(large.board, 14, 18)?.at[0], "row30");
  assert.equal(chipSeat(large.board, 8, 54)?.at[0], "row51");
  assert.equal(chipSeat(small.board, 8, 1), null);
});

test("a rail joins everything on it", () => {
  const state = build(large, [
    { place: "wire", at: ["battery.plus", "railRed"] },
    { place: "wire", at: ["battery.minus", "railBlue"] },
    { place: "resistor", at: ["railRed", "row1"], pick: "1000" },
    { place: "led", at: ["row1", "railBlue"] },
  ]);
  assert.equal(runKit(large, state).lit, 1);
});

test("the two-way switch joins its middle to one end or the other", () => {
  const moves: KitMove[] = [
    { place: "wire", at: ["battery.plus", "toggle.mid"] },
    { place: "wire", at: ["toggle.up", "row1"] },
    { place: "resistor", at: ["row1", "row3"], pick: "1000" },
    { place: "led", at: ["row3", "battery.minus"] },
  ];
  const down = build(large, moves);
  assert.equal(runKit(large, down).lit, 0);
  const up = kitMove(large, down, { set: "toggle", on: true });
  assert.equal(runKit(large, up).lit, 1);
});

test("a relay pulls in with its coil, and one that cuts its own coil chatters", () => {
  const coil: KitMove[] = [
    { place: "wire", at: ["battery.plus", "button1.a"] },
    { place: "wire", at: ["button1.b", "relay.coil1"] },
    { place: "wire", at: ["relay.coil2", "battery.minus"] },
  ];
  let state = build(large, coil);
  assert.equal(state.closed.relay ?? false, false);
  state = kitMove(large, state, { set: "button1", on: true });
  assert.equal(state.closed.relay, true);
  assert.equal(kitKeepsTime(state), false);
  state = kitMove(large, state, { set: "button1", on: false });
  assert.equal(state.closed.relay, false);

  // The coil's path goes through the relay's own off end: pulling in cuts
  // it off, which lets it go, which joins it again. A real one buzzes.
  const buzz = build(large, [
    { place: "wire", at: ["battery.plus", "relay.mid"] },
    { place: "wire", at: ["relay.off", "relay.coil1"] },
    { place: "wire", at: ["relay.coil2", "battery.minus"] },
  ]);
  assert.equal(buzz.restless, true);
  assert.equal(kitKeepsTime(buzz), true);
  const later = kitTick(large, buzz, 0.01);
  assert.notEqual(later, buzz);
});

test("the number display adds up its ends, and is dark with no power", () => {
  const bits: KitMove[] = [
    { place: "wire", at: ["battery.tap3", "display.d8"] },
    { place: "wire", at: ["battery.tap3", "display.d2"] },
    { place: "wire", at: ["display.minus", "battery.minus"] },
  ];
  assert.equal(runKit(large, build(large, bits)).shows.display, null);
  const lit = build(large, [
    ...bits,
    { place: "wire", at: ["battery.plus", "display.plus"] },
  ]);
  assert.equal(runKit(large, lit).shows.display, 10);
});

// The fun parts.

/** The current in the first part of this kind on the board. */
function ampsIn(game: KitGame, state: KitState, part: string): number {
  return runKit(game, state).things.find((thing) => thing.part === part)!.amps;
}

test("a fan spins by how much is in it, and the other way when flipped", () => {
  const direct = build(small, [
    { place: "fan", at: ["battery.plus", "battery.minus"] },
  ]);
  assert.ok(!runKit(small, direct).hot);
  assert.equal(fanSpin(ampsIn(small, direct, "fan")), 1);
  const flipped = kitMove(small, direct, { flip: 1 });
  assert.equal(fanSpin(ampsIn(small, flipped, "fan")), -1);
  // The other way round is no mistake for a fan.
  assert.ok(!runKit(small, flipped).things[0]!.backwards);
  assert.equal(kitSays(runKit(small, flipped)), kitSays(runKit(small, direct)));

  const through = (pick: string) =>
    build(small, [
      { place: "resistor", at: ["battery.plus", "row1"], pick },
      { place: "fan", at: ["row1", "battery.minus"] },
    ]);
  const slow = fanSpin(ampsIn(small, through("small"), "fan"));
  assert.ok(slow > 0 && slow < 0.5, `slow is ${slow}`);
  const stopped = through("big");
  assert.equal(fanSpin(ampsIn(small, stopped, "fan")), 0);
  assert.match(kitSays(runKit(small, stopped)), /fan needs more/);
});

test("a lava lamp is as warm as the knob lets it be", () => {
  const lamp = build(small, [
    { place: "wire", at: ["battery.plus", "knob.a"] },
    { place: "lamp", at: ["knob.b", "battery.minus"], pick: "green" },
  ]);
  assert.equal(lamp.placed[1]!.pick, "green");
  const warmth = (to: number) =>
    lampWarmth(
      ampsIn(small, kitMove(small, lamp, { turn: "knob", to }), "lamp"),
    );
  assert.equal(warmth(1), 1);
  assert.ok(warmth(0) > 0 && warmth(0) < 0.2, `turned down: ${warmth(0)}`);
  assert.ok(warmth(0.5) > warmth(0) && warmth(0.5) < 1);
  assert.match(kitSays(runKit(small, lamp)), /lava lamp warms up/);
});

test("an LED sign needs twice an LED's push, and a resistor", () => {
  const sign = (pick: string) =>
    build(medium, [
      { place: "resistor", at: ["battery.plus", "row1"], pick },
      { place: "sign", at: ["row1", "battery.minus"], pick: "star" },
    ]);
  const lit = sign("470");
  assert.equal(lit.burnt.length, 0);
  assert.notEqual(runKit(medium, lit).things[1]!.level, "off");
  near(runKit(medium, lit).things[1]!.volts, 3.9, 0.4, "across the sign");
  assert.match(kitSays(runKit(medium, lit)), /sign is lit/);
  // It is not an LED, for a goal that counts LEDs.
  assert.equal(runKit(medium, lit).lit, 0);

  // 3 volts light an LED, and not a sign.
  const weak = build(medium, [
    { place: "resistor", at: ["battery.tap3", "row1"], pick: "470" },
    { place: "sign", at: ["row1", "battery.minus"] },
  ]);
  assert.equal(runKit(medium, weak).things[1]!.level, "off");

  const backwards = kitMove(medium, lit, { flip: 2 });
  assert.match(kitSays(runKit(medium, backwards)), /sign is the wrong way/);

  const burnt = sign("100");
  assert.deepEqual(burnt.burnt, [2]);
  assert.match(kitSays(runKit(medium, burnt)), /sign burnt out/);
  // A burnt sign is still burnt when the board comes back.
  assert.deepEqual(
    kitRestore(medium, JSON.parse(JSON.stringify(kitKeeps(burnt))))!.burnt,
    [2],
  );
  const mended = kitMove(
    medium,
    kitMove(medium, burnt, { pick: 1, as: "470" }),
    {
      mend: 2,
    },
  );
  assert.equal(mended.burnt.length, 0);
});

/**
 * A launcher on the medium board: a capacitor fills from this end of the
 * battery through a resistor, and Push button 1 empties it into the launcher.
 */
function launchPad(capacitor: string, from = "battery.plus"): KitState {
  const filled = wait(
    medium,
    build(medium, [
      { place: "resistor", at: [from, "row1"], pick: "470" },
      { place: "capacitor", at: ["row1", "battery.minus"], pick: capacitor },
      { place: "wire", at: ["row1", "button1.a"] },
      { place: "launcher", at: ["button1.b", "battery.minus"] },
    ]),
    4,
  );
  return wait(medium, kitMove(medium, filled, { set: "button1", on: true }), 1);
}

test("a rocket launches on a big capacitor's gulp, and on nothing less", () => {
  const big = launchPad("big");
  assert.equal(big.launchers?.[4]?.launches, 1);
  assert.equal(big.launchers?.[4]?.fizzles, 0);
  assert.ok(!runKit(medium, big).hot);

  // A second gulp launches it again.
  const again = wait(
    medium,
    kitMove(
      medium,
      wait(medium, kitMove(medium, big, { set: "button1", on: false }), 4),
      { set: "button1", on: true },
    ),
    1,
  );
  assert.equal(again.launchers?.[4]?.launches, 2);

  const middling = launchPad("medium");
  assert.equal(middling.launchers?.[4]?.launches, 0);
  assert.equal(middling.launchers?.[4]?.fizzles, 1);

  // A big one that is not full enough: 3 volts.
  const low = launchPad("big", "battery.tap3");
  assert.equal(low.launchers?.[4]?.launches, 0);
  assert.equal(low.launchers?.[4]?.fizzles, 1);

  // What a launcher has done is not worth keeping.
  assert.ok(!("launchers" in kitKeeps(big)));
});

test("a battery never launches a rocket by itself", () => {
  const short = wait(
    medium,
    build(medium, [
      { place: "launcher", at: ["battery.plus", "battery.minus"] },
      // A capacitor elsewhere, so the board keeps time.
      { place: "capacitor", at: ["row5", "row9"], pick: "big" },
    ]),
    1,
  );
  assert.ok(runKit(medium, short).hot);
  assert.ok(!short.launchers?.[1]?.launches);

  // With a capacitor beside it, too: the battery is still too hot.
  const beside = wait(
    medium,
    build(medium, [
      { place: "launcher", at: ["battery.plus", "battery.minus"] },
      {
        place: "capacitor",
        at: ["battery.plus", "battery.minus"],
        pick: "big",
      },
    ]),
    1,
  );
  assert.ok(!beside.launchers?.[1]?.launches);
});
