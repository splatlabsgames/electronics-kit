// Where a kit's board is drawn: the battery along the top, plus end on the
// left as in the Circuit builder, with the meter beside it; the breadboard in
// the middle, one block above the other; and the knobs, the switch, the
// push buttons and the rest along the bottom, in rows. Each built-in part
// has a port at either end. A battery with more than two ends is drawn as
// its cells in a row, with an end between each two. A column of the
// breadboard has five holes, one for each leg it takes, and a leg goes in
// the hole the visitor presses.
//
// A placed part is a line from one leg's end to the other's, with its
// picture in the middle. A wire sags, and two things between the same two
// junctions bow apart, so neither hides the other. A part with three legs
// sits above its holes, with a leg down to each.
//
// Pure: numbers only, in the drawing's own units.

import {
  DISPLAY_BITS,
  KIT_RAILS,
  type KitBoard,
  type KitBuiltIn,
  type KitPlaced,
  PORT_ROOM,
  ROW_ROOM,
  bankColumns,
  builtInPorts,
  portId,
  rowId,
} from "../engine";

import type { Point } from "../gates/layout";

/** The least a board is wide, and how far its breadboard is from its sides. */
const LEAST_WIDTH = 400;
const SIDE = 46;
const BATTERY_Y = 54;
/** How far a battery's ports are from its middle, when it has two ends. */
const BATTERY_REACH = 130;
/**
 * From one end of a battery with taps to the next, with a cell between: the
 * most, and the least a cell's picture fits in.
 */
const CELL_STEP = 116;
const LEAST_CELL_STEP = 100;
/** From a battery's last end to the middle of the meter beside it. */
const METER_GAP = 100;
const ROW_STEP = 44;
const ROW_TOP = 126;
const HOLE_STEP = 28;
/** From the top of one block of breadboard to the top of the next. */
const BANK_STEP = 174;
/** From a block's last holes down to the first row of controls. */
const CONTROLS_GAP = 98;
/** From one row of controls to the next, and the least room one takes. */
const CONTROLS_STEP = 96;
const CONTROL_ROOM = 130;
/** How far a knob's, a switch's or a push button's ports are from its middle. */
const CONTROL_REACH = 40;
/** From the last row of controls to the bottom of the board. */
const FOOT = 56;
/** How far a rail is from the block of breadboard beside it. */
const RAIL_GAP = 40;
/** The same for the rail over it, which has the columns' numbers under it. */
const RAIL_OVER = 56;
/**
 * The parts with more than two ends have a row of their own, under the
 * others: how far under, how much room each takes, and how far it is from
 * that row down to the bottom of the board.
 */
const BIG_STEP = 118;
const BIG_ROOM: Partial<Record<KitBuiltIn["kind"], number>> = {
  toggle: 150,
  relay: 250,
  display: 300,
};
const BIG_FOOT = 96;
/** Where a two-way switch's ends are, from its middle. */
export const TOGGLE_ENDS = {
  up: { x: 40, y: -24 },
  mid: { x: -40, y: 0 },
  down: { x: 40, y: 24 },
} as const;
/** Where a relay's ends are, from its middle: its coil, then its switch. */
export const RELAY_ENDS = {
  coil1: { x: -80, y: -24 },
  coil2: { x: -80, y: 24 },
  off: { x: 80, y: -24 },
  mid: { x: 0, y: 0 },
  on: { x: 80, y: 24 },
} as const;
/** A number display's ends are in a row under it, this far apart. */
export const DISPLAY_END_STEP = 44;
export const DISPLAY_ENDS_Y = 34;

/** Half the width of a column of breadboard, and how far past its end holes. */
export const ROW_HALF = 15;
export const ROW_PAD = 16;
export const PORT_RADIUS = 11;
/** How far from its middle a press on a port still counts. */
export const PORT_PRESS = 20;

export type JunctionPlace = Point & {
  id: string;
  /** A column of breadboard. A port is not. */
  row: boolean;
  /** A rail: a long junction with its holes in a line across the board. */
  rail?: "red" | "blue";
  /** Where each leg it takes ends: a row's holes, or a port's middle. */
  holes: Point[];
};

export type BuiltInPlace = Point & {
  part: KitBuiltIn;
  /** Its ports' middles, in the order of `builtInPorts`. */
  ports: Point[];
  /**
   * A battery's cells, where it is drawn as cells in a row: each cell's
   * middle, the one by the plus end first. Its ports are between them.
   */
  cells?: Point[];
  /** Where its name is written. */
  label: Point;
  /** What is written by each of its ends, for a part with more than two. */
  marks?: (Point & { text: string })[];
};

export type KitLayout = {
  width: number;
  height: number;
  junctions: JunctionPlace[];
  builtIn: BuiltInPlace[];
};

