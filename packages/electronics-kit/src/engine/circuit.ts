// Circuit builder: a battery, bulbs and switches joined in a loop
// drawn on a board. Some places in the loop are gaps, and the student fills
// each one from a small tray of parts. A bulb lights when electricity can get
// all the way round.
//
// CIRCUIT_BOARDS are ready made, picked by name, as the tiny CPU's programs
// are. Each has a goal of its own.
//
// How bright a bulb is comes from the push over what resists it: each
// battery pushes by one, each bulb or fan resists by one, and a wire by
// nothing. The block never says volts or amps.
//
// A coil is wire wound round and round. It resists nothing, so it goes in a loop that has a bulb in it. While
// electricity goes through it, it is a magnet, and one round an iron nail
// picks up paper clips: more of them with more turns, and with more push.
//
// Pure: the parts, the boards we wrote, and what each bulb, fan and coil
// does.

export type CircuitPart = {
  id: string;
  /** Its name in the tray and in the block's words. */
  name: string;
  /**
   * A `load` is what electricity works in: it resists, and lights or turns.
   * A `thing` is something from around the house, to test. A `coil` is a
   * magnet while electricity goes through it.
   */
  kind: "wire" | "battery" | "load" | "switch" | "thing" | "coil";
  /** Whether electricity gets through it. A switch says for itself. */
  lets: boolean;
};

export const CIRCUIT_PARTS = [
  { id: "wire", name: "Wire", kind: "wire", lets: true },
  { id: "battery", name: "Battery", kind: "battery", lets: true },
  { id: "bulb", name: "Bulb", kind: "load", lets: true },
  { id: "fan", name: "Fan", kind: "load", lets: true },
  { id: "switch", name: "Switch", kind: "switch", lets: true },
  { id: "coin", name: "Coin", kind: "thing", lets: true },
  { id: "key", name: "Key", kind: "thing", lets: true },
  { id: "foil", name: "Foil", kind: "thing", lets: true },
  { id: "paper-clip", name: "Paper clip", kind: "thing", lets: true },
  { id: "pencil-lead", name: "Pencil lead", kind: "thing", lets: true },
  { id: "eraser", name: "Eraser", kind: "thing", lets: false },
  { id: "string", name: "String", kind: "thing", lets: false },
  { id: "plastic-spoon", name: "Plastic spoon", kind: "thing", lets: false },
  { id: "wooden-stick", name: "Wooden stick", kind: "thing", lets: false },
  { id: "glass-marble", name: "Glass marble", kind: "thing", lets: false },
  { id: "coil-empty", name: "Empty coil, 30 turns", kind: "coil", lets: true },
  {
    id: "coil-stick",
    name: "Coil on a stick, 30 turns",
    kind: "coil",
    lets: true,
  },
  {
    id: "coil-nail-10",
    name: "Coil on a nail, 10 turns",
    kind: "coil",
    lets: true,
  },
  {
    id: "coil-nail-30",
    name: "Coil on a nail, 30 turns",
    kind: "coil",
    lets: true,
  },
] as const satisfies readonly CircuitPart[];

export type CircuitPartId = (typeof CIRCUIT_PARTS)[number]["id"];
/** The parts that light or turn. */
export type CircuitLoadId = "bulb" | "fan";
export type CircuitCoilId =
  "coil-empty" | "coil-stick" | "coil-nail-10" | "coil-nail-30";

export function circuitPart(id: CircuitPartId): CircuitPart {
  return CIRCUIT_PARTS.find((part) => part.id === id)!;
}

/** How hard a bulb or a fan is working. */
export const CIRCUIT_LEVELS = ["off", "dim", "bright", "extra"] as const;
export type CircuitLevel = (typeof CIRCUIT_LEVELS)[number];

/** A level in words: a bulb shines, a fan spins. */
export const CIRCUIT_LEVEL_WORDS: Record<
  CircuitLoadId,
  Record<CircuitLevel, string>
> = {
  bulb: { off: "Off", dim: "Dim", bright: "Bright", extra: "Extra bright" },
  fan: {
    off: "Still",
    dim: "Spinning slowly",
    bright: "Spinning",
    extra: "Spinning fast",
  },
};

/** How many times a coil's wire goes round, and what it goes round. */
export const CIRCUIT_COILS: Record<
  CircuitCoilId,
  { turns: number; inside: "nothing" | "stick" | "nail" }
