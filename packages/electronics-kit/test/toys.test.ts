import assert from "node:assert/strict";
import test from "node:test";

import {
  CIRCUIT_BOARDS,
  CIRCUIT_CLIPS,
  CIRCUIT_COILS,
  CIRCUIT_PARTS,
  CPU_PROGRAMS,
  CPU_STEP_LIMIT,
  type CircuitBoard,
  type CircuitPartId,
  type CircuitState,
  type CpuInstruction,
  type CpuProgram,
  GATE_CIRCUITS,
  PIXEL_COLORS,
  biggestBitsValue,
  bitWorths,
  bitsOf,
  bitsSum,
  bitsValue,
  boardSlots,
  boardThings,
  circuitBoard,
  circuitFlip,
  circuitPut,
  circuitSays,
  circuitSolved,
  circuitStart,
  coilClips,
  cpuBoxValue,
  cpuInstruction,
  cpuProgram,
  cpuRun,
  cpuSolved,
  cpuStart,
  cpuStep,
  gateOut,
  instructionWords,
  isCoil,
  letterCode,
  letterOf,
  magnetWords,
  pixelColor,
  pixelHint,
  pixelMatches,
  rgbHex,
  runBoard,
  runCircuit,
  singleGate,
  testPasses,
  truthRow,
  truthTable,
} from "../src/engine";

test("each switch is worth twice the one on its right", () => {
  assert.deepEqual(bitWorths(4), [8, 4, 2, 1]);
  assert.deepEqual(bitWorths(8), [128, 64, 32, 16, 8, 4, 2, 1]);
  assert.equal(biggestBitsValue(4), 15);
  assert.equal(biggestBitsValue(8), 255);
});

test("the switches that are on add up", () => {
  assert.equal(bitsValue([true, true, false, true]), 13);
  assert.equal(bitsValue([false, false, false, false]), 0);
  assert.equal(bitsSum([true, true, false, true]), "8 + 4 + 1 = 13");
  assert.equal(bitsSum([false, true, false, false]), "4");
  assert.equal(bitsSum([false, false, false, false]), "0");
  for (let value = 0; value <= 255; value += 1)
    assert.equal(bitsValue(bitsOf(value, 8)), value);
});

test("a number can stand for a letter", () => {
  assert.equal(letterOf(65), "A");
  assert.equal(letterOf(97), "a");
  assert.equal(letterOf(7), null);
  assert.equal(letterOf(200), null);
  assert.equal(letterCode("A"), 65);
  assert.equal(letterCode("AB"), null);
});

test("the four gates", () => {
  assert.deepEqual(
    [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ].map(([a, b]) => [
      gateOut("and", a!, b!),
      gateOut("or", a!, b!),
      gateOut("xor", a!, b!),
    ]),
    [
      [false, false, false],
      [false, true, true],
      [false, true, true],
      [true, true, false],
    ],
  );
  assert.equal(gateOut("not", true, false), false);
  assert.equal(gateOut("not", false, false), true);
});

test("a truth table counts up through every way the switches go", () => {
  const table = truthTable(singleGate("and"));
  assert.deepEqual(
    table.map((row) => [...row.inputs, ...row.lamps]),
    [
      [false, false, false],
      [false, true, false],
      [true, false, false],
      [true, true, true],
    ],
  );
  table.forEach((row, index) => assert.equal(truthRow(row.inputs), index));
  assert.equal(truthTable(singleGate("not")).length, 2);
});

test("a single gate takes the author's names", () => {
  const door = singleGate("and", ["Key", "Code"], "Door");
  assert.deepEqual(door.inputs, ["Key", "Code"]);
  assert.equal(door.lamps[0]!.name, "Door");
  assert.deepEqual(singleGate("not").inputs, ["A"]);
});

test("our circuits only read switches and earlier gates", () => {
  for (const circuit of GATE_CIRCUITS) {
    circuit.gates.forEach((node, index) => {
      assert.equal(node.from.length, node.gate === "not" ? 1 : 2, circuit.id);
      for (const source of node.from)
        if ("gate" in source) assert.ok(source.gate < index, circuit.id);
        else assert.ok(source.input < circuit.inputs.length, circuit.id);
    });
    assert.ok(circuit.inputs.length <= 3, circuit.id);
    assert.ok(circuit.lamps.length >= 1, circuit.id);
  }
});

