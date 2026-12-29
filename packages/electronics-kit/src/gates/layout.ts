// Where a circuit's parts go in its drawing: the switches in a column on the
// left, each gate one column right of the furthest thing wired into it, and
// the lamps on the right. Wires run level, with one upright stretch.
//
// Pure: numbers only, in the drawing's own units.

import type { GateCircuit, GateKind, GateSource } from "../engine";

export type Point = { x: number; y: number };

export type GateWire = {
  from: GateSource;
  /** The line, as an SVG path. */
  path: string;
};

export type GateLayout = {
  width: number;
  height: number;
  /** The middle of each switch's lettered dot. */
  inputs: Point[];
  /** The middle of each gate. */
  gates: (Point & { kind: GateKind })[];
  /** The middle of each lamp. */
  lamps: Point[];
  wires: GateWire[];
  /** Where a wire splits in two. */
  joins: (Point & { from: GateSource })[];
};

/** Half a gate's width and height. */
export const GATE_HALF = { x: 30, y: 22 };
export const INPUT_RADIUS = 13;
export const LAMP_RADIUS = 17;

const INPUT_X = 24;
const FIRST_GATE_X = 118;
const COLUMN = 94;
const LAMP_GAP = 78;
const ROW = 62;
const TOP = 16;
/** Room under the lowest lamp for its name and "On" or "Off". */
const LAMP_WORDS = 40;
/** With one lamp over another, each has one line: "Worth 2: On". */
const LAMP_LINE = 22;
/** How far apart two wires into one gate are. */
const PORT = 11;

/** How far right of its middle a gate's wire comes out. */
function outOf(kind: GateKind) {
  return kind === "not" ? GATE_HALF.x + 8 : GATE_HALF.x;
}

/** Items one under the other, in the middle of the drawing's height. */
function column(count: number, tall: number): number[] {
  const first = (tall - (count - 1) * ROW) / 2;
  return Array.from({ length: count }, (_, index) => first + index * ROW);
}

function sameSource(a: GateSource, b: GateSource) {
  return "input" in a
    ? "input" in b && a.input === b.input
    : "gate" in b && a.gate === b.gate;
}