> = {
  "coil-empty": { turns: 30, inside: "nothing" },
  "coil-stick": { turns: 30, inside: "stick" },
  "coil-nail-10": { turns: 10, inside: "nail" },
  "coil-nail-30": { turns: 30, inside: "nail" },
};

export function isCoil(part: CircuitPartId | null): part is CircuitCoilId {
  return part !== null && part in CIRCUIT_COILS;
}

/** The paper clips that lie under a coil, for it to pick up. */
export const CIRCUIT_CLIPS = 6;

/**
 * How many paper clips a coil holds with this much electricity in it. Only
 * a coil with iron inside is strong enough to lift one. Ten turns hold one
 * paper clip, and twice the electricity holds twice as many.
 */
export function coilClips(coil: CircuitCoilId, flow: CircuitLevel): number {
  const { turns, inside } = CIRCUIT_COILS[coil];
  if (inside !== "nail" || flow === "off") return 0;
  const tens = turns / 10;
  const held =
    flow === "dim" ? Math.floor(tens / 2) : flow === "bright" ? tens : tens * 2;
  return Math.min(CIRCUIT_CLIPS, held);
}

/** What a coil is doing as a magnet, in words. */
export function magnetWords(magnet: { on: boolean; clips: number }): string {
  if (!magnet.on) return "Off";
  if (magnet.clips === 0) return "On, but too weak to lift a paper clip";
  return `Holds ${magnet.clips} paper ${magnet.clips === 1 ? "clip" : "clips"}`;
}

/** One place in the loop. */
export type CircuitSlot =
  /** A part that is always there. */
  | { part: Exclude<CircuitPartId, "switch"> }
  /** A switch that is always there, with its name. It starts off. */
  | { switch: string }
  /** A gap, and the parts its tray offers. It starts empty. */
  | { gap: readonly CircuitPartId[] };

/** What the student has to reach, and what the block says about it. */
export type CircuitGoal = {
  /** What to do, in a few words, for the bar under the board. */
  label: string;
  /** What to do, in a sentence or two. */
  says: string;
  /** What the block says when it is done. */
  done: string;
} & (
  | {
      /** Every bulb and fan in the loop is on, and nothing is too hot. */
      reach: "light";
    }
  | {
      /** This many bulbs or fans are working this hard, and none is off. */
      reach: "level";
      level: Exclude<CircuitLevel, "off">;
      loads: number;
    }
  | {
      /** One of these is in the loop, and on. */
      reach: "part";
      part: CircuitLoadId;
    }
  | {
      /** A coil in the loop holds this many paper clips, or more. */
      reach: "clips";
      clips: number;
    }
  | {
      /** Every thing or coil in the tray has been tried in the gap. */
      reach: "table";
    }
);

export type CircuitSide = "top" | "right" | "bottom" | "left";

export type CircuitBoard = {
  id: string;
  /** Its name in the title bar. */
  name: string;
  /** What it is, in a line. */
  about: string;
  /**
   * The loop, the way the electrons go round it: out of the battery's minus
   * end, along the top, down the right side, back along the bottom and up
   * the left side to the battery's plus end. Batteries go on the top. So
   * does a coil: its nail hangs down inside the loop, over its paper clips,
   * and the bottom is left clear for them.
   */
  top: readonly CircuitSlot[];
  /** One list is one path down. Two lists are two paths, side by side. */
  right: readonly (readonly CircuitSlot[])[];
  bottom: readonly CircuitSlot[];
  left: readonly CircuitSlot[];
  goal: CircuitGoal;
};

/** A slot, and where on the board it is. */
export type PlacedSlot = {
  slot: CircuitSlot;
  side: CircuitSide;
  /** Which of the right side's paths it is on: 0, or 1 for the second. */
  path: number;
};

/** Every slot of a board in one list: the order the block counts them in. */
export function boardSlots(board: CircuitBoard): PlacedSlot[] {
  const on = (side: CircuitSide, slots: readonly CircuitSlot[], path = 0) =>
    slots.map((slot) => ({ slot, side, path }));
  return [
    ...on("top", board.top),
    ...board.right.flatMap((slots, path) => on("right", slots, path)),
    ...on("bottom", board.bottom),
    ...on("left", board.left),
  ];
}

export type CircuitState = {
  /** What is in each slot's gap. Null is nothing, and a slot with no gap. */
  put: (CircuitPartId | null)[];
  /** Whether each slot's switch is on: closed, so electricity gets by. */
  closed: boolean[];
  /** What has been tried in a gap, for a board with a table. */
  tried: CircuitPartId[];
  /** The goal has been reached, whatever is changed after. */
  reached: boolean;
};

