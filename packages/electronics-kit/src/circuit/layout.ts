// Where a circuit board's parts go in its drawing: the loop is a rectangle, and
// its slots sit along the four sides in the order the electrons go round. Two
// paths down the right side are two upright wires, side by side. A coil's
// paper clips hang from the tip of its nail, inside the loop, or lie on a
// shelf under it.
//
// Pure: numbers only, in the drawing's own units.

import {
  CIRCUIT_CLIPS,
  type CircuitBoard,
  type CircuitSide,
  type CircuitSlot,
  boardSlots,
  circuitPart,
  isCoil,
} from "../engine";

import type { Point } from "../gates/layout";

export type SlotPlace = Point & {
  side: CircuitSide;
  /** How far the part is turned to lie along its wire, in degrees. */
  turn: 0 | 90;
  /** Where the slot's words go, and which end of them is put there. */
  words: Point & { anchor: "start" | "middle" | "end" };
  /** The corner of its holder, for a gap's letter. */
  corner: Point;
};

export type LoopWire = {
  /** The line, as an SVG path, drawn the way the electrons go. */
  path: string;
  /**
   * A slot on the wire, to ask how much electricity is in it. Null is the
   * main loop.
   */
  slot: number | null;
};

/** A coil's paper clips: where they hang from, and where the rest lie. */
export type ClipRoom = {
  /** The coil's slot. */
  slot: number;
  /** The tip of the coil's nail. */
  tip: Point;
  /** How far down the shelf is. */
  shelf: number;
};

/** A paper clip: where its top end is, and how far it is turned. */
export type ClipPlace = Point & { turn: number };

export type CircuitLayout = {
  width: number;
  height: number;
  /** One for each of the board's slots, in the block's own order. */
  slots: SlotPlace[];
  wires: LoopWire[];
  /** Where the loop splits in two, and joins again. */
  joins: Point[];
  /** Null on a board with no coil. */
  clips: ClipRoom | null;
};

/** Half a part's holder, along its wire and across it. */
export const HOLDER_HALF = { along: 40, across: 24 };

/** How far apart two parts on one wire are. */
const STEP = 96;
/** How far apart the two paths down the right side are. */
const BRANCH = 100;
/** Room round the loop: for a holder, and a bulb's rays past it. */
const EDGE = 36;
/** Room for a line of words over the top parts, or under the bottom ones. */
const WORDS_LINE = 18;
/** Room right of the second path, for its words. */
const BRANCH_WORDS = 96;
const WORDS_GAP = 8;
/** Words beside an upright part stand clear of a bright bulb's rays. */
const RAYS_GAP = 14;
/** How far under a coil's middle the tip of its nail is. */
export const NAIL_TIP = 46;
/** How long a paper clip is, and how wide. */
export const CLIP_SIZE = { long: 22, wide: 8 };
/** How far apart the paper clips lie on their shelf. */
const CLIP_STEP = 26;
/** How far each side of the nail's tip the shelf reaches. */
export const SHELF_HALF = (CIRCUIT_CLIPS / 2) * CLIP_STEP + 4;
/** How far over the bottom wire the shelf is. */
const SHELF_UP = 18;
/** How far each of the first three paper clips swings out from the tip. */
const CLIP_FAN = [[0], [-24, 24], [-42, 0, 42]];

/** Whether a slot is a coil, or a gap that takes one. */
function holdsCoil(slot: CircuitSlot): boolean {
  if ("part" in slot) return isCoil(slot.part);
  return "gap" in slot && slot.gap.some(isCoil);
}

/**
 * Whether a slot ever has words beside it: how bright a bulb is, what a coil
 * holds, a thing's name, or which switch it is when there are several.
 */
function hasWords(board: CircuitBoard, slot: CircuitSlot): boolean {
  const slots = boardSlots(board).map((each) => each.slot);
  if (holdsCoil(slot)) return true;
  if ("part" in slot) return circuitPart(slot.part).kind === "load";
  if ("switch" in slot)
    return slots.filter((each) => "switch" in each).length > 1;
  const gaps = slots.filter((each) => "gap" in each).length;
  return slot.gap.some((part) => {
    const { kind } = circuitPart(part);
    return (
      kind === "load" || kind === "thing" || (kind === "switch" && gaps > 1)
    );
  });
}

/** `count` places spread evenly from `from` to `to`, the ends left clear. */
function spread(count: number, from: number, to: number): number[] {
  return Array.from(
    { length: count },
    (_, index) => from + ((index + 1) * (to - from)) / (count + 1),
  );
}