export function layoutKit(board: KitBoard): KitLayout {
  const columns = bankColumns(board);
  const width = Math.max(LEAST_WIDTH, (columns - 1) * ROW_STEP + SIDE * 2);
  const middle = width / 2;
  const batteries = board.builtIn.filter((part) => part.kind === "battery");
  const meters = board.builtIn.filter((part) => part.kind === "meter");
  const big = board.builtIn.filter((part) => BIG_ROOM[part.kind]);
  const controls = board.builtIn.filter(
    (part) =>
      part.kind !== "battery" && part.kind !== "meter" && !BIG_ROOM[part.kind],
  );
  // A board with rails has its red one over the breadboard, and its blue
  // one under it.
  const rowTop = ROW_TOP + (board.rails ? RAIL_OVER : 0);
  // The top of the board: the battery, then each meter.
  const top = new Map<string, BuiltInPlace>();
  const tapped = batteries.find((part) => builtInPorts(part).length > 2);
  if (tapped) {
    const ends = builtInPorts(tapped).length;
    const meterRoom = meters.length * (METER_GAP + CONTROL_REACH + PORT_PRESS);
    // Many cells sit closer together, to fit across the board.
    const cellStep = Math.max(
      LEAST_CELL_STEP,
      Math.min(
        CELL_STEP,
        (width - PORT_PRESS * 2 - 8 - meterRoom) / (ends - 1),
      ),
    );
    const wide = (ends - 1) * cellStep + meterRoom;
    const first = middle - wide / 2;
    const ports = Array.from({ length: ends }, (_, index) => ({
      x: first + index * cellStep,
      y: BATTERY_Y,
    }));
    const x = (ports[0]!.x + ports.at(-1)!.x) / 2;
    top.set(tapped.id, {
      part: tapped,
      x,
      y: BATTERY_Y,
      ports,
      cells: ports.slice(1).map((port) => ({
        x: port.x - cellStep / 2,
        y: BATTERY_Y,
      })),
      label: { x, y: BATTERY_Y + LABEL_UNDER },
    });
    meters.forEach((part, index) => {
      const x =
        ports.at(-1)!.x +
        METER_GAP +
        index * (METER_GAP + CONTROL_REACH + PORT_PRESS);
      top.set(part.id, twoEnds(part, x, BATTERY_Y, CONTROL_REACH));
    });
  } else {
    for (const part of batteries)
      top.set(part.id, twoEnds(part, middle, BATTERY_Y, BATTERY_REACH));
    // With no room beside the battery, a meter goes with the controls.
    controls.push(...meters);
  }
  const lastHoles =
    rowTop +
    (board.banks - 1) * BANK_STEP +
    (ROW_ROOM - 1) * HOLE_STEP +
    (board.rails ? RAIL_GAP : 0);
  const perRow = Math.max(1, Math.floor(width / CONTROL_ROOM));
  const controlRows = Math.ceil(controls.length / perRow);
  const lastControls =
    lastHoles + CONTROLS_GAP + Math.max(0, controlRows - 1) * CONTROLS_STEP;
  // The parts with more ends: in one row, each with the room it needs.
  const bigY = lastControls + (controlRows ? BIG_STEP : 0);
  const bigRoom = big.reduce((sum, part) => sum + BIG_ROOM[part.kind]!, 0);
  const bigSpare = (width - bigRoom) / (big.length + 1);
  const builtIn: BuiltInPlace[] = board.builtIn.map((part) => {
    const atTop = top.get(part.id);
    if (atTop) return atTop;
    const bigIndex = big.indexOf(part);
    if (bigIndex >= 0) {
      const before = big
        .slice(0, bigIndex)
        .reduce((sum, each) => sum + BIG_ROOM[each.kind]!, 0);
      return manyEnds(
        part,
        bigSpare * (bigIndex + 1) + before + BIG_ROOM[part.kind]! / 2,
        bigY,
      );
    }
    const index = controls.indexOf(part);
    const row = Math.floor(index / perRow);
    // The last row may have fewer, and is spread out the same.
    const inRow = Math.min(perRow, controls.length - row * perRow);
    return twoEnds(
      part,
      (width / inRow) * ((index % perRow) + 0.5),
      lastHoles + CONTROLS_GAP + row * CONTROLS_STEP,
      CONTROL_REACH,
    );
  });
  const firstRow = middle - ((columns - 1) * ROW_STEP) / 2;
  const railY = { red: rowTop - RAIL_OVER, blue: lastHoles };
  return {
    width,
    height: big.length ? bigY + BIG_FOOT : lastControls + FOOT,
    builtIn,
    junctions: [
      ...builtIn.flatMap((place) =>
        builtInPorts(place.part).map((port, index) => {
          const at = place.ports[index]!;
          return {
            id: portId(place.part.id, port.id),
            row: false,
            ...at,
            holes: Array.from({ length: PORT_ROOM }, () => at),
          };
        }),
      ),
      ...Array.from({ length: board.rows }, (_, index) => {
        const x = firstRow + (index % columns) * ROW_STEP;
        const bankTop = rowTop + Math.floor(index / columns) * BANK_STEP;
        const holes = Array.from({ length: ROW_ROOM }, (_, hole) => ({
          x,
          y: bankTop + hole * HOLE_STEP,
        }));
        return {
          id: rowId(index + 1),
          row: true,
          x,
          y: bankTop + ((ROW_ROOM - 1) * HOLE_STEP) / 2,
          holes,
        };
      }),
      ...(board.rails ? KIT_RAILS : []).map((rail) => {
        const color = rail.id === "railRed" ? "red" : "blue";
        const y = railY[color];
        return {
          id: rail.id,
          row: false,
          rail: color,
          x: middle,
          y,
          holes: Array.from({ length: columns }, (_, column) => ({
            x: firstRow + column * ROW_STEP,
            y,
          })),
        } as const;
      }),
    ],
  };
}