export function circuitStart(board: CircuitBoard): CircuitState {
  const slots = boardSlots(board);
  return {
    put: slots.map(() => null),
    closed: slots.map(() => false),
    tried: [],
    reached: false,
  };
}

/** The part in a slot now: null for an empty gap. */
export function slotPart(
  slot: CircuitSlot,
  state: CircuitState,
  index: number,
): CircuitPartId | null {
  if ("part" in slot) return slot.part;
  if ("switch" in slot) return "switch";
  return state.put[index] ?? null;
}

/** Why no electricity is going round, and the slot that stops it. */
export type CircuitWhy = {
  what: "gap" | "switch" | "thing" | "battery";
  slot: number | null;
};

export type CircuitRun = {
  /** The part in each slot now. */
  parts: (CircuitPartId | null)[];
  /** Electricity is going round. */
  flowing: boolean;
  /** It is going round with nothing to light or turn: too much of it. */
  hot: boolean;
  /** A bulb or fan is left out, because another path is easier. */
  skipped: boolean;
  /** How much electricity goes round the main loop. "off" is none. */
  loop: CircuitLevel;
  /** How much goes through each slot. */
  flows: CircuitLevel[];
  /** Every bulb and fan in the loop, in the order of their slots. */
  loads: {
    slot: number;
    part: CircuitLoadId;
    /** "Bulb", or "Bulb 1" when there is more than one. */
    name: string;
    level: CircuitLevel;
  }[];
  /** Every coil in the loop, in the order of their slots. */
  magnets: {
    slot: number;
    part: CircuitCoilId;
    /** Electricity is going through it, so it is a magnet. */
    on: boolean;
    /** How many paper clips it holds. */
    clips: number;
  }[];
  /** Why nothing is going round. Null when it is. */
  why: CircuitWhy | null;
};

/** How hard a bulb works on `push` over `resists` of electricity. */
function levelOf(push: number, resists: number): CircuitLevel {
  if (push <= 0) return "off";
  return push < resists ? "dim" : push === resists ? "bright" : "extra";
}

/** What stops the electricity, of the slots that do: a gap first. */
function whyOf(
  parts: readonly (CircuitPartId | null)[],
  stops: readonly number[],
): CircuitWhy {
  const gap = stops.find((index) => parts[index] === null);
  if (gap !== undefined) return { what: "gap", slot: gap };
  const open = stops.find((index) => parts[index] === "switch");
  if (open !== undefined) return { what: "switch", slot: open };
  if (stops.length) return { what: "thing", slot: stops[0]! };
  return { what: "battery", slot: null };
}