export function layoutCircuit(circuit: GateCircuit): GateLayout {
  // A gate's column: one past the furthest thing wired into it.
  const depths: number[] = [];
  for (const node of circuit.gates)
    depths.push(
      1 +
        Math.max(
          ...node.from.map((source) =>
            "input" in source ? 0 : (depths[source.gate] ?? 0),
          ),
        ),
    );
  const deepest = Math.max(1, ...depths);
  const perColumn = Array.from(
    { length: deepest },
    (_, index) => depths.filter((depth) => depth === index + 1).length,
  );
  const rows = Math.max(
    circuit.inputs.length,
    circuit.lamps.length,
    ...perColumn,
  );
  const tall = rows * ROW;

  const inputs = column(circuit.inputs.length, tall).map((y) => ({
    x: INPUT_X,
    y: y + TOP,
  }));

  const gates: (Point & { kind: GateKind })[] = [];
  const at = (source: GateSource): Point =>
    "input" in source ? inputs[source.input]! : gates[source.gate]!;
  for (let depth = 1; depth <= deepest; depth += 1) {
    const here = circuit.gates
      .map((node, index) => ({ node, index }))
      .filter(({ index }) => depths[index] === depth);
    const spread = column(here.length, tall);
    here.forEach(({ node, index }, place) => {
      // One gate in its column sits level with what feeds it. Several
      // share the column's height.
      const y =
        here.length === 1
          ? node.from.reduce((sum, source) => sum + at(source).y, 0) /
            node.from.length
          : spread[place]! + TOP;
      gates[index] = {
        kind: node.gate,
        x: FIRST_GATE_X + (depth - 1) * COLUMN,
        y,
      };
    });
  }

  const lampX = FIRST_GATE_X + (deepest - 1) * COLUMN + LAMP_GAP;
  const lamps = circuit.lamps.map((lamp) => ({ x: lampX, y: at(lamp.from).y }));

  // Every place a wire ends: a gate's port, or a lamp.
  const ends: { from: GateSource; to: Point; depth: number; port: number }[] =
    [];
  circuit.gates.forEach((node, index) => {
    const gate = gates[index]!;
    node.from.forEach((source, port) => {
      const y =
        node.from.length === 1 ? gate.y : gate.y + (port === 0 ? -PORT : PORT);
      ends.push({
        from: source,
        // Just inside the gate, which is drawn over it: an OR gate's back
        // is curved.
        to: { x: gate.x - GATE_HALF.x + 6, y },
        depth: depths[index]!,
        port,
      });
    });
  });
  circuit.lamps.forEach((lamp, index) => {
    ends.push({
      from: lamp.from,
      to: { x: lamps[index]!.x - LAMP_RADIUS, y: lamps[index]!.y },
      depth: deepest + 1,
      port: 0,
    });
  });

  const wires: GateWire[] = [];
  const joins: (Point & { from: GateSource })[] = [];
  const sources: GateSource[] = [
    ...circuit.inputs.map((_, input) => ({ input })),
    ...circuit.gates.map((_, gate) => ({ gate })),
  ];
  for (const source of sources) {
    const mine = ends.filter((end) => sameSource(end.from, source));
    if (!mine.length) continue;
    const middle = at(source);
    const start: Point =
      "input" in source
        ? { x: middle.x + INPUT_RADIUS, y: middle.y }
        : { x: middle.x + outOf(gates[source.gate]!.kind), y: middle.y };
    // A wire runs level, turns up or down once, and runs level again. A
    // switch wired to the gates beside it turns beside the switch, each
    // switch a little further out. Any other wire turns just before where
    // it ends. So no two upright stretches share a line.
    const turns = new Map<number, typeof mine>();
    for (const end of mine) {
      const turn =
        "input" in source && end.depth === 1
          ? start.x + 10 + source.input * 9
          : end.to.x - 12 - end.port * 8;
      turns.set(turn, [...(turns.get(turn) ?? []), end]);
    }
    const order = [...turns.keys()].sort((a, b) => a - b);
    order.forEach((turn, index) => {
      const here = turns.get(turn)!;
      for (const end of here)
        wires.push({
          from: source,
          path: `M${start.x} ${start.y}H${turn}V${end.to.y}H${end.to.x}`,
        });
      // A dot wherever three stretches of the wire meet.
      const carriesOn = index < order.length - 1;
      const stops = [...new Set([start.y, ...here.map((end) => end.to.y)])];
      for (const y of stops) {
        let meet = 0;
        if (y === start.y) meet += carriesOn ? 2 : 1;
        if (stops.some((other) => other < y)) meet += 1;
        if (stops.some((other) => other > y)) meet += 1;
        if (here.some((end) => end.to.y === y)) meet += 1;
        if (meet >= 3) joins.push({ x: turn, y, from: source });
      }
    });
  }

  // One lamp has its name, then "On" or "Off" under it. Lamps one over
  // another have no room for two lines, so each says both in one.
  const stacked = circuit.lamps.length > 1;
  const longest =
    Math.max(...circuit.lamps.map((lamp) => lamp.name.length)) +
    (stacked ? 5 : 0);
  return {
    width: Math.round(lampX + Math.max(LAMP_RADIUS + 16, longest * 3.8 + 8)),
    height: tall + TOP + (stacked ? LAMP_LINE : LAMP_WORDS),
    inputs,
    gates,
    lamps,
    wires,
    joins,
  };
}

/** A gate's outline, round its own middle. */
export function gateShape(kind: GateKind): string {
  const { x, y } = GATE_HALF;
  switch (kind) {
    case "and":
      return `M${-x} ${-y}H${x - y}A${y} ${y} 0 0 1 ${x - y} ${y}H${-x}Z`;
    case "or":
    case "xor":
      return `M${-x} ${-y}Q${x * 0.2} ${-y} ${x} 0Q${x * 0.2} ${y} ${-x} ${y}Q${-x + 14} 0 ${-x} ${-y}Z`;
    case "not":
      return `M${-x} ${-y}L${x - 6} 0L${-x} ${y}Z`;
  }
}