export function layoutBoard(board: CircuitBoard): CircuitLayout {
  const across = Math.max(board.top.length, board.bottom.length, 1);
  const down = Math.max(
    board.left.length,
    ...board.right.map((path) => path.length),
    1,
  );
  const split = board.right.length > 1;
  const worded = (slots: readonly CircuitSlot[]) =>
    slots.some((slot) => hasWords(board, slot)) ? WORDS_LINE : 0;
  const left = EDGE;
  const top = EDGE + worded(board.top);
  // Where the first path goes down, and the second.
  const right = left + (across + 1) * STEP;
  const far = right + BRANCH;
  const bottom = top + (down + 1) * 80;

  const flat = (x: number, y: number, side: "top" | "bottom"): SlotPlace => ({
    x,
    y,
    side,
    turn: 0,
    words: {
      x,
      y:
        side === "top"
          ? y - HOLDER_HALF.across - WORDS_GAP
          : y + HOLDER_HALF.across + WORDS_GAP + 11,
      anchor: "middle",
    },
    corner: { x: x - HOLDER_HALF.along, y: y - HOLDER_HALF.across },
  });
  const upright = (
    x: number,
    y: number,
    side: "left" | "right",
    wordsRight: boolean,
  ): SlotPlace => ({
    x,
    y,
    side,
    turn: 90,
    words: {
      x: x + (HOLDER_HALF.across + RAYS_GAP) * (wordsRight ? 1 : -1),
      y: y + 5,
      anchor: wordsRight ? "start" : "end",
    },
    corner: { x: x - HOLDER_HALF.across, y: y - HOLDER_HALF.along },
  });

  // The same order as boardSlots: top, down each path, bottom, left.
  const slots: SlotPlace[] = [
    ...spread(board.top.length, left, right).map((x) => flat(x, top, "top")),
    ...board.right.flatMap((path, index) =>
      spread(path.length, top, bottom).map((y) =>
        // The second path's words go outside the loop: there is no room
        // between the two paths.
        upright(index === 0 ? right : far, y, "right", index === 1),
      ),
    ),
    ...spread(board.bottom.length, right, left).map((x) =>
      flat(x, bottom, "bottom"),
    ),
    ...spread(board.left.length, bottom, top).map((y) =>
      upright(left, y, "left", true),
    ),
  ];

  // The main loop starts and ends under its first part, the battery, so the
  // place where the dots of electricity jump is never seen.
  const first = slots[0];
  const startX = first && first.side === "top" ? first.x : left;
  const wires: LoopWire[] = [];
  const joins: Point[] = [];
  if (split) {
    const placed = boardSlots(board);
    const slotOn = (path: number) => {
      const index = placed.findIndex(
        (each) => each.side === "right" && each.path === path,
      );
      return index < 0 ? null : index;
    };
    wires.push(
      {
        path: `M${right} ${bottom}H${left}V${top}H${right}`,
        slot: null,
      },
      { path: `M${right} ${top}V${bottom}`, slot: slotOn(0) },
      {
        path: `M${right} ${top}H${far}V${bottom}H${right}`,
        slot: slotOn(1),
      },
    );
    joins.push({ x: right, y: top }, { x: right, y: bottom });
  } else {
    wires.push({
      path: `M${startX} ${top}H${right}V${bottom}H${left}V${top}H${startX}`,
      slot: null,
    });
  }

  const coil = boardSlots(board).findIndex(({ slot }) => holdsCoil(slot));
  const coilAt = slots[coil];

  return {
    width: split ? far + BRANCH_WORDS : right + EDGE,
    height: bottom + EDGE + worded(board.bottom),
    slots,
    wires,
    joins,
    clips: coilAt
      ? {
          slot: coil,
          tip: { x: coilAt.x, y: coilAt.y + NAIL_TIP },
          shelf: bottom - SHELF_UP,
        }
      : null,
  };
}

/**
 * Where each of a coil's paper clips is. The first `held` hang from the tip
 * of the nail: up to three in a fan, and the rest from their ends. The
 * others lie in a row on the shelf, and the ones in the middle go up first.
 */
export function clipPlaces(
  { tip, shelf }: ClipRoom,
  held: number,
): ClipPlace[] {
  const fan = CLIP_FAN[Math.min(held, CLIP_FAN.length) - 1] ?? [];
  const hung: ClipPlace[] = [];
  for (let index = 0; index < held; index += 1) {
    const from = hung[index - fan.length];
    if (!from) {
      hung.push({ ...tip, turn: fan[index] ?? 0 });
      continue;
    }
    // A little short of the end it hangs from, so the two look linked.
    const reach = CLIP_SIZE.long - 3;
    const lean = (from.turn * Math.PI) / 180;
    hung.push({
      x: from.x - Math.sin(lean) * reach,
      y: from.y + Math.cos(lean) * reach,
      turn: from.turn / 2,
    });
  }
  return Array.from({ length: CIRCUIT_CLIPS }, (_, index) => {
    const hangs = hung[index];
    if (hangs) return hangs;
    // Lying on its side: out from the middle, left and right in turn.
    const out = (Math.floor(index / 2) + 0.5) * (index % 2 ? 1 : -1);
    return {
      x: tip.x + out * CLIP_STEP + CLIP_SIZE.long / 2,
      y: shelf - CLIP_SIZE.wide / 2 - 1,
      turn: 90,
    };
  });
}