/** What every bulb, fan and coil does, for the board as it stands. */
export function runBoard(board: CircuitBoard, state: CircuitState): CircuitRun {
  const placed = boardSlots(board);
  const parts = placed.map((each, index) => slotPart(each.slot, state, index));
  const lets = parts.map((part, index) =>
    part === null
      ? false
      : part === "switch"
        ? state.closed[index] === true
        : circuitPart(part).lets,
  );
  const isLoad = (index: number) =>
    parts[index] === "bulb" || parts[index] === "fan";
  const every = placed.map((_, index) => index);
  const split = board.right.length > 1;
  // With one path down the right, the whole board is one loop.
  const loop = every.filter(
    (index) => !split || placed[index]!.side !== "right",
  );
  const paths = split
    ? board.right.map((_, path) =>
        every.filter(
          (index) =>
            placed[index]!.side === "right" && placed[index]!.path === path,
        ),
      )
    : [];

  const push = loop.filter((index) => parts[index] === "battery").length;
  const loopResists = loop.filter(isLoad).length;
  const open = paths.filter((path) => path.every((index) => lets[index]));
  // A path with nothing to light in it takes all the electricity.
  const easy = open.filter((path) => !path.some(isLoad));
  const live = easy.length ? easy : open;

  const stops = loop.filter((index) => !lets[index]);
  const flowing = stops.length === 0 && push > 0 && (!split || live.length > 0);
  // The push over what resists it, for the loop and for each live path,
  // kept as whole numbers: `over` is what every push is shared out over.
  const pathResists = live.map((path) => path.filter(isLoad).length);
  const [first = 0, second = 0] = pathResists;
  const sideBySide = live.length === 2 && easy.length === 0;
  const over = sideBySide
    ? loopResists * (first + second) + first * second
    : loopResists + first;
  const loopPush = sideBySide ? push * (first + second) : push;
  const pathPush = (path: readonly number[]) =>
    !sideBySide ? push : path === live[0] ? push * second : push * first;

  /** How much electricity goes through a slot. */
  const flowAt = (index: number): CircuitLevel => {
    if (!flowing) return "off";
    const path = live.find((each) => each.includes(index));
    if (!path && !loop.includes(index)) return "off";
    // Nothing resists it: far too much.
    if (over === 0) return "extra";
    if (!path) return levelOf(loopPush, over);
    if (sideBySide) return levelOf(pathPush(path), over);
    // Paths with nothing to light in them share it evenly.
    return levelOf(push, over * live.length);
  };
  const flows = every.map(flowAt);
  const count = (part: CircuitLoadId) =>
    parts.filter((each) => each === part).length;
  let bulbs = 0;
  let fans = 0;
  const loads = every.filter(isLoad).map((slot) => {
    const part = parts[slot] as CircuitLoadId;
    const number = part === "bulb" ? (bulbs += 1) : (fans += 1);
    return {
      slot,
      part,
      name:
        count(part) > 1
          ? `${circuitPart(part).name} ${number}`
          : circuitPart(part).name,
      level: flows[slot]!,
    };
  });
  const magnets = every.flatMap((slot) => {
    const part = parts[slot] ?? null;
    if (!isCoil(part)) return [];
    const flow = flows[slot]!;
    return [{ slot, part, on: flow !== "off", clips: coilClips(part, flow) }];
  });

  let why: CircuitWhy | null = null;
  if (!flowing) {
    const blocked = stops.length
      ? stops
      : split && !live.length
        ? paths.flat().filter((index) => !lets[index])
        : [];
    why = whyOf(parts, blocked);
  }
  return {
    parts,
    flowing,
    hot: flowing && over === 0,
    skipped:
      flowing &&
      easy.length > 0 &&
      open.some((path) => !easy.includes(path) && path.some(isLoad)),
    loop: !flowing ? "off" : over === 0 ? "extra" : levelOf(loopPush, over),
    flows,
    loads,
    magnets,
    why,
  };
}

/** A part that goes in a gap to be tested: a thing, or a coil. */
function isTest(part: CircuitPartId): boolean {
  const { kind } = circuitPart(part);
  return kind === "thing" || kind === "coil";
}

/** What a board's gaps offer to test, in the order of the tray. */
export function boardThings(board: CircuitBoard): CircuitPartId[] {
  return boardSlots(board).flatMap(({ slot }) =>
    "gap" in slot ? slot.gap.filter(isTest) : [],
  );
}

/**
 * What a test shows, for the table: a thing lets electricity through, and
 * a coil picks up paper clips, in a loop with one battery and one bulb.
 */
export function testPasses(part: CircuitPartId): boolean {
  return isCoil(part) ? coilClips(part, "bright") > 0 : circuitPart(part).lets;
}

/** Whether the board's goal is reached as it stands now. */
export function circuitSolved(
  board: CircuitBoard,
  state: CircuitState,
): boolean {
  const { goal } = board;
  if (goal.reach === "table") {
    const things = boardThings(board);
    return (
      things.length > 0 && things.every((part) => state.tried.includes(part))
    );
  }
  const run = runBoard(board, state);
  if (run.hot || !run.flowing || !run.loads.length) return false;
  if (run.loads.some((load) => load.level === "off")) return false;
  switch (goal.reach) {
    case "light":
      return true;
    case "level":
      return (
        run.loads.filter((load) => load.level === goal.level).length >=
        goal.loads
      );
    case "part":
      return run.loads.some((load) => load.part === goal.part);
    case "clips":
      return run.magnets.some((magnet) => magnet.clips >= goal.clips);
  }
}

function withReached(board: CircuitBoard, state: CircuitState): CircuitState {
  return state.reached || !circuitSolved(board, state)
    ? state
    : { ...state, reached: true };
}

/**
 * Puts a part from a gap's tray in the gap, or takes out what is there
 * (null). Anything else changes nothing. A switch goes in off.
 */
