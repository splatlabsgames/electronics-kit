// The Electronics kit's boards, in three sizes. A board is what is built into
// the kit (a battery, a knob, a switch, a push button, and on a bigger board a
// buzzer, a meter and a light sensor), its breadboard, and which drawers of
// parts it has.
//
// A junction is a place a leg goes: one of a built-in part's ports, or one
// column of the breadboard. A column's holes are joined, as on a real
// breadboard, so the whole column is one junction with room for a few legs.
//
// Pure: what each board has.

import type { KitPartId } from "./parts";

export const KIT_SIZES = ["small", "medium", "large"] as const;
export type KitSize = (typeof KIT_SIZES)[number];

export type KitBuiltIn = {
  id: string;
  /** Its name on the board and in the block's words. */
  name: string;
} &
  /**
   * `taps` are ends part of the way up it, in volts, lowest first: a 9 volt
   * battery with taps at 3 and 6 has four ends.
   */
  (
    | { kind: "battery"; volts: number; taps?: readonly number[] }
    /** Turned up it lets most through. Turned down it holds back `ohms`. */
    | { kind: "knob"; ohms: number }
    | { kind: "switch" }
    /** Lets electricity through only while it is held down. */
    | { kind: "button" }
    /** Sounds while enough electricity goes through it. */
    | { kind: "buzzer" }
    /** Reads the push between its two ends, in volts. */
    | { kind: "meter" }
    /** Holds back less the more light is on it. */
    | { kind: "light" }
    /**
     * A two-way switch: its middle end is joined to its up end or to its
     * down end, never to both.
     */
    | { kind: "toggle" }
    /**
     * A switch that electricity works. While enough goes through its coil,
     * its middle end is joined to its on end; with less, to its off end.
     */
    | { kind: "relay" }
    /** Sounds when the electricity in it goes on and off quickly. */
    | { kind: "speaker" }
    /**
     * Shows a number: the sum of its ends marked 8, 4, 2 and 1 that have
     * electricity on them.
     */
    | { kind: "display" }
  );

export type KitBuiltInKind = KitBuiltIn["kind"];

/** What each of a number display's ends is worth, the biggest first. */
export const DISPLAY_BITS = [8, 4, 2, 1] as const;

const TWO_ENDS = [
  { id: "a", name: "left end" },
  { id: "b", name: "right end" },
] as const;

/** A built-in part's ports, in the order they are drawn. */
export function builtInPorts(
  part: KitBuiltIn,
): readonly { id: string; name: string }[] {
  if (part.kind === "meter")
    return [
      { id: "a", name: "red end" },
      { id: "b", name: "black end" },
    ];
  if (part.kind === "toggle")
    return [
      { id: "up", name: "up end" },
      { id: "mid", name: "middle end" },
      { id: "down", name: "down end" },
    ];
  if (part.kind === "relay")
    return [
      { id: "coil1", name: "coil, left end" },
      { id: "coil2", name: "coil, right end" },
      { id: "off", name: "off end" },
      { id: "mid", name: "middle end" },
      { id: "on", name: "on end" },
    ];
  if (part.kind === "display")
    return [
      { id: "plus", name: "plus end" },
      ...DISPLAY_BITS.map((bit) => ({ id: `d${bit}`, name: `${bit} end` })),
      { id: "minus", name: "minus end" },
    ];
  if (part.kind !== "battery") return TWO_ENDS;
  if (!part.taps?.length)
    return [
      { id: "plus", name: "plus end" },
      { id: "minus", name: "minus end" },
    ];
  // The most volts first, as the plus end is, and the minus end last.
  return [
    { id: "plus", name: `${part.volts} volt end` },
    ...[...part.taps]
      .reverse()
      .map((volts) => ({ id: tapPort(volts), name: `${volts} volt end` })),
    { id: "minus", name: "minus end" },
  ];
}