/** How far under its middle a part's name is written. */
const LABEL_UNDER = 40;
/** A meter is over the breadboard's numbers, so its name goes over it. */
const LABEL_OVER = -27;

/**
 * A built-in part with more than two ends, its middle at (x, y): its ends
 * in the order of `builtInPorts`, and what is written by them.
 */
function manyEnds(part: KitBuiltIn, x: number, y: number): BuiltInPlace {
  const from = (ends: Record<string, Point>) =>
    builtInPorts(part).map((port) => ({
      x: x + ends[port.id]!.x,
      y: y + ends[port.id]!.y,
    }));
  if (part.kind === "toggle")
    return {
      part,
      x,
      y,
      ports: from(TOGGLE_ENDS),
      label: { x, y: y + 60 },
      marks: [
        { x: x + TOGGLE_ENDS.up.x, y: y + TOGGLE_ENDS.up.y - 17, text: "up" },
      ],
    };
  if (part.kind === "relay")
    return {
      part,
      x,
      y,
      ports: from(RELAY_ENDS),
      label: { x, y: y + 60 },
      marks: [
        { x: x - 80, y: y - 41, text: "coil" },
        { x: x + 80, y: y - 41, text: "off" },
        { x: x + 80, y: y + 49, text: "on" },
      ],
    };
  // A number display: its ends in a row under it, each with its worth.
  const ends = builtInPorts(part);
  const ports = ends.map((_, index) => ({
    x: x + (index - (ends.length - 1) / 2) * DISPLAY_END_STEP,
    y: y + DISPLAY_ENDS_Y,
  }));
  const texts = ["+", ...DISPLAY_BITS.map(String), "−"];
  return {
    part,
    x,
    y,
    ports,
    label: { x, y: y + 82 },
    marks: ports.map((port, index) => ({
      x: port.x,
      y: port.y + 26,
      text: texts[index] ?? "",
    })),
  };
}

/** A built-in part with a port at either end, `reach` from its middle. */
function twoEnds(
  part: KitBuiltIn,
  x: number,
  y: number,
  reach: number,
): BuiltInPlace {
  return {
    part,
    x,
    y,
    ports: [
      { x: x - reach, y },
      { x: x + reach, y },
    ],
    label: { x, y: y + (part.kind === "meter" ? LABEL_OVER : LABEL_UNDER) },
  };
}

/** Where each placed part's legs end: each in the hole the student picked. */
export function legEnds(
  layout: KitLayout,
  placed: readonly KitPlaced[],
): Map<number, Point[]> {
  const junctions = new Map(layout.junctions.map((each) => [each.id, each]));
  const ends = new Map<number, Point[]>();
  for (const thing of placed)
    ends.set(
      thing.id,
      thing.at.map((id, leg) => {
        const junction = junctions.get(id);
        return (
          junction?.holes[thing.holes[leg] ?? 0] ?? junction ?? { x: 0, y: 0 }
        );
      }),
    );
  return ends;
}

/**
 * The free hole of a junction nearest a point: where a leg goes when the
 * student presses there. Null when no hole is free. A port's holes are all
 * in one place, so it gives the first.
 */
export function nearestHole(
  place: JunctionPlace,
  free: readonly number[],
  at: Point,
): number | null {
  let nearest: number | null = null;
  let least = Infinity;
  for (const hole of free) {
    const point = place.holes[hole];
    if (!point) continue;
    const far = Math.hypot(point.x - at.x, point.y - at.y);
    if (far < least) {
      least = far;
      nearest = hole;
    }
  }
  return nearest;
}

/** How far a wire sags. */
const WIRE_BOW = 18;
/** How far apart two things between the same two junctions bow. */
const TWIN_BOW = 24;