export function circuitPut(
  board: CircuitBoard,
  state: CircuitState,
  index: number,
  part: CircuitPartId | null,
): CircuitState {
  const slot = boardSlots(board)[index]?.slot;
  if (!slot || !("gap" in slot)) return state;
  if (part !== null && !slot.gap.includes(part)) return state;
  const tried =
    part !== null && isTest(part) && !state.tried.includes(part)
      ? [...state.tried, part]
      : state.tried;
  return withReached(board, {
    ...state,
    put: state.put.map((was, each) => (each === index ? part : was)),
    closed: state.closed.map((was, each) => (each === index ? false : was)),
    tried,
  });
}

/** Flips the switch in a slot. A slot with no switch in it stays as it is. */
export function circuitFlip(
  board: CircuitBoard,
  state: CircuitState,
  index: number,
): CircuitState {
  const slot = boardSlots(board)[index]?.slot;
  if (!slot || slotPart(slot, state, index) !== "switch") return state;
  return withReached(board, {
    ...state,
    closed: state.closed.map((was, each) => (each === index ? !was : was)),
  });
}

/** What the electricity is doing, in a sentence. */
export function circuitSays(run: CircuitRun): string {
  if (run.hot)
    return run.skipped
      ? "Too hot! The electricity takes the easy path and skips the bulb. Never join a real battery's two ends with only a wire."
      : "Too hot! A loop needs something to light or turn. Never join a real battery's two ends with only a wire.";
  if (run.flowing) {
    const thing = run.parts.find(
      (part) => part !== null && circuitPart(part).kind === "thing",
    );
    return thing
      ? `The ${circuitPart(thing).name.toLowerCase()} lets electricity through.`
      : "Electricity is going all the way round.";
  }
  switch (run.why?.what) {
    case "gap":
      return "The loop has a gap.";
    case "switch":
      return "A switch is off.";
    case "thing": {
      const part = run.parts[run.why.slot ?? -1];
      return part
        ? `The ${circuitPart(part).name.toLowerCase()} does not let electricity through.`
        : "Something does not let electricity through.";
    }
    default:
      return "Nothing is pushing. The loop needs a battery.";
  }
}

const TEST_THINGS = CIRCUIT_PARTS.filter((part) => part.kind === "thing").map(
  (part) => part.id,
);

