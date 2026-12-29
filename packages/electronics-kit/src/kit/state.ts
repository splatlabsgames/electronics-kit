// What a press, a drawer, Undo and time do to the kit: the board, the part in
// hand, and what the Log drawer says. Pure: nothing here draws or waits.

import {
  CIRCUIT_LEVEL_WORDS,
  type KitGame,
  type KitMove,
  type KitRun,
  type KitState,
  boardJunctions,
  chipSeat,
  fanSpin,
  isFunPart,
  kitBlinks,
  kitFree,
  kitMove,
  kitOffers,
  kitPart,
  kitPitch,
  kitSays,
  kitStart,
  lampWarmth,
  runKit,
} from "../engine";

import type { KitHand } from "./drawers";
import { logWith, type KitLogEntry, type KitLogLine } from "./log";

/** The most moves Undo goes back. */
const MOST_UNDO = 100;

/** While time runs, a line said this few lines ago is not said again. */
const SAID_LATELY = 6;

/** A leg of the part in hand that has its place. */
type HandLeg = { junction: string; hole: number };

export type ToyState = {
  kit: KitState;
  /** The boards before this one, oldest first, for Undo. */
  past: KitState[];
  /** The boards Undo went back from, nearest first, for Redo. */
  future: KitState[];
  /** The knob whose turning is one move for Undo, while it goes on. */
  turning: string | null;
  /**
   * On the kit's own page: the board this browser kept has been looked for,
   * so from now on the board is kept.
   */
  looked: boolean;
  /** The part in hand. Null is none: a press on the board places nothing. */
  hand: KitHand | null;
  /** Where the legs pressed so far for the part in hand go. */
  legs: HandLeg[];
  /** The placed part that is picked, by number. */
  selected: number | null;
  /**
   * The board as the student last left it, which is the one this browser
   * keeps: not every moment of a capacitor filling.
   */
  keep: KitState;
  /** What the page says about the board: the log's first line. */
  about: string;
  /** The Log drawer's lines. */
  log: KitLogEntry[];
  /** What each LED and the kit last said: only what is new is logged. */
  said: Record<string, string>;
};

export type ToyAction =
  | { move: KitMove }
  | { hand: KitHand }
  /** A press on a junction. With no hole, the leg takes its first free one. */
  | { press: string; hole?: number }
  | { select: number | null }
  /** The board this browser kept, on the kit's own page. Null is none. */
  | { load: KitState | null }
  /** Time went by on `from`, and left it as `ticked`. */
  | { ticked: KitState; from: KitState }
  | "escape"
  | "again"
  | "undo"
  | "redo"
  /** Empties the Log drawer. */
  | "clear"
  /** A line for the Log drawer that the board itself did not say. */
  | { say: KitLogLine };

/** What an LED is doing, in a word or two, for the drawing. */
export function ledWord(
  kit: KitState,
  thing: KitRun["things"][number],
): string {
  if (thing.burnt) return "Burnt out";
  if (thing.backwards) return "Wrong way";
  const blinks = kitBlinks(kit, thing.id);
  if (blinks) return blinks === "blinking" ? "Blinking" : "Flickering";
  return thing.level === "off" ? "" : CIRCUIT_LEVEL_WORDS.bulb[thing.level];
}

/**
 * What a fun part is doing, in a word or two, for the drawing. `flying` is
 * a rocket in the air.
 */
export function funWord(
  kit: KitState,
  thing: KitRun["things"][number],
  flying = false,
): string {
  switch (thing.part) {
    case "fan": {
      const spin = fanSpin(thing.amps);
      if (!spin) return "";
      const fast = Math.abs(spin) >= 0.7 ? " fast" : "";
      return `Spinning${fast}${spin < 0 ? " the other way" : ""}`;
    }
    case "lamp": {
      const warmth = lampWarmth(thing.amps);
      if (!warmth) return "";
      return warmth < 0.5 ? "Warm" : "Hot";
    }
    case "sign":
      if (thing.burnt) return "Burnt out";
      if (thing.backwards) return "Wrong way";
      return thing.level === "off" ? "" : CIRCUIT_LEVEL_WORDS.bulb[thing.level];
    case "launcher":
      if (flying) return "Whoosh!";
      return kit.launchers?.[thing.id]?.fizzing ? "Fizzing" : "";
    default:
      return "";
  }
}