test("the joined-up circuits do what they say", () => {
  const byId = (id: string) => GATE_CIRCUITS.find((each) => each.id === id)!;
  const lamps = (id: string) =>
    truthTable(byId(id)).map((row) => row.lamps.map(Number).join(""));
  assert.deepEqual(lamps("door-lock"), ["0", "0", "0", "1"]);
  assert.deepEqual(lamps("not-and"), ["1", "1", "1", "0"]);
  // The same as one XOR gate.
  assert.deepEqual(lamps("one-not-both"), ["0", "1", "1", "0"]);
  // A + B in binary: the 2s lamp, then the 1s lamp.
  assert.deepEqual(lamps("adder"), ["00", "01", "01", "10"]);
  // Door, window, set: it rings only when set, with one of them open.
  assert.deepEqual(lamps("alarm"), ["0", "0", "0", "1", "0", "1", "0", "1"]);
  assert.deepEqual(runCircuit(byId("alarm"), [true, false, true]).lamps, [
    true,
  ]);
});

test("a pixel's colors, by name or by number", () => {
  assert.deepEqual(pixelColor("Yellow")?.rgb, [255, 255, 0]);
  assert.deepEqual(pixelColor("gray")?.rgb, [128, 128, 128]);
  assert.deepEqual(pixelColor("grey")?.rgb, [128, 128, 128]);
  assert.deepEqual(pixelColor("#ff8000")?.rgb, [255, 128, 0]);
  assert.equal(pixelColor("sparkly"), null);
  assert.equal(rgbHex([255, 128, 0]), "#ff8000");
  assert.equal(new Set(PIXEL_COLORS.map((color) => color.id)).size, 12);
});

test("a mix matches when all three lights are close", () => {
  assert.equal(pixelMatches([255, 255, 0], [240, 230, 20]), true);
  assert.equal(pixelMatches([255, 255, 0], [240, 150, 20]), false);
  assert.equal(pixelHint([255, 255, 0], [240, 230, 20]), null);
  assert.equal(pixelHint([255, 255, 0], [240, 100, 20]), "Turn the green up.");
  assert.equal(pixelHint([0, 0, 0], [10, 20, 200]), "Turn the blue down.");
});

const run = (program: CpuProgram, edits?: Partial<CpuProgram>) =>
  cpuRun(
    edits?.lines ?? program.lines,
    cpuStart(edits?.boxes ?? program.boxes),
  );

test("the CPU does one instruction at a time", () => {
  const program = cpuProgram("add-two-numbers")!;
  let state = cpuStart(program.boxes);
  const said: string[] = [];
  for (let step = 0; step < 4; step += 1) {
    const done = cpuStep(program.lines, state);
    said.push(done.said);
    state = done.state;
  }
  assert.deepEqual(state.boxes, [5, 3, 8]);
  assert.equal(state.stopped, true);
  assert.equal(state.steps, 4);
  assert.deepEqual(said, [
    "It copied 5 from box 1 into the working box.",
    "5 + 3 = 8. The working box holds 8.",
    "It copied 8 from the working box into box 3.",
    "It stopped.",
  ]);
  // A stopped CPU stays where it is.
  assert.deepEqual(cpuStep(program.lines, state).state, state);
});

test("a box rolls over at 255 and under 0", () => {
  const lines: CpuInstruction[] = [
    { op: "load", n: 1 },
    { op: "add", n: 2 },
    { op: "store", n: 3 },
    { op: "load", n: 4 },
    { op: "take", n: 2 },
    { op: "store", n: 4 },
  ];
  const { state, endless } = cpuRun(lines, cpuStart([250, 10, 0, 3]));
  assert.deepEqual(state.boxes, [250, 10, 4, 249]);
  // It ran off the end of the program, which stops it.
  assert.equal(state.stopped, true);
  assert.equal(endless, false);
});

test("the programs we wrote do what they say", () => {
  assert.deepEqual(run(cpuProgram("count-down")!).state.boxes, [0, 1]);
  assert.deepEqual(run(cpuProgram("times")!).state.boxes, [4, 0, 12, 1]);
  for (const program of CPU_PROGRAMS) {
    assert.ok(program.lines.length <= 10, program.id);
    for (const instruction of program.lines)
      assert.deepEqual(
        cpuInstruction(instruction.op, instruction.n, program),
        instruction,
        `${program.id}: ${instructionWords(instruction)}`,
      );
  }
});