/** A battery tap's port: `tap3` is the 3 volt end. */
export function tapPort(volts: number): string {
  return `tap${volts}`;
}

export type KitBoard = {
  id: KitSize;
  /** Its name in the size picker. */
  name: string;
  /** What it is, in a line. */
  about: string;
  /** Whether parts say their volts and ohms. The small board has words only. */
  numbers: boolean;
  builtIn: readonly KitBuiltIn[];
  /** How many columns its breadboard has, in all its blocks together. */
  rows: number;
  /**
   * How many blocks the columns are in, one above the other, each with the
   * same number of columns. They are numbered along the top block first.
   */
  banks: number;
  /**
   * It has two rails beside its breadboard: long junctions, a red one and
   * a blue one, with a hole over each column. Nothing joins them to the
   * battery until the student does.
   */
  rails?: boolean;
  /** The parts its drawers hold, when a project does not say. */
  drawers: readonly KitPartId[];
};

/** A board's rails, by color. */
export const KIT_RAILS = [
  { id: "railRed", name: "Red rail" },
  { id: "railBlue", name: "Blue rail" },
] as const;

/** How many columns each block of a board's breadboard has. */
export function bankColumns(board: KitBoard): number {
  return Math.ceil(board.rows / board.banks);
}

/** How many legs a port takes. */
export const PORT_ROOM = 3;
/** How many legs a column of the breadboard takes: one for each hole. */
export const ROW_ROOM = 5;
/** The most parts and wires a board takes. */
export const MOST_PLACED = 80;

export type KitJunction = {
  /** `battery.plus`, `row3`. */
  id: string;
  /** "Battery, plus end", "Row 3". */
  name: string;
  /** How many legs it takes. */
  room: number;
  /** The built-in part it is a port of. Null for a column of breadboard. */
  builtIn: string | null;
};

export function portId(builtIn: string, port: string): string {
  return `${builtIn}.${port}`;
}

export function rowId(row: number): string {
  return `row${row}`;
}

/** Every junction of a board: its ports first, then its breadboard. */
export function boardJunctions(board: KitBoard): KitJunction[] {
  return [
    ...board.builtIn.flatMap((part) =>
      builtInPorts(part).map((port) => ({
        id: portId(part.id, port.id),
        name: `${part.name}, ${port.name}`,
        room: PORT_ROOM,
        builtIn: part.id,
      })),
    ),
    ...Array.from({ length: board.rows }, (_, index) => ({
      id: rowId(index + 1),
      name: `Row ${index + 1}`,
      room: ROW_ROOM,
      builtIn: null,
    })),
    // A rail has a hole over each column of a block.
    ...(board.rails ? KIT_RAILS : []).map((rail) => ({
      ...rail,
      room: bankColumns(board),
      builtIn: null,
    })),
  ];
}

/**
 * Where a chip sits when the student presses a column: across the gap
 * between two blocks of breadboard, as a real one does, with its first leg
 * at the bottom left. Its legs go along the top holes of the block below,
 * left to right, then back along the bottom holes of the block above. The
 * chip moves left to fit, and a press in the last block seats it over the
 * gap above. Null on a board with one block, or too few columns.
 */
export function chipSeat(
  board: KitBoard,
  legs: number,
  row: number,
): { at: string[]; holes: number[] } | null {
  const columns = bankColumns(board);
  const half = legs / 2;
  if (board.banks < 2 || half > columns || row < 1 || row > board.rows)
    return null;
  const upper = Math.min(Math.floor((row - 1) / columns), board.banks - 2);
  const left = Math.min((row - 1) % columns, columns - half);
  const along = Array.from({ length: half }, (_, index) => left + index);
  return {
    at: [
      ...along.map((column) => rowId((upper + 1) * columns + column + 1)),
      ...along.reverse().map((column) => rowId(upper * columns + column + 1)),
    ],
    holes: [
      ...Array.from({ length: half }, () => 0),
      ...Array.from({ length: half }, () => ROW_ROOM - 1),
    ],
  };
}