/**
 * How far each placed part's line bows to one side: a wire always does, and
 * each further thing between the same two junctions bows further.
 */
export function thingBows(placed: readonly KitPlaced[]): Map<number, number> {
  const twins = new Map<string, number>();
  const bows = new Map<number, number>();
  for (const thing of placed) {
    // A part with three legs is not a line, and bows nothing.
    if (thing.at.length !== 2) continue;
    const pair = [...thing.at].sort().join(" ");
    const before = twins.get(pair) ?? 0;
    twins.set(pair, before + 1);
    // 0, 1, -1, 2, -2: to one side, then the other.
    const side = before % 2 === 1 ? (before + 1) / 2 : -before / 2;
    bows.set(
      thing.id,
      (thing.part === "wire" ? WIRE_BOW : 0) + side * TWIN_BOW,
    );
  }
  return bows;
}

export type ThingLine = {
  /** From the first leg's end to the second's, as an SVG path. */
  path: string;
  /** The same line, drawn the other way. */
  back: string;
  /** The middle of the line, where a part's picture goes. */
  middle: Point;
  /** How far the picture is turned to lie along the line, in degrees. */
  turn: number;
};

/** The most a line bows, as a share of how long it is. */
const MOST_BOW = 0.22;

/**
 * The line between two legs' ends, bowed `asked` to one side. A short line
 * bows less, so that it does not fold in two.
 */
export function thingLine(from: Point, to: Point, asked: number): ThingLine {
  const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const bow = Math.sign(asked) * Math.min(Math.abs(asked), long * MOST_BOW);
  // To the side of the line: a level wire sags down.
  const side = { x: -(to.y - from.y) / long, y: (to.x - from.x) / long };
  const bend = {
    x: (from.x + to.x) / 2 + side.x * bow * 2,
    y: (from.y + to.y) / 2 + side.y * bow * 2,
  };
  const at = (point: Point) => `${point.x} ${point.y}`;
  return {
    path: `M${at(from)}Q${at(bend)} ${at(to)}`,
    back: `M${at(to)}Q${at(bend)} ${at(from)}`,
    middle: {
      x: (from.x + to.x) / 2 + side.x * bow,
      y: (from.y + to.y) / 2 + side.y * bow,
    },
    turn: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
  };
}

/** How far above its holes a part with three legs sits. */
const BODY_LIFT = 30;
/** How far apart its legs leave its body, and how far under its middle. */
export const LEG_SPREAD = 7;
export const LEG_ROOT = 5;

export type ThingLegs = {
  /** The middle of its picture. */
  middle: Point;
  /** Its legs are in the order of its picture, left to right, or mirrored. */
  mirrored: boolean;
  /** Each leg, from the body down to its hole, and the same the other way. */
  legs: { path: string; back: string }[];
};

/**
 * A part with three legs: its body above the middle of its holes, and a leg
 * from the body to each. When its first leg is right of its last, the
 * picture is mirrored, so that no two legs cross.
 */
export function thingLegs(ends: readonly Point[]): ThingLegs {
  const middle = {
    x: ends.reduce((sum, end) => sum + end.x, 0) / ends.length,
    y: Math.min(...ends.map((end) => end.y)) - BODY_LIFT,
  };
  const mirrored = ends[0]!.x > ends.at(-1)!.x;
  const at = (point: Point) => `${point.x} ${point.y}`;
  return {
    middle,
    mirrored,
    legs: ends.map((end, leg) => {
      const along = (leg - (ends.length - 1) / 2) * LEG_SPREAD;
      const root = {
        x: middle.x + (mirrored ? -along : along),
        y: middle.y + LEG_ROOT,
      };
      return {
        path: `M${at(root)}L${at(end)}`,
        back: `M${at(end)}L${at(root)}`,
      };
    }),
  };
}

/** How far a chip's body goes past its legs' holes: it covers them. */
const CHIP_OVER = 11;
/** How far a chip's body goes past its end legs. */
const CHIP_PAST = 13;

export type ChipBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Each leg's pin, from its hole to the body's edge. */
  legs: string[];
};

/**
 * A chip: a box over its two rows of legs and the gap between them, with a
 * pin at its edge over each leg's hole.
 */
export function chipBox(ends: readonly Point[]): ChipBox {
  const xs = ends.map((end) => end.x);
  const ys = ends.map((end) => end.y);
  const top = Math.min(...ys) - CHIP_OVER;
  const bottom = Math.max(...ys) + CHIP_OVER;
  const middle = (top + bottom) / 2;
  return {
    x: Math.min(...xs) - CHIP_PAST,
    y: top,
    width: Math.max(...xs) - Math.min(...xs) + CHIP_PAST * 2,
    height: bottom - top,
    legs: ends.map(
      (end) => `M${end.x} ${end.y}V${end.y < middle ? top : bottom}`,
    ),
  };
}