test("a puzzle starts unsolved, and its fix solves it", () => {
  const fixes: Record<string, Partial<CpuProgram>> = {
    "make-ten": { boxes: [6, 4, 0] },
    times: { boxes: [5, 4, 0, 1] },
    "fix-the-adder": {
      lines: cpuProgram("fix-the-adder")!.lines.map((line, index) =>
        index === 1 ? { op: "add" as const, n: 2 } : line,
      ),
    },
    "never-stops": {
      lines: cpuProgram("never-stops")!.lines.map((line, index) =>
        index === 4 ? { op: "jump" as const, n: 2 } : line,
      ),
    },
  };
  const puzzles = CPU_PROGRAMS.filter((program) => program.puzzle);
  assert.deepEqual(
    puzzles.map((program) => program.id).sort(),
    Object.keys(fixes).sort(),
  );
  for (const program of puzzles) {
    assert.equal(cpuSolved(program, run(program).state), false, program.id);
    assert.equal(
      cpuSolved(program, run(program, fixes[program.id]).state),
      true,
      program.id,
    );
    // The box to reach is never one the student may type into.
    assert.ok(
      !program.puzzle!.boxes?.includes(program.puzzle!.goal.box),
      program.id,
    );
  }
});

test("a program that never stops is stopped", () => {
  const { state, endless } = run(cpuProgram("never-stops")!);
  assert.equal(endless, true);
  assert.equal(state.steps, CPU_STEP_LIMIT);
  // The longest fair answer to the times puzzle still fits: 20 lots of 1.
  const long = run(cpuProgram("times")!, { boxes: [1, 20, 0, 1] });
  assert.equal(long.endless, false);
  assert.equal(long.state.boxes[2], 20);
});

test("a changed instruction or box is made safe", () => {
  const program = cpuProgram("add-two-numbers")!;
  assert.deepEqual(cpuInstruction("add", 9, program), { op: "add", n: 3 });
  assert.deepEqual(cpuInstruction("jump", 0, program), { op: "jump", n: 1 });
  assert.deepEqual(cpuInstruction("stop", 5, program), { op: "stop", n: 0 });
  assert.equal(cpuBoxValue(300), 255);
  assert.equal(cpuBoxValue(-4), 0);
  assert.equal(cpuBoxValue(Number.NaN), 0);
});

type CircuitMove = { put: [number, CircuitPartId | null] } | { flip: number };

/** A board after some presses. Slots count along the top, down, and back. */
function build(board: CircuitBoard, moves: CircuitMove[]): CircuitState {
  return moves.reduce(
    (state, move) =>
      "put" in move
        ? circuitPut(board, state, move.put[0], move.put[1])
        : circuitFlip(board, state, move.flip),
    circuitStart(board),
  );
}

function levels(id: string, moves: CircuitMove[]) {
  const board = circuitBoard(id)!;
  return runBoard(board, build(board, moves)).loads.map((load) => load.level);
}

const TEST_THINGS = CIRCUIT_PARTS.filter((part) => part.kind === "thing");