export const KIT_BOARDS: readonly KitBoard[] = [
  {
    id: "small",
    name: "Small",
    about:
      "A battery, a knob, a switch, a push button and one row of breadboard.",
    numbers: false,
    builtIn: [
      { id: "battery", name: "Battery", kind: "battery", volts: 4.5 },
      { id: "knob", name: "Knob", kind: "knob", ohms: 1000 },
      { id: "switch", name: "Switch", kind: "switch" },
      { id: "button", name: "Push button", kind: "button" },
    ],
    rows: 8,
    banks: 1,
    drawers: ["wire", "resistor", "led", "fan", "sign", "lamp"],
  },
  {
    id: "medium",
    name: "Medium",
    about:
      "A 9 volt battery with a 3 volt and a 6 volt end, two knobs, a switch, two push buttons, a buzzer, a light sensor, a meter and a block of breadboard.",
    numbers: true,
    builtIn: [
      {
        id: "battery",
        name: "Battery",
        kind: "battery",
        volts: 9,
        taps: [3, 6],
      },
      { id: "meter", name: "Meter", kind: "meter" },
      { id: "knob1", name: "Knob 1", kind: "knob", ohms: 10_000 },
      { id: "knob2", name: "Knob 2", kind: "knob", ohms: 100_000 },
      { id: "switch", name: "Switch", kind: "switch" },
      { id: "light", name: "Light sensor", kind: "light" },
      { id: "button1", name: "Push button 1", kind: "button" },
      { id: "button2", name: "Push button 2", kind: "button" },
      { id: "buzzer", name: "Buzzer", kind: "buzzer" },
    ],
    rows: 24,
    banks: 2,
    drawers: [
      "wire",
      "resistor",
      "led",
      "capacitor",
      "diode",
      "transistor",
      "fan",
      "sign",
      "lamp",
      "launcher",
    ],
  },
  {
    id: "large",
    name: "Large",
    about:
      "A 9 volt battery with five more ends, three knobs, a two-way switch, four push buttons, a buzzer, a speaker, a light sensor, a relay, a number display, a meter, two rails and three blocks of breadboard that chips fit across.",
    numbers: true,
    builtIn: [
      {
        id: "battery",
        name: "Battery",
        kind: "battery",
        volts: 9,
        taps: [1.5, 3, 4.5, 6, 7.5],
      },
      { id: "meter", name: "Meter", kind: "meter" },
      { id: "knob1", name: "Knob 1", kind: "knob", ohms: 10_000 },
      { id: "knob2", name: "Knob 2", kind: "knob", ohms: 100_000 },
      { id: "knob3", name: "Knob 3", kind: "knob", ohms: 1_000_000 },
      { id: "toggle", name: "Two-way switch", kind: "toggle" },
      { id: "light", name: "Light sensor", kind: "light" },
      { id: "button1", name: "Push button 1", kind: "button" },
      { id: "button2", name: "Push button 2", kind: "button" },
      { id: "button3", name: "Push button 3", kind: "button" },
      { id: "button4", name: "Push button 4", kind: "button" },
      { id: "buzzer", name: "Buzzer", kind: "buzzer" },
      { id: "speaker", name: "Speaker", kind: "speaker" },
      { id: "relay", name: "Relay", kind: "relay" },
      { id: "display", name: "Number display", kind: "display" },
    ],
    rows: 54,
    banks: 3,
    rails: true,
    drawers: [
      "wire",
      "resistor",
      "led",
      "capacitor",
      "diode",
      "transistor",
      "timer",
      "gates",
      "fan",
      "sign",
      "lamp",
      "launcher",
    ],
  },
];

export function kitBoard(id: string): KitBoard | null {
  const plain = id.trim().toLowerCase();
  return KIT_BOARDS.find((board) => board.id === plain) ?? null;
}