/** The boards we wrote, picked by name with `board:`. */
export const CIRCUIT_BOARDS: readonly CircuitBoard[] = [
  {
    id: "close-the-loop",
    name: "Close the loop",
    about: "A battery, a bulb and a switch, joined in a loop.",
    top: [{ part: "battery" }],
    right: [[{ part: "bulb" }]],
    bottom: [{ switch: "Switch" }],
    left: [],
    goal: {
      reach: "light",
      label: "Light the bulb",
      says: "Turn the switch on to light the bulb.",
      done: "You closed the loop, and the bulb lit!",
    },
  },
  {
    id: "build-the-loop",
    name: "Build the loop",
    about: "A battery and three gaps. The tray has wire, bulbs and switches.",
    top: [{ part: "battery" }],
    right: [[{ gap: ["wire", "bulb", "switch"] }]],
    bottom: [{ gap: ["wire", "bulb", "switch"] }],
    left: [{ gap: ["wire", "bulb", "switch"] }],
    goal: {
      reach: "light",
      label: "Light a bulb",
      says: "Fill all three gaps so that a bulb lights.",
      done: "You built a loop, and it lit a bulb!",
    },
  },
  {
    id: "test-the-gap",
    name: "Test the gap",
    about: "What lets electricity through? The bulb will tell you.",
    top: [{ part: "battery" }],
    right: [[{ part: "bulb" }]],
    bottom: [{ gap: TEST_THINGS }],
    left: [],
    goal: {
      reach: "table",
      label: "Test every thing",
      says: "Put each thing in the gap, one at a time, and watch the bulb.",
      done: "You tested every thing!",
    },
  },
  {
    id: "more-push",
    name: "More push",
    about: "One battery pushes. What do two do?",
    top: [{ part: "battery" }, { gap: ["wire", "battery"] }],
    right: [[{ part: "bulb" }]],
    bottom: [],
    left: [],
    goal: {
      reach: "level",
      level: "extra",
      loads: 1,
      label: "Extra bright",
      says: "Fill the gap so that the bulb is extra bright.",
      done: "Two batteries push harder, so the bulb is extra bright!",
    },
  },
  {
    id: "in-a-row",
    name: "Bulbs in a row",
    about: "Two bulbs, one after the other, have to share the push.",
    top: [{ part: "battery" }],
    right: [[]],
    bottom: [{ gap: ["wire", "bulb"] }, { part: "bulb" }],
    left: [],
    goal: {
      reach: "level",
      level: "dim",
      loads: 2,
      label: "Two bulbs, lit",
      says: "Fill the gap so that two bulbs light. How bright are they?",
      done: "Two bulbs in a row share the push, so both are dim!",
    },
  },
  {
    id: "side-by-side",
    name: "Bulbs side by side",
    about: "Two paths. Each bulb can have a path of its own.",
    top: [{ part: "battery" }],
    right: [[{ part: "bulb" }], [{ gap: ["bulb", "wire"] }]],
    bottom: [],
    left: [],
    goal: {
      reach: "level",
      level: "bright",
      loads: 2,
      label: "Two bright bulbs",
      says: "Fill the gap so that two bulbs are bright.",
      done: "Each bulb has a path of its own, so both are bright!",
    },
  },
  {
    id: "two-switches-row",
    name: "Two switches in a row",
    about: "The electricity has to get past both switches.",
    top: [{ part: "battery" }],
    right: [[{ switch: "Switch 1" }, { switch: "Switch 2" }]],
    bottom: [{ part: "bulb" }],
    left: [],
    goal: {
      reach: "light",
      label: "Light the bulb",
      says: "Light the bulb.",
      done: "Both switches are on, so the bulb lit!",
    },
  },
  {
    id: "two-switches-side",
    name: "Two switches side by side",
    about: "The electricity can get past either switch.",
    top: [{ part: "battery" }],
    right: [[{ switch: "Switch 1" }], [{ switch: "Switch 2" }]],
    bottom: [{ part: "bulb" }],
    left: [],
    goal: {
      reach: "light",
      label: "Light the bulb",
      says: "Light the bulb. Can you find two ways?",
      done: "One switch that is on is enough, so the bulb lit!",
    },
  },
  {
    id: "spin-the-fan",
    name: "Spin the fan",
    about: "Electricity can make things move.",
    top: [{ part: "battery" }],
    right: [[{ gap: ["bulb", "fan"] }]],
    bottom: [{ switch: "Switch" }],
    left: [],
    goal: {
      reach: "part",
      part: "fan",
      label: "Spin the fan",
      says: "Fill the gap and turn the switch on, so that the fan spins.",
      done: "The electricity turns the fan!",
    },
  },
  {
    id: "make-a-magnet",
    name: "Make a magnet",
    about: "A coil of wire round an iron nail, in a loop with a bulb.",
    top: [{ part: "battery" }, { part: "coil-nail-30" }],
    right: [[{ switch: "Switch" }]],
    bottom: [],
    left: [{ part: "bulb" }],
    goal: {
      reach: "clips",
      clips: 1,
      label: "Pick up a paper clip",
      says: "Turn the switch on, and watch the paper clips.",
      done: "The electricity made the nail a magnet! Now turn the switch off.",
    },
  },
  {
    id: "why-the-nail",
    name: "Why the nail?",
    about:
      "Three coils, each with 30 turns of wire. Only what is inside them is different.",
    top: [
      { part: "battery" },
      { gap: ["coil-empty", "coil-stick", "coil-nail-30"] },
    ],
    right: [[]],
    bottom: [],
    left: [{ part: "bulb" }],
    goal: {
      reach: "table",
      label: "Test every coil",
      says: "Put each coil in the gap, one at a time, and watch the paper clips.",
      done: "You tested every coil! Only the one with iron inside is strong enough.",
    },
  },
  {
    id: "stronger-magnet",
    name: "A stronger magnet",
    about: "More turns of wire, or more push from the battery?",
    top: [
      { part: "battery" },
      { gap: ["wire", "battery"] },
      { gap: ["coil-nail-10", "coil-nail-30"] },
    ],
    right: [[{ switch: "Switch" }]],
    bottom: [],
    left: [{ part: "bulb" }],
    goal: {
      reach: "clips",
      clips: CIRCUIT_CLIPS,
      label: `Pick up all ${CIRCUIT_CLIPS} paper clips`,
      says: `Fill both gaps and turn the switch on. Can the nail pick up all ${CIRCUIT_CLIPS} paper clips?`,
      done: "More turns and more push make a stronger magnet!",
    },
  },
];

export function circuitBoard(id: string): CircuitBoard | null {
  const plain = id.trim().toLowerCase();
  return CIRCUIT_BOARDS.find((board) => board.id === plain) ?? null;
}