test("a circuit board starts unsolved, and its fix solves it", () => {
  const fixes: Record<string, CircuitMove[]> = {
    "close-the-loop": [{ flip: 2 }],
    "build-the-loop": [
      { put: [1, "bulb"] },
      { put: [2, "switch"] },
      { put: [3, "wire"] },
      { flip: 2 },
    ],
    "test-the-gap": TEST_THINGS.map((thing) => ({ put: [2, thing.id] })),
    "more-push": [{ put: [1, "battery"] }],
    "in-a-row": [{ put: [1, "bulb"] }],
    "side-by-side": [{ put: [2, "bulb"] }],
    "two-switches-row": [{ flip: 1 }, { flip: 2 }],
    "two-switches-side": [{ flip: 2 }],
    "spin-the-fan": [{ put: [1, "fan"] }, { flip: 2 }],
    "make-a-magnet": [{ flip: 2 }],
    "why-the-nail": [
      { put: [1, "coil-empty"] },
      { put: [1, "coil-stick"] },
      { put: [1, "coil-nail-30"] },
    ],
    "stronger-magnet": [
      { put: [1, "battery"] },
      { put: [2, "coil-nail-30"] },
      { flip: 3 },
    ],
  };
  assert.deepEqual(
    CIRCUIT_BOARDS.map((board) => board.id).sort(),
    Object.keys(fixes).sort(),
  );
  for (const board of CIRCUIT_BOARDS) {
    const start = circuitStart(board);
    assert.equal(circuitSolved(board, start), false, board.id);
    assert.equal(start.reached, false, board.id);
    const fixed = build(board, fixes[board.id]!);
    assert.equal(circuitSolved(board, fixed), true, board.id);
    assert.equal(fixed.reached, true, board.id);
    // All but the last press leaves it unsolved: no fix has a spare step.
    const nearly = build(board, fixes[board.id]!.slice(0, -1));
    assert.equal(nearly.reached, false, board.id);
    // Every gap starts with something its tray can put in it.
    for (const { slot } of boardSlots(board))
      if ("gap" in slot) assert.ok(slot.gap.length > 1, board.id);
  }
});

test("a goal that was reached stays reached", () => {
  const board = circuitBoard("close-the-loop")!;
  const open = circuitFlip(board, build(board, [{ flip: 2 }]), 2);
  assert.equal(circuitSolved(board, open), false);
  assert.equal(open.reached, true);
});

test("two batteries push harder than one", () => {
  assert.deepEqual(levels("more-push", []), ["off"]);
  assert.deepEqual(levels("more-push", [{ put: [1, "wire"] }]), ["bright"]);
  assert.deepEqual(levels("more-push", [{ put: [1, "battery"] }]), ["extra"]);
});

test("bulbs in a row share the push, and bulbs side by side don't", () => {
  assert.deepEqual(levels("in-a-row", [{ put: [1, "wire"] }]), ["bright"]);
  assert.deepEqual(levels("in-a-row", [{ put: [1, "bulb"] }]), ["dim", "dim"]);
  // With its gap empty, the second path is not there at all.
  assert.deepEqual(levels("side-by-side", []), ["bright"]);
  assert.deepEqual(levels("side-by-side", [{ put: [2, "bulb"] }]), [
    "bright",
    "bright",
  ]);
  const board = circuitBoard("in-a-row")!;
  const names = runBoard(board, build(board, [{ put: [1, "bulb"] }])).loads;
  assert.deepEqual(
    names.map((load) => load.name),
    ["Bulb 1", "Bulb 2"],
  );
});

test("switches in a row both have to close, and side by side one does", () => {
  assert.deepEqual(levels("two-switches-row", [{ flip: 1 }]), ["off"]);
  assert.deepEqual(levels("two-switches-row", [{ flip: 2 }]), ["off"]);
  assert.deepEqual(levels("two-switches-row", [{ flip: 1 }, { flip: 2 }]), [
    "bright",
  ]);
  assert.deepEqual(levels("two-switches-side", []), ["off"]);
  assert.deepEqual(levels("two-switches-side", [{ flip: 1 }]), ["bright"]);
  assert.deepEqual(levels("two-switches-side", [{ flip: 2 }]), ["bright"]);
  assert.deepEqual(levels("two-switches-side", [{ flip: 1 }, { flip: 2 }]), [
    "bright",
  ]);
  // Two paths with nothing to light in them share the electricity.
  const side = circuitBoard("two-switches-side")!;
  const both = runBoard(side, build(side, [{ flip: 1 }, { flip: 2 }]));
  assert.deepEqual(both.flows, ["bright", "dim", "dim", "bright"]);
  // Two bulbs side by side take twice as much from the battery as one.
  const bulbs = circuitBoard("side-by-side")!;
  const two = runBoard(bulbs, build(bulbs, [{ put: [2, "bulb"] }]));
  assert.deepEqual(two.flows, ["extra", "bright", "bright"]);
  assert.equal(two.loop, "extra");
});