/** A meter's reading, in words. One too small to show has no minus sign. */
export function meterWords(volts: number): string {
  return `${(Math.abs(volts) < 0.05 ? 0 : volts).toFixed(1)} volts`;
}

/** Who says the Log drawer's lines about the whole board. */
export const KIT_SAYS = "Kit";

/**
 * What the board has to say, by who says it: each LED, each meter and
 * buzzer, then the kit.
 */
function boardSays(
  game: KitGame,
  kit: KitState,
  run: KitRun,
): Record<string, string> {
  const says: Record<string, string> = {};
  for (const thing of run.things) {
    if (thing.part === "led")
      says[thing.name] =
        `${ledWord(kit, thing) || CIRCUIT_LEVEL_WORDS.bulb.off}.`;
    if (isFunPart(thing.part))
      says[thing.name] =
        `${funWord(kit, thing) || CIRCUIT_LEVEL_WORDS.bulb.off}.`;
  }
  for (const part of game.board.builtIn) {
    if (part.kind === "meter")
      says[part.name] = `${meterWords(run.meters[part.id] ?? 0)}.`;
    if (part.kind === "buzzer")
      says[part.name] = run.sounding.includes(part.id) ? "Buzzing." : "Quiet.";
    if (part.kind === "speaker")
      says[part.name] =
        kitPitch(kit, part.id) === null ? "Quiet." : "Sounding a note.";
    if (part.kind === "relay")
      says[part.name] = kit.closed[part.id] ? "On." : "Off.";
    if (part.kind === "display") {
      const shows = run.shows[part.id] ?? null;
      says[part.name] = shows === null ? "Dark." : `${shows}.`;
    }
  }
  // A board that goes on and off says so once, not what this moment of it
  // looks like.
  const pulsing =
    !run.hot &&
    run.things.some(
      (thing) =>
        thing.part === "led" && !thing.burnt && kitBlinks(kit, thing.id),
    );
  says[KIT_SAYS] = pulsing
    ? "Electricity is going round, on and off."
    : kitSays(run);
  return says;
}

export function toyStart(
  game: KitGame,
  about: string,
  kit: KitState = kitStart(game),
): ToyState {
  const offers = kitOffers(game);
  // A wire is in hand at the start, where the drawers have one.
  const first = offers.includes("wire") ? "wire" : offers[0];
  return {
    kit,
    past: [],
    future: [],
    turning: null,
    looked: false,
    hand: first ? { part: first, pick: null } : null,
    legs: [],
    selected: null,
    keep: kit,
    about,
    // The log starts with what to build. What the board says at the start
    // is not news.
    log: logWith(
      [],
      [
        ...(about ? [{ who: KIT_SAYS, text: about }] : []),
        ...(game.project
          ? [{ who: "Goal", text: game.project.goal.says }]
          : []),
      ],
    ),
    said: boardSays(game, kit, runKit(game, kit)),
  };
}

/**
 * Writes in the log what a change to the board made it say. While time is
 * `passing`, a meter's reading creeps and an LED may go on and off many
 * times, so a meter says nothing and no line is said twice close together.
 */
