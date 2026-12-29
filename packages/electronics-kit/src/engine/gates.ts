// Logic gates: switches go into AND, OR, NOT and XOR gates, and a lamp
// shows what comes out. A circuit is one gate, or a few joined up. Pure: the
// gates' rules, the circuits we wrote, and their truth tables.

export const GATES = ["and", "or", "not", "xor"] as const;
export type GateKind = (typeof GATES)[number];

/** How many wires go into a gate: one for NOT, two for the rest. */
export function gateInputs(gate: GateKind): 1 | 2 {
  return gate === "not" ? 1 : 2;
}

/** What comes out of a gate. NOT only looks at `a`. */
export function gateOut(gate: GateKind, a: boolean, b: boolean): boolean {
  switch (gate) {
    case "and":
      return a && b;
    case "or":
      return a || b;
    case "not":
      return !a;
    case "xor":
      return a !== b;
  }
}

/** What a gate does, in words a 9 year old can read. */
export const GATE_SAYS: Record<GateKind, string> = {
  and: "AND is on only when both switches are on.",
  or: "OR is on when one switch is on, or both.",
  not: "NOT flips it: on becomes off, and off becomes on.",
  xor: "XOR is on when just one switch is on, not both.",
};

/** Where a wire comes from: a switch, or a gate earlier in the circuit. */
export type GateSource = { input: number } | { gate: number };

export type GateNode = {
  gate: GateKind;
  /** One wire for NOT, two for the rest. Only switches and earlier gates. */
  from: readonly GateSource[];
};

export type GateCircuit = {
  id: string;
  /** Its name in the title bar, such as "AND gate". */
  name: string;
  /** What it is, in a line under the circuit. */
  about: string;
  /** The switches' names, top to bottom. */
  inputs: readonly string[];
  gates: readonly GateNode[];
  /** The lamps, each lit by a switch or a gate. */
  lamps: readonly { name: string; from: GateSource }[];
};

const GATE_NAMES: Record<GateKind, string> = {
  and: "AND gate",
  or: "OR gate",
  not: "NOT gate",
  xor: "XOR gate",
};

/** One gate by itself, with its switches and its lamp. */
export function singleGate(
  gate: GateKind,
  inputs?: readonly string[],
  lamp?: string,
): GateCircuit {
  const count = gateInputs(gate);
  const names = count === 1 ? ["A"] : ["A", "B"];
  return {
    id: gate,
    name: GATE_NAMES[gate],
    about: GATE_SAYS[gate],
    inputs: names.map((name, index) => inputs?.[index] || name),
    gates: [
      {
        gate,
        from: names.map((_, index) => ({ input: index })),
      },
    ],
    lamps: [{ name: lamp || "Lamp", from: { gate: 0 } }],
  };
}

/** The circuits we wrote, picked by name with `circuit:`. */
export const GATE_CIRCUITS: readonly GateCircuit[] = [
  {
    id: "door-lock",
    name: "Door lock",
    about: "The door opens only with the key AND the code.",
    inputs: ["Key", "Code"],
    gates: [{ gate: "and", from: [{ input: 0 }, { input: 1 }] }],
    lamps: [{ name: "Door opens", from: { gate: 0 } }],
  },
  {
    id: "alarm",
    name: "House alarm",
    about: "The alarm rings when it is set AND the door OR the window is open.",
    inputs: ["Door open", "Window open", "Alarm set"],
    gates: [
      { gate: "or", from: [{ input: 0 }, { input: 1 }] },
      { gate: "and", from: [{ gate: 0 }, { input: 2 }] },
    ],
    lamps: [{ name: "Alarm rings", from: { gate: 1 } }],
  },
  {
    id: "not-and",
    name: "AND, then NOT",
    about: "A NOT gate flips what the AND gate says.",
    inputs: ["A", "B"],
    gates: [
      { gate: "and", from: [{ input: 0 }, { input: 1 }] },
      { gate: "not", from: [{ gate: 0 }] },
    ],
    lamps: [{ name: "Lamp", from: { gate: 1 } }],
  },
  {
    id: "one-not-both",
    name: "One, but not both",
    about: "Three kinds of gate, joined up, do the same job as one XOR gate.",
    inputs: ["A", "B"],
    gates: [
      { gate: "or", from: [{ input: 0 }, { input: 1 }] },
      { gate: "and", from: [{ input: 0 }, { input: 1 }] },
      { gate: "not", from: [{ gate: 1 }] },
      { gate: "and", from: [{ gate: 0 }, { gate: 2 }] },
    ],
    lamps: [{ name: "Lamp", from: { gate: 3 } }],
  },
  {
    id: "adder",
    name: "Adding with gates",
    about:
      "Two gates add two bits. The lamps show the answer in binary: one lamp is worth 2, the other is worth 1.",
    inputs: ["A", "B"],
    gates: [
      { gate: "and", from: [{ input: 0 }, { input: 1 }] },
      { gate: "xor", from: [{ input: 0 }, { input: 1 }] },
    ],
    lamps: [
      { name: "Worth 2", from: { gate: 0 } },
      { name: "Worth 1", from: { gate: 1 } },
    ],
  },
];

export function gateCircuit(id: string): GateCircuit | null {
  const plain = id.trim().toLowerCase();
  return GATE_CIRCUITS.find((circuit) => circuit.id === plain) ?? null;
}

export function gateKind(name: string): GateKind | null {
  const plain = name.trim().toLowerCase();
  return (GATES as readonly string[]).includes(plain)
    ? (plain as GateKind)
    : null;
}

/** What every gate and lamp shows, for the switches as they are. */
export function runCircuit(
  circuit: GateCircuit,
  inputs: readonly boolean[],
): { gates: boolean[]; lamps: boolean[] } {
  const gates: boolean[] = [];
  const read = (source: GateSource) =>
    "input" in source
      ? (inputs[source.input] ?? false)
      : (gates[source.gate] ?? false);
  for (const node of circuit.gates) {
    const a = read(node.from[0]!);
    const b = node.from[1] ? read(node.from[1]) : false;
    gates.push(gateOut(node.gate, a, b));
  }
  return { gates, lamps: circuit.lamps.map((lamp) => read(lamp.from)) };
}

/** Which row of the truth table the switches are on: 0 is all off. */
export function truthRow(inputs: readonly boolean[]): number {
  return inputs.reduce((row, on) => row * 2 + (on ? 1 : 0), 0);
}

/** Every way the switches can be set, counting up, with the lamps for each. */
export function truthTable(
  circuit: GateCircuit,
): { inputs: boolean[]; lamps: boolean[] }[] {
  const count = circuit.inputs.length;
  return Array.from({ length: 2 ** count }, (_, row) => {
    const inputs = Array.from(
      { length: count },
      (_, index) => Math.floor(row / 2 ** (count - 1 - index)) % 2 === 1,
    );
    return { inputs, lamps: runCircuit(circuit, inputs).lamps };
  });
}