test("a loop with nothing to light is too hot, and reaches no goal", () => {
  const loop = circuitBoard("build-the-loop")!;
  const wires = build(loop, [
    { put: [1, "wire"] },
    { put: [2, "wire"] },
    { put: [3, "wire"] },
  ]);
  const run = runBoard(loop, wires);
  assert.equal(run.hot, true);
  assert.equal(run.skipped, false);
  assert.match(circuitSays(run), /^Too hot! A loop needs something to light/);
  assert.equal(wires.reached, false);

  // A plain wire beside a bulb takes all the electricity.
  const side = circuitBoard("side-by-side")!;
  const short = runBoard(side, build(side, [{ put: [2, "wire"] }]));
  assert.equal(short.hot, true);
  assert.equal(short.skipped, true);
  assert.deepEqual(
    short.loads.map((load) => load.level),
    ["off"],
  );
  assert.deepEqual(short.flows, ["extra", "off", "extra"]);
  assert.equal(short.loop, "extra");
});

test("the bulb tells what lets electricity through", () => {
  const board = circuitBoard("test-the-gap")!;
  for (const thing of TEST_THINGS) {
    const state = build(board, [{ put: [2, thing.id] }]);
    const run = runBoard(board, state);
    assert.equal(run.flowing, thing.lets, thing.id);
    assert.equal(run.loads[0]!.level, thing.lets ? "bright" : "off", thing.id);
    assert.deepEqual(state.tried, [thing.id]);
  }
  assert.equal(TEST_THINGS.filter((thing) => thing.lets).length, 5);
  assert.equal(TEST_THINGS.filter((thing) => !thing.lets).length, 5);
  const coin = runBoard(board, build(board, [{ put: [2, "coin"] }]));
  assert.equal(circuitSays(coin), "The coin lets electricity through.");
  const eraser = runBoard(board, build(board, [{ put: [2, "eraser"] }]));
  assert.deepEqual(eraser.why, { what: "thing", slot: 2 });
  assert.equal(
    circuitSays(eraser),
    "The eraser does not let electricity through.",
  );
});

function magnets(id: string, moves: CircuitMove[]) {
  const board = circuitBoard(id)!;
  return runBoard(board, build(board, moves)).magnets;
}

test("a coil round a nail is a magnet while electricity goes through it", () => {
  assert.deepEqual(magnets("make-a-magnet", []), [
    { slot: 1, part: "coil-nail-30", on: false, clips: 0 },
  ]);
  assert.deepEqual(magnets("make-a-magnet", [{ flip: 2 }]), [
    { slot: 1, part: "coil-nail-30", on: true, clips: 3 },
  ]);
  // Off again, it lets go, and the goal stays reached.
  const board = circuitBoard("make-a-magnet")!;
  const off = build(board, [{ flip: 2 }, { flip: 2 }]);
  assert.equal(runBoard(board, off).magnets[0]!.clips, 0);
  assert.equal(circuitSolved(board, off), false);
  assert.equal(off.reached, true);
  // A coil resists nothing: the bulb is as bright as with no coil at all.
  assert.deepEqual(levels("make-a-magnet", [{ flip: 2 }]), ["bright"]);
  assert.equal(runBoard(board, build(board, [{ flip: 2 }])).hot, false);
});

test("more turns and more push hold more paper clips", () => {
  const held = (gapA: CircuitPartId, gapB: CircuitPartId) =>
    magnets("stronger-magnet", [
      { put: [1, gapA] },
      { put: [2, gapB] },
      { flip: 3 },
    ]).map((magnet) => magnet.clips);
  assert.deepEqual(held("wire", "coil-nail-10"), [1]);
  assert.deepEqual(held("wire", "coil-nail-30"), [3]);
  assert.deepEqual(held("battery", "coil-nail-10"), [2]);
  assert.deepEqual(held("battery", "coil-nail-30"), [CIRCUIT_CLIPS]);
  // With a gap still empty, nothing goes round, and nothing is held.
  assert.deepEqual(
    magnets("stronger-magnet", [{ put: [2, "coil-nail-30"] }, { flip: 3 }]),
    [{ slot: 2, part: "coil-nail-30", on: false, clips: 0 }],
  );
  // Little electricity holds half as many, and never more than there are.
  assert.equal(coilClips("coil-nail-10", "dim"), 0);
  assert.equal(coilClips("coil-nail-30", "dim"), 1);
  for (const coil of Object.keys(CIRCUIT_COILS))
    assert.ok(isCoil(coil as CircuitPartId), coil);
  assert.equal(isCoil("wire"), false);
});