function withNews(
  game: KitGame,
  was: ToyState,
  next: ToyState,
  passing = false,
): ToyState {
  if (next.kit === was.kit) return next;
  const said = boardSays(game, next.kit, runKit(game, next.kit));
  const meters = new Set(
    game.board.builtIn
      .filter((part) => part.kind === "meter")
      .map((part) => part.name),
  );
  const lately = next.log.slice(-SAID_LATELY);
  const lines: KitLogLine[] = Object.entries(said)
    // A new LED says nothing until it does something.
    .filter(
      ([who, text]) =>
        text !== (was.said[who] ?? `${CIRCUIT_LEVEL_WORDS.bulb.off}.`),
    )
    .filter(
      ([who, text]) =>
        !passing ||
        (!meters.has(who) &&
          !lately.some((line) => line.who === who && line.text === text)),
    )
    .map(([who, text]) => ({ who, text }));
  // A rocket that launched, or a gulp that was too small for it.
  for (const thing of runKit(game, next.kit).things) {
    if (thing.part !== "launcher") continue;
    const before = was.kit.launchers?.[thing.id];
    const after = next.kit.launchers?.[thing.id];
    if (!after) continue;
    if (after.launches > (before?.launches ?? 0))
      lines.push({
        who: thing.name,
        text: "Whoosh! One big gulp of electricity lit the fuse, and the rocket launched.",
      });
    else if (after.fizzles > (before?.fizzles ?? 0))
      lines.push({
        who: thing.name,
        text: "Fizz. That gulp was too small to launch the rocket. A bigger capacitor holds more, and more volts fill it fuller.",
      });
  }
  if (game.project && next.kit.reached && !was.kit.reached)
    lines.push({ who: "Goal", text: game.project.goal.done });
  return { ...next, said, log: logWith(next.log, lines) };
}

/** A step back or forward: nothing is in hand half placed, or picked. */
function toyAt(state: ToyState, kit: KitState): ToyState {
  return {
    ...state,
    // A goal reached stays reached.
    kit: state.kit.reached && !kit.reached ? { ...kit, reached: true } : kit,
    turning: null,
    legs: [],
    selected: null,
  };
}

export function toyChange(
  game: KitGame,
  state: ToyState,
  action: ToyAction,
  /** The board Start again goes back to, when that is not the project's. */
  home?: KitState,
): ToyState {
  if (action === "clear") return { ...state, log: [] };
  if (typeof action === "object" && "say" in action)
    return { ...state, log: logWith(state.log, [action.say]) };
  if (typeof action === "object" && "ticked" in action)
    // The student did something in that moment: their board is the one.
    return action.from === state.kit
      ? withNews(game, state, { ...state, kit: action.ticked }, true)
      : state;
  const moved = toyMoved(game, state, action, home);
  const next = moved.kit === state.kit ? moved : { ...moved, keep: moved.kit };
  // Start again and a kept board start the log again too.
  const fresh =
    action === "again" || (typeof action === "object" && "load" in action);
  return fresh ? next : withNews(game, state, next);
}

/** What an action does to the board and to Undo's boards. */
function toyMoved(
  game: KitGame,
  state: ToyState,
  action: Exclude<
    ToyAction,
    "clear" | { ticked: KitState } | { say: KitLogLine }
  >,
  home?: KitState,
): ToyState {
  if (action === "undo") {
    const kit = state.past.at(-1);
    if (!kit) return state;
    return {
      ...toyAt(state, kit),
      past: state.past.slice(0, -1),
      future: [state.kit, ...state.future],
    };
  }
  if (action === "redo") {
    const [kit, ...future] = state.future;
    if (!kit) return state;
    return { ...toyAt(state, kit), past: [...state.past, state.kit], future };
  }
  if (typeof action === "object" && "load" in action)
    return action.load
      ? { ...toyStart(game, state.about, action.load), looked: true }
      : { ...state, looked: true };
  const next = toyStep(game, state, action, home);
  if (next.kit === state.kit) return next;
  const move =
    typeof action === "object" && "move" in action ? action.move : null;
  // A push button held down and let go is no move to undo.
  if (
    move &&
    "set" in move &&
    game.board.builtIn.some(
      (part) => part.id === move.set && part.kind === "button",
    )
  )
    return next;
  // The light sensor's dial is turned as a knob is.
  const turning =
    move && "turn" in move ? move.turn : move && "light" in move ? "" : null;
  // A knob turned all the way is one move, however many steps it took.
  if (turning !== null && turning === state.turning)
    return { ...next, future: [] };
  return {
    ...next,
    turning,
    past: [...state.past, state.kit].slice(-MOST_UNDO),
    future: [],
  };
}