test("only a coil with iron inside picks up a paper clip", () => {
  const board = circuitBoard("why-the-nail")!;
  assert.deepEqual(boardThings(board), [
    "coil-empty",
    "coil-stick",
    "coil-nail-30",
  ]);
  for (const coil of boardThings(board)) {
    const state = build(board, [{ put: [1, coil] }]);
    const run = runBoard(board, state);
    // Electricity goes through every coil, and the bulb says so.
    assert.equal(run.flowing, true, coil);
    assert.equal(run.loads[0]!.level, "bright", coil);
    assert.equal(run.magnets[0]!.on, true, coil);
    assert.equal(run.magnets[0]!.clips > 0, coil === "coil-nail-30", coil);
    assert.equal(testPasses(coil), coil === "coil-nail-30", coil);
    assert.deepEqual(state.tried, [coil]);
  }
  assert.equal(testPasses("coin"), true);
  assert.equal(testPasses("eraser"), false);
});

test("a magnet says what it is doing", () => {
  assert.equal(magnetWords({ on: false, clips: 0 }), "Off");
  assert.equal(
    magnetWords({ on: true, clips: 0 }),
    "On, but too weak to lift a paper clip",
  );
  assert.equal(magnetWords({ on: true, clips: 1 }), "Holds 1 paper clip");
  assert.equal(magnetWords({ on: true, clips: 3 }), "Holds 3 paper clips");
});

test("a coil is on the top, in a loop that always has a bulb", () => {
  const coil = (slot: (typeof CIRCUIT_BOARDS)[number]["top"][number]) =>
    "part" in slot ? isCoil(slot.part) : "gap" in slot && slot.gap.some(isCoil);
  let boards = 0;
  for (const board of CIRCUIT_BOARDS) {
    const placed = boardSlots(board);
    if (!placed.some(({ slot }) => coil(slot))) continue;
    boards += 1;
    // Its nail hangs down inside the loop, over a clear bottom.
    for (const { slot, side } of placed)
      if (coil(slot)) assert.equal(side, "top", board.id);
    assert.deepEqual(board.bottom, [], board.id);
    assert.equal(placed.filter(({ slot }) => coil(slot)).length, 1, board.id);
    // A coil resists nothing, so a bulb that can't be taken out keeps the
    // loop from getting too hot.
    assert.ok(
      placed.some(({ slot }) => "part" in slot && slot.part === "bulb"),
      board.id,
    );
  }
  assert.equal(boards, 3);
});

test("the block says why nothing is going round", () => {
  const loop = circuitBoard("build-the-loop")!;
  assert.deepEqual(runBoard(loop, circuitStart(loop)).why, {
    what: "gap",
    slot: 1,
  });
  const open = runBoard(
    loop,
    build(loop, [
      { put: [1, "bulb"] },
      { put: [2, "switch"] },
      { put: [3, "wire"] },
    ]),
  );
  assert.deepEqual(open.why, { what: "switch", slot: 2 });
  assert.equal(circuitSays(open), "A switch is off.");
  const side = circuitBoard("two-switches-side")!;
  assert.deepEqual(runBoard(side, circuitStart(side)).why, {
    what: "switch",
    slot: 1,
  });
});

test("a gap takes only what its tray has, and only a switch flips", () => {
  const board = circuitBoard("spin-the-fan")!;
  const start = circuitStart(board);
  assert.equal(circuitPut(board, start, 1, "battery"), start);
  assert.equal(circuitPut(board, start, 0, "bulb"), start);
  assert.equal(circuitFlip(board, start, 0), start);
  assert.equal(circuitFlip(board, start, 1), start);
  // Taking a part out leaves the gap empty again.
  const fan = circuitPut(board, start, 1, "fan");
  assert.deepEqual(circuitPut(board, fan, 1, null).put, start.put);
  // A switch put in a gap goes in open, each time.
  const loop = circuitBoard("build-the-loop")!;
  const closed = build(loop, [{ put: [1, "switch"] }, { flip: 1 }]);
  assert.equal(closed.closed[1], true);
  assert.equal(circuitPut(loop, closed, 1, "switch").closed[1], false);
});