/** What a press, a pick or a move does, with no thought for Undo. */
function toyStep(
  game: KitGame,
  state: ToyState,
  action: Exclude<
    ToyAction,
    | "undo"
    | "redo"
    | "clear"
    | { load: KitState | null }
    | { ticked: KitState }
    | { say: KitLogLine }
  >,
  home?: KitState,
): ToyState {
  const noted = (text: string) => logWith(state.log, [{ who: KIT_SAYS, text }]);
  if (action === "again")
    return {
      ...toyStart(game, state.about, home),
      past: state.past,
      future: state.future,
      looked: state.looked,
    };
  if (action === "escape") {
    if (state.legs.length) return { ...state, legs: [] };
    if (state.selected !== null) return { ...state, selected: null };
    return { ...state, hand: null };
  }
  if ("move" in action) {
    const kit = kitMove(game, state.kit, action.move);
    const gone =
      "remove" in action.move && action.move.remove === state.selected;
    return { ...state, kit, selected: gone ? null : state.selected };
  }
  if ("hand" in action) {
    const part = kitPart(action.hand.part);
    const [first, ...rest] = part.legs;
    // A part whose legs are not alike says which press is for which. A
    // chip takes one press for all its legs.
    const how =
      rest.length > CHIP_LEGS_FROM - 2
        ? "Press a column of the breadboard. The chip sits across the gap between two blocks, with its legs in the holes by the gap."
        : part.oneWay || rest.length > 1
          ? `Press where its ${first} goes, ${rest.map((leg) => `then its ${leg}`).join(", ")}.`
          : "";
    return {
      ...state,
      hand: action.hand,
      legs: [],
      selected: null,
      log: how
        ? logWith(state.log, [{ who: part.name, text: how }])
        : state.log,
    };
  }
  if ("select" in action)
    return { ...state, selected: action.select, legs: [] };

  const { hand } = state;
  if (!hand)
    return {
      ...state,
      selected: null,
      log: noted("Pick a part from a drawer first."),
    };
  if (state.legs.some((leg) => leg.junction === action.press)) return state;
  const junction = boardJunctions(game.board).find(
    (each) => each.id === action.press,
  );
  if (!junction) return state;
  if (kitPart(hand.part).legs.length >= CHIP_LEGS_FROM) {
    const seat = seatFor(game, state.kit, hand.part, junction.id);
    if (!seat)
      return {
        ...state,
        log: noted("A chip goes on the breadboard. Press a column."),
      };
    if (!seat.free)
      return {
        ...state,
        log: noted(
          "There is no room for the chip there. Its legs need the holes by the gap.",
        ),
      };
    return {
      ...state,
      kit: kitMove(game, state.kit, {
        place: hand.part,
        at: seat.at,
        holes: seat.holes,
      }),
      legs: [],
      selected: null,
    };
  }
  const free = kitFree(game, state.kit)[junction.id] ?? [];
  const hole =
    action.hole !== undefined && free.includes(action.hole)
      ? action.hole
      : free[0];
  if (hole === undefined)
    return { ...state, log: noted(`${junction.name} is full.`) };
  const legs = [...state.legs, { junction: junction.id, hole }];
  if (legs.length < kitPart(hand.part).legs.length)
    return { ...state, legs, selected: null };
  return {
    ...state,
    kit: kitMove(game, state.kit, {
      place: hand.part,
      at: legs.map((leg) => leg.junction),
      holes: legs.map((leg) => leg.hole),
      pick: hand.pick ?? undefined,
    }),
    legs: [],
    selected: null,
  };
}

/** A part with this many legs or more is a chip: one press seats it. */
export const CHIP_LEGS_FROM = 4;

/**
 * Where a chip would sit for a press on this junction, and whether its
 * legs' holes are all free. Null when the junction is no column.
 */
export function seatFor(
  game: KitGame,
  kit: KitState,
  part: KitHand["part"],
  junction: string,
): { at: string[]; holes: number[]; free: boolean } | null {
  const row = /^row(\d+)$/.exec(junction);
  const seat = row
    ? chipSeat(game.board, kitPart(part).legs.length, Number(row[1]))
    : null;
  if (!seat) return null;
  const free = kitFree(game, kit);
  return {
    ...seat,
    free: seat.at.every((id, leg) =>
      (free[id] ?? []).includes(seat.holes[leg]!),
    ),
  };
}
