// Electronics kit: a board a student
// joins up freely. They pick a part from a drawer and press a junction for
// each of its legs. A wire is one more part. The battery, a knob, a switch
// and a push button are built into the board, with junctions of their own.
//
// What the electricity then does is worked out for real (solve.ts), so an
// LED with no resistor burns out, one the wrong way round stays dark, and a
// wire across the battery is too hot.
//
// A capacitor takes time to fill and to empty, so a board with one on it
// keeps time: `kitTick` moves it on a few thousandths of a second at a go.
// A board with none is worked out once for each change.
//
// A project is a board with something to do on it: what is there at the start,
// which parts the drawers offer, and a goal.
//
// Pure: the student's moves, what every part does, and the block's words.

import type { CircuitLevel } from "../circuit";
import {
  DISPLAY_BITS,
  MOST_PLACED,
  boardJunctions,
  kitBoard,
  portId,
  tapPort,
  type KitBoard,
  type KitBuiltIn,
  type KitSize,
} from "./boards";
import {
  AMPS_BURN,
  AMPS_BUZZ,
  AMPS_FAN,
  AMPS_FIZZ,
  AMPS_HOT,
  AMPS_LAMP,
  AMPS_LAUNCH,
  AMPS_ON,
  AMPS_RELAY_OFF,
  AMPS_RELAY_ON,
  AMPS_SPEAK,
  BATTERY_OHMS,
  BUZZER_OHMS,
  CHIP_IN_OHMS,
  CHIP_LEAST_VOLTS,
  CHIP_OHMS,
  CHIP_OUT_OHMS,
  DIODE,
  DISPLAY_END_OHMS,
  DISPLAY_OHMS,
  DISPLAY_ON_VOLTS,
  FAN_OHMS,
  GATES_MINUS,
  GATES_PLUS,
  GATE_LEGS,
  KIT_PARTS,
  KIT_WIRE_COLORS,
  KNOB_LEAST_OHMS,
  LAMP_OHMS,
  LAUNCHER_OHMS,
  LAUNCH_GULP,
  METER_OHMS,
  RELAY_OHMS,
  SIGN,
  SPEAKER_OHMS,
  TIMER_LEGS,
  TIMER_RESET_OHMS,
  TIMER_RESET_VOLTS,
  VOLTS_BACKWARDS,
  VOLTS_CAPACITOR_BACKWARDS,
  WIRE_OHMS,
  ampsLevel,
  capacitorFarads,
  kitPart,
  ledColor,
  lightOhms,
  partPicks,
  resistorOhms,
  transistorNumbers,
  type KitPartId,
} from "./parts";
import { solveKit, transistorAmps, type KitElement } from "./solve";

/** One thing the student does. A project's start is a list of them. */
export type KitMove =
  /**
   * Puts a part on the board, a junction for each leg, in the legs' order.
   * `holes` says which of a junction's holes each leg goes in, counted from
   * 0. A leg with none takes its junction's first free hole.
   */
  | {
      place: KitPartId;
      at: readonly string[];
      pick?: string;
      holes?: readonly (number | null)[];
    }
  /** Takes a placed part off, by its number. */
  | { remove: number }
  /** Turns a part that works one way round the other way. */
  | { flip: number }
  /** Changes a placed part's size or color. */
  | { pick: number; as: string }
  /** Turns a knob: 0 is all the way down, 1 all the way up. */
  | { turn: string; to: number }
  /** Flips a switch, or holds a push button down (`on`) and lets it go. */
  | { set: string; on: boolean }
  /** Swaps a burnt-out LED for a new one. */
  | { mend: number }
  /** How much light is on the board's light sensor: 0 is dark, 1 bright. */
  | { light: number };

/** What the student has to reach, and what the block says about it. */
export type KitGoal = {
  /** What to do, in a few words, for the bar under the board. */
  label: string;
  /** What to do, in a sentence or two. */
  says: string;
  /** What the block says when it is done. */
  done: string;
} & KitReach;

/** What a board has to do for its goal to be reached. */
export type KitReach =
  | {
      /** This many LEDs are lit, or more. */
      reach: "lit";
      leds: number;
    }
  | {
      /** This many LEDs shine this hard, with electricity in `through`. */
      reach: "level";
      level: "dim" | "bright";
      leds: number;
      /** A built-in part that has to be in the path. */
      through?: string;
    }
  | {
      /** An LED is lit while this push button is down, and dark with it up. */
      reach: "press";
      button: string;
      /** A built-in part that has to be in the LED's path. */
      through?: string;
    }
  | {
      /** A buzzer sounds while this push button is down, and not with it up. */
      reach: "buzz";
      button: string;
    }
  | {
      /** This meter reads from `from` to `to` volts. */
      reach: "meter";
      meter: string;
      from: number;
      to: number;
    }
  | {
      /** An LED is lit with the light sensor in the dark, and none in the light. */
      reach: "dark";
      /** The other way round: lit in the light, and none in the dark. */
      inLight?: boolean;
    }
  | {
      /**
       * An LED is still lit with this push button up and nothing leaving
       * the battery: a capacitor is giving back what it took in.
       */
      reach: "after";
      button: string;
    }
  | {
      /** This many LEDs blink by themselves, or more. */
      reach: "blink";
      leds: number;
    }
  | {
      /** This number display shows this number. */
      reach: "shows";
      display: string;
      number: number;
    }
  | {
      /**
       * One LED is lit with this two-way switch up, and another one with
       * it down.
       */
      reach: "either";
      toggle: string;
    }
  | {
      /**
       * Whether an LED is lit with these two switches or push buttons both
       * off, with only the second on, with only the first on, and with both.
       */
      reach: "table";
      buttons: readonly [string, string];
      lit: readonly [boolean, boolean, boolean, boolean];
    }
  | {
      /** This speaker sounds a note. */
      reach: "tone";
      speaker: string;
      /** The note is lower than this many hertz, or higher than this many. */
      below?: number;
      above?: number;
    };

/** Something to build, with a goal. */
export type KitProject = {
  /** Its own name for your code. */
  id: string;
  /** Its name in the title bar. */
  name: string;
  /** What it is, in a line. */
  about: string;
  /** Which board it is on. */
  size: KitSize;
  /** What is on the board before the student does anything. */
  start: readonly KitMove[];
  /** The parts the drawers hold. */
  offers: readonly KitPartId[];
  goal: KitGoal;
  /** The most of a part the board may hold when the goal is reached. */
  most?: Partial<Record<KitPartId, number>>;
  /**
   * Parts of the start that must still be where they started, the same way
   * round, by their numbers: the first part placed is 1.
   */
  keeps?: readonly number[];
};

/** A board, and the project on it. No project is free play. */
export type KitGame = { board: KitBoard; project: KitProject | null };

/** An empty board of this size, for free play. */
export function freeGame(size: KitSize): KitGame {
  return { board: kitBoard(size)!, project: null };
}

/** A project on its own size of board. */
export function projectGame<Project extends KitProject>(
  project: Project,
): { board: KitBoard; project: Project } {
  return { board: kitBoard(project.size)!, project };
}

export type KitPlaced = {
  /** Its own number, never used twice on one board. */
  id: number;
  part: KitPartId;
  /** The junction each leg is on, in the legs' order. */
  at: readonly string[];
  /**
   * Which of its junction's holes each leg is in, counted from 0. A column
   * of breadboard has a hole for each leg it takes, and the student picks
   * the hole. All the holes of a junction are joined.
   */
  holes: readonly number[];
  /** Its size or color. */
  pick: string;
};

export type KitState = {
  placed: readonly KitPlaced[];
  /** The next placed part's number. */
  next: number;
  /** How far each knob is turned up: 0 to 1. */
  knobs: Readonly<Record<string, number>>;
  /** Each switch that is on, and each push button that is down. */
  closed: Readonly<Record<string, boolean>>;
  /** The LEDs that have burnt out, by number. */
  burnt: readonly number[];
  /**
   * How full each capacitor is, by number: the volts from its plus leg to
   * its minus leg.
   */
  charge: Readonly<Record<number, number>>;
  /** How much light is on the light sensor: 0 to 1. */
  light: number;
  /**
   * Which of each chip's out legs are on, by the chip's number: a timer has
   * one, and a gate chip has one for each gate. A chip remembers this from
   * one moment to the next, as a real one does.
   */
  high?: Readonly<Record<number, readonly boolean[]>>;
  /**
   * A relay or a chip never comes to rest: each time it changes, that makes
   * it change back. So the board keeps time, and it chatters.
   */
  restless?: boolean;
  /**
   * On a board that keeps time, how each speaker's electricity has gone
   * up and down lately: the least and the most, whether it is up now, and
   * the last few times on `clock` that it went up or down.
   */
  swings?: Readonly<Record<string, KitSwing>>;
  /**
   * On a board that keeps time, how long it has kept it, in seconds, since
   * the student last did something.
   */
  clock?: number;
  /** The LEDs that were lit a moment ago, on a board that keeps time. */
  glow?: readonly number[];
  /**
   * When each LED last went from lit to dark or back by itself, by number:
   * the last few times on `clock`. An LED that keeps doing it is blinking.
   */
  blinks?: Readonly<Record<number, readonly number[]>>;
  /**
   * The pushes a moment ago, on a board that keeps time, as `KitRun.near`.
   * The sums start from them, so a pair of transistors that could sit
   * either way round stays the way it was. Not worth saving.
   */
  near?: readonly number[];
  /**
   * Each rocket launcher's fuse, by number, on a board that keeps time. Not
   * worth saving.
   */
  launchers?: Readonly<Record<number, KitLauncher>>;
  /** The goal has been reached, whatever is changed after. */
  reached: boolean;
};

export type KitLauncher = {
  /** Coulombs through it in this gulp, while the current was enough. */
  gulp: number;
  /** Its fuse is fizzing: electricity is going through it. */
  fizzing: boolean;
  /** It has launched in this gulp. */
  fired: boolean;
  /** How many times it has launched, and how many gulps were too small. */
  launches: number;
  fizzles: number;
};

export type KitSwing = {
  low: number;
  high: number;
  up: boolean;
  changes: readonly number[];
};

/** The parts the drawers hold. */
export function kitOffers(game: KitGame): readonly KitPartId[] {
  return game.project?.offers ?? game.board.drawers;
}

/** The holes of each junction with no leg in them, lowest first. */
export function kitFree(
  game: KitGame,
  state: KitState,
): Record<string, number[]> {
  const free: Record<string, number[]> = {};
  for (const junction of boardJunctions(game.board))
    free[junction.id] = Array.from(
      { length: junction.room },
      (_, hole) => hole,
    );
  for (const placed of state.placed)
    placed.at.forEach((junction, leg) => {
      free[junction] = (free[junction] ?? []).filter(
        (hole) => hole !== placed.holes[leg],
      );
    });
  return free;
}

/** How many more legs each junction takes. */
export function kitRoom(
  game: KitGame,
  state: KitState,
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(kitFree(game, state)).map(([junction, holes]) => [
      junction,
      holes.length,
    ]),
  );
}

function builtInOf(
  board: KitBoard,
  id: string,
  kinds: readonly KitBuiltIn["kind"][],
): KitBuiltIn | null {
  const found = board.builtIn.find((part) => part.id === id);
  return found && kinds.includes(found.kind) ? found : null;
}

/** A new part's size or color: a wire takes the next color in the list. */
function firstPick(game: KitGame, state: KitState, part: KitPartId): string {
  if (part !== "wire") return partPicks(part, game.board.numbers)[0]!.id;
  const wires = state.placed.filter((each) => each.part === "wire").length;
  return KIT_WIRE_COLORS[wires % KIT_WIRE_COLORS.length]!.id;
}

/** A move, with no look at what burns or whether the goal is reached. */
function change(
  game: KitGame,
  state: KitState,
  move: KitMove,
  /** A project's own start may place what its drawers do not offer. */
  free: boolean,
): KitState {
  if ("place" in move) {
    const part = kitPart(move.place);
    if (!free && !kitOffers(game).includes(move.place)) return state;
    if (state.placed.length >= MOST_PLACED) return state;
    if (move.at.length !== part.legs.length) return state;
    if (new Set(move.at).size !== move.at.length) return state;
    const empty = kitFree(game, state);
    // Each leg's hole: the one asked for, which must be free, or the first.
    const holes = move.at.map((junction, leg) => {
      const asked = move.holes?.[leg] ?? null;
      const open = empty[junction] ?? [];
      return asked === null ? open[0] : open.find((hole) => hole === asked);
    });
    if (holes.some((hole) => hole === undefined)) return state;
    const pick = partPicks(move.place, game.board.numbers).some(
      (each) => each.id === move.pick,
    )
      ? move.pick!
      : firstPick(game, state, move.place);
    return {
      ...state,
      placed: [
        ...state.placed,
        {
          id: state.next,
          part: move.place,
          at: [...move.at],
          holes: holes as number[],
          pick,
        },
      ],
      next: state.next + 1,
    };
  }
  if ("remove" in move)
    return {
      ...state,
      placed: state.placed.filter((each) => each.id !== move.remove),
      burnt: state.burnt.filter((id) => id !== move.remove),
      charge: Object.fromEntries(
        Object.entries(state.charge).filter(
          ([id]) => Number(id) !== move.remove,
        ),
      ),
    };
  if ("flip" in move)
    return {
      ...state,
      placed: state.placed.map((each) =>
        each.id === move.flip && kitPart(each.part).oneWay
          ? {
              ...each,
              at: [...each.at].reverse(),
              holes: [...each.holes].reverse(),
            }
          : each,
      ),
    };
  if ("pick" in move)
    return {
      ...state,
      placed: state.placed.map((each) =>
        each.id === move.pick &&
        partPicks(each.part, game.board.numbers).some(
          (pick) => pick.id === move.as,
        )
          ? { ...each, pick: move.as }
          : each,
      ),
    };
  if ("turn" in move) {
    if (!builtInOf(game.board, move.turn, ["knob"])) return state;
    const to = Math.min(1, Math.max(0, move.to));
    return Number.isFinite(to)
      ? { ...state, knobs: { ...state.knobs, [move.turn]: to } }
      : state;
  }
  if ("set" in move) {
    if (!builtInOf(game.board, move.set, ["switch", "button", "toggle"]))
      return state;
    return { ...state, closed: { ...state.closed, [move.set]: move.on } };
  }
  if ("light" in move) {
    if (!game.board.builtIn.some((part) => part.kind === "light")) return state;
    const light = Math.min(1, Math.max(0, move.light));
    return Number.isFinite(light) ? { ...state, light } : state;
  }
  return { ...state, burnt: state.burnt.filter((id) => id !== move.mend) };
}

/** Why no LED is lit. */
export type KitWhy =
  /** Nothing is on the board. */
  | "empty"
  /** There is no way round from the battery's plus end to its minus end. */
  | "path"
  /** A burnt-out LED is the only way round. */
  | "burnt"
  /** A capacitor is the only way round, and it has filled up. */
  | "capacitor"
  | "switch"
  | "button"
  /** An LED or a diode is the wrong way round. */
  | "backwards"
  /** Too much holds the electricity back. */
  | "weak";

export type KitRun = {
  /** The push at each junction, in volts over the battery's minus end. */
  volts: Record<string, number>;
  /** Every placed part, in the order it was placed. */
  things: {
    id: number;
    part: KitPartId;
    /** "LED", or "LED 1" when there is more than one. */
    name: string;
    /**
     * The current in it, from its first leg to its second. For a transistor,
     * into its collector.
     */
    amps: number;
    /** The current going into it at each leg, in the legs' order. */
    legs: number[];
    /** The push from its first leg to its last, in volts. */
    volts: number;
    /** How hard an LED shines, and how fast a wire's dots go. */
    level: CircuitLevel;
    burnt: boolean;
    /** An LED, a diode or a capacitor with the push the wrong way across it. */
    backwards: boolean;
  }[];
  /**
   * The current in each built-in part, from its left end to its right. A
   * battery's is out of its plus end.
   */
  builtIn: Record<string, number>;
  /**
   * The current up through each part of a battery, from its minus end to
   * the next end up, and so on to its plus end. A battery with no taps has
   * one part.
   */
  cells: Record<string, number[]>;
  /** What each meter reads, in volts: its red end over its black end. */
  meters: Record<string, number>;
  /** The buzzers that are sounding. */
  sounding: string[];
  /** The current in each relay's coil. `builtIn` has what its switch lets through. */
  coils: Record<string, number>;
  /** The number each number display shows. Null is dark: it has no power. */
  shows: Record<string, number | null>;
  /** How full each capacitor is after this moment, as `KitState.charge`. */
  charge: Record<number, number>;
  /** How many LEDs are lit. */
  lit: number;
  /** Electricity is leaving the battery. */
  flowing: boolean;
  /** Far too much is leaving it: a short. */
  hot: boolean;
  /** Why no LED is lit. Null when one is, and when the board is too hot. */
  why: KitWhy | null;
  /**
   * The sums came to an answer. When they did not, which is rare, the
   * numbers here are a guess and nothing should burn out on them.
   */
  settled: boolean;
  /** The pushes as the sums had them, for the next moment to start from. */
  near: readonly number[];
};

/** A battery's ends, from its minus end up to its plus end. */
function batteryEnds(part: KitBuiltIn & { kind: "battery" }): string[] {
  return ["minus", ...(part.taps ?? []).map(tapPort), "plus"].map((port) =>
    portId(part.id, port),
  );
}

/**
 * Whether there is a way round from one end of a battery to another, by the
 * parts on the board. `allOn` takes these built-in kinds as on.
 */
function wayRound(
  game: KitGame,
  state: KitState,
  allOn: readonly KitBuiltIn["kind"][],
  withBurnt: boolean,
  withCapacitors = true,
): boolean {
  const group = new Map<string, string>();
  const top = (junction: string): string => {
    const above = group.get(junction);
    if (above === undefined || above === junction) return junction;
    const found = top(above);
    group.set(junction, found);
    return found;
  };
  const join = (a: string, b: string) => group.set(top(a), top(b));
  for (const placed of state.placed) {
    if (!withBurnt && state.burnt.includes(placed.id)) continue;
    if (!withCapacitors && placed.part === "capacitor") continue;
    for (const leg of placed.at.slice(1)) join(placed.at[0]!, leg);
  }
  for (const part of game.board.builtIn) {
    // A meter lets next to nothing through: it is never the way round.
    if (part.kind === "battery" || part.kind === "meter") continue;
    if (
      (part.kind === "switch" || part.kind === "button") &&
      !allOn.includes(part.kind) &&
      !state.closed[part.id]
    )
      continue;
    const port = (id: string) => portId(part.id, id);
    if (part.kind === "toggle" || part.kind === "relay") {
      join(port("mid"), port(switchEnd(part, state)));
      if (part.kind === "relay") join(port("coil1"), port("coil2"));
    } else if (part.kind === "display") join(port("plus"), port("minus"));
    else join(port("a"), port("b"));
  }
  return game.board.builtIn.some((part) => {
    if (part.kind !== "battery") return false;
    const ends = batteryEnds(part).map(top);
    return new Set(ends).size < ends.length;
  });
}

/** The end a two-way switch's or a relay's middle end is joined to now. */
function switchEnd(part: KitBuiltIn, state: KitState): string {
  if (part.kind === "relay") return state.closed[part.id] ? "on" : "off";
  return state.closed[part.id] ? "up" : "down";
}

function whyDark(game: KitGame, state: KitState, backwards: boolean): KitWhy {
  if (!state.placed.length) return "empty";
  if (!wayRound(game, state, ["switch", "button"], true)) return "path";
  if (!wayRound(game, state, ["switch", "button"], false)) return "burnt";
  if (!wayRound(game, state, ["switch", "button"], false, false))
    return "capacitor";
  if (!wayRound(game, state, [], false, false))
    // With both off, the switch is named first.
    return wayRound(game, state, ["button"], false, false)
      ? "button"
      : "switch";
  return backwards ? "backwards" : "weak";
}

/**
 * How long a moment is, in seconds, when the board is only looked at: so
 * short that no capacitor fills or empties in it.
 */
const KIT_MOMENT = 0.000_01;

/**
 * What a built-in part with two ends holds back, in ohms. Null lets nothing
 * through, and is also for a part with more ends.
 */
function builtInOhms(part: KitBuiltIn, state: KitState): number | null {
  switch (part.kind) {
    case "knob":
      return KNOB_LEAST_OHMS + (1 - (state.knobs[part.id] ?? 1)) * part.ohms;
    case "switch":
    case "button":
      return state.closed[part.id] ? WIRE_OHMS : null;
    case "buzzer":
      return BUZZER_OHMS;
    case "meter":
      return METER_OHMS;
    case "light":
      return lightOhms(state.light);
    case "speaker":
      return SPEAKER_OHMS;
    case "battery":
    case "toggle":
    case "relay":
    case "display":
      return null;
  }
}

/**
 * What every part does, for the board as it stands. `seconds` is how long
 * the moment lasts: the capacitors fill and empty for that long, and
 * `charge` is how full each one is after it.
 */
export function runKit(
  game: KitGame,
  state: KitState,
  seconds = KIT_MOMENT,
): KitRun {
  const junctions = boardJunctions(game.board);
  // Only the junctions with something on them go into the sums.
  const used = new Map<string, number>();
  const where = (id: string) => {
    const found = used.get(id);
    if (found !== undefined) return found;
    used.set(id, used.size);
    return used.size - 1;
  };
  const elements: KitElement[] = [];
  /** The element that stands for each part, by the part's key. */
  const elementOf = new Map<string, number>();
  const add = (key: string, element: KitElement) => {
    elementOf.set(key, elements.length);
    elements.push(element);
  };
  /** Each battery's elements: one from each end to the next one up. */
  const cells = new Map<string, string[]>();
  /**
   * The junctions with a leg on them. A built-in part with a loose end does
   * nothing, so it is left out of the sums, which keeps a big board quick.
   */
  const legged = new Set(state.placed.flatMap((each) => each.at));

  // Every push is measured from the first battery's minus end.
  let ground = -1;
  for (const part of game.board.builtIn) {
    if (part.kind === "battery") {
      const ends = batteryEnds(part).map(where);
      const levels = [0, ...(part.taps ?? []), part.volts];
      if (ground < 0) ground = ends[0]!;
      const keys = levels.slice(1).map((level, index) => {
        const key = `${part.id}/${index}`;
        add(key, {
          kind: "source",
          plus: ends[index + 1]!,
          minus: ends[index]!,
          volts: level - levels[index]!,
          ohms: BATTERY_OHMS,
        });
        return key;
      });
      cells.set(part.id, keys);
      continue;
    }
    /** A path inside the part, when both its ends have a leg on them. */
    const path = (key: string, from: string, to: string, ohms: number) => {
      const [a, b] = [portId(part.id, from), portId(part.id, to)];
      if (legged.has(a) && legged.has(b))
        add(key, { kind: "resistor", a: where(a), b: where(b), ohms });
    };
    if (part.kind === "toggle" || part.kind === "relay") {
      path(part.id, "mid", switchEnd(part, state), WIRE_OHMS);
      if (part.kind === "relay")
        path(`${part.id}/coil`, "coil1", "coil2", RELAY_OHMS);
      continue;
    }
    if (part.kind === "display") {
      path(part.id, "plus", "minus", DISPLAY_OHMS);
      for (const bit of DISPLAY_BITS)
        path(`${part.id}/${bit}`, `d${bit}`, "minus", DISPLAY_END_OHMS);
      continue;
    }
    const ohms = builtInOhms(part, state);
    if (ohms !== null) path(part.id, "a", "b", ohms);
  }
  for (const placed of state.placed) {
    const [a = 0, b = 0, c = 0] = placed.at.map(where);
    const key = `#${placed.id}`;
    switch (placed.part) {
      case "wire":
        add(key, { kind: "resistor", a, b, ohms: WIRE_OHMS });
        break;
      case "resistor":
        add(key, { kind: "resistor", a, b, ohms: resistorOhms(placed.pick) });
        break;
      case "led": {
        if (state.burnt.includes(placed.id)) break;
        const { saturation, slope } = ledColor(placed.pick);
        add(key, { kind: "diode", a, b, saturation, slope });
        break;
      }
      case "diode":
        add(key, { kind: "diode", a, b, ...DIODE });
        break;
      case "sign":
        if (state.burnt.includes(placed.id)) break;
        add(key, { kind: "diode", a, b, ...SIGN });
        break;
      case "fan":
        add(key, { kind: "resistor", a, b, ohms: FAN_OHMS });
        break;
      case "lamp":
        add(key, { kind: "resistor", a, b, ohms: LAMP_OHMS });
        break;
      case "launcher":
        add(key, { kind: "resistor", a, b, ohms: LAUNCHER_OHMS });
        break;
      case "capacitor":
        // For a moment, a capacitor is a battery of the volts it has in it,
        // and the shorter the moment the less it gives way.
        add(key, {
          kind: "source",
          plus: a,
          minus: b,
          volts: state.charge[placed.id] ?? 0,
          ohms: seconds / capacitorFarads(placed.pick),
        });
        break;
      case "transistor":
        add(key, {
          kind: "transistor",
          collector: a,
          base: b,
          emitter: c,
          ...transistorNumbers(placed.id),
        });
        break;
      case "timer": {
        const leg = placed.at.map(where);
        const plus = leg[TIMER_LEGS.plus]!;
        const minus = leg[TIMER_LEGS.minus]!;
        const out = leg[TIMER_LEGS.out]!;
        add(`${key}/runs`, {
          kind: "resistor",
          a: plus,
          b: minus,
          ohms: CHIP_OHMS,
        });
        // With nothing joined to it, the reset leg is held on.
        add(`${key}/reset`, {
          kind: "resistor",
          a: plus,
          b: leg[TIMER_LEGS.reset]!,
          ohms: TIMER_RESET_OHMS,
        });
        // The threshold and trigger legs are in the sums, and take nothing.
        where(placed.at[TIMER_LEGS.threshold]!);
        where(placed.at[TIMER_LEGS.trigger]!);
        if (state.high?.[placed.id]?.[0])
          add(key, { kind: "resistor", a: plus, b: out, ohms: CHIP_OUT_OHMS });
        else {
          // Off: the out leg and the discharge leg are both joined to minus.
          add(key, { kind: "resistor", a: out, b: minus, ohms: CHIP_OUT_OHMS });
          add(`${key}/empties`, {
            kind: "resistor",
            a: leg[TIMER_LEGS.discharge]!,
            b: minus,
            ohms: CHIP_OUT_OHMS,
          });
        }
        break;
      }
      case "gates": {
        const leg = placed.at.map(where);
        const plus = leg[GATES_PLUS]!;
        const minus = leg[GATES_MINUS]!;
        add(`${key}/runs`, {
          kind: "resistor",
          a: plus,
          b: minus,
          ohms: CHIP_OHMS,
        });
        GATE_LEGS.forEach((gate, index) => {
          // An in leg with nothing joined to it is held off.
          for (const side of [gate.a, gate.b])
            add(`${key}/in${side}`, {
              kind: "resistor",
              a: leg[side]!,
              b: minus,
              ohms: CHIP_IN_OHMS,
            });
          // Until the chip has been looked at, a gate's out leg is off.
          add(
            `${key}/out${index}`,
            state.high?.[placed.id]?.[index]
              ? {
                  kind: "resistor",
                  a: plus,
                  b: leg[gate.out]!,
                  ohms: CHIP_OUT_OHMS,
                }
              : {
                  kind: "resistor",
                  a: leg[gate.out]!,
                  b: minus,
                  ohms: CHIP_OUT_OHMS,
                },
          );
        });
        break;
      }
    }
  }

  const solved = solveKit(used.size, Math.max(0, ground), elements, state.near);
  const ampsOf = (key: string) => {
    const element = elementOf.get(key);
    return element === undefined ? 0 : solved.amps[element]!;
  };
  const volts: Record<string, number> = {};
  for (const junction of junctions) {
    const index = used.get(junction.id);
    volts[junction.id] = index === undefined ? 0 : solved.volts[index]!;
  }

  const count = (part: KitPartId) =>
    state.placed.filter((each) => each.part === part).length;
  const seen = new Map<KitPartId, number>();
  const charge: Record<number, number> = {};
  const things = state.placed.map((placed) => {
    const number = (seen.get(placed.part) ?? 0) + 1;
    seen.set(placed.part, number);
    const { name, oneWay } = kitPart(placed.part);
    const key = `#${placed.id}`;
    const first = volts[placed.at[0]!]!;
    const second = volts[placed.at[1]!]!;
    const across = first - volts[placed.at.at(-1)!]!;
    // A capacitor's element is a battery, whose current is out of its plus.
    const amps = placed.part === "capacitor" ? -ampsOf(key) : ampsOf(key);
    // A chip's legs have no dots: what matters is which out legs are on.
    let legs = placed.at.length > 3 ? placed.at.map(() => 0) : [amps, -amps];
    const element = elements[elementOf.get(key) ?? -1];
    if (element?.kind === "transistor") {
      const into = transistorAmps(
        element,
        second - volts[placed.at[2]!]!,
        second - first,
      );
      legs = [into.collector, into.base, -into.collector - into.base];
    }
    if (placed.part === "capacitor") charge[placed.id] = across;
    const burnt = state.burnt.includes(placed.id);
    return {
      id: placed.id,
      part: placed.part,
      name: count(placed.part) > 1 ? `${name} ${number}` : name,
      amps,
      legs,
      volts: across,
      level: burnt ? ("off" as const) : ampsLevel(amps),
      burnt,
      backwards:
        oneWay &&
        // A fan the other way round spins the other way: that is no mistake.
        placed.part !== "fan" &&
        !burnt &&
        second - first >
          (placed.part === "capacitor"
            ? VOLTS_CAPACITOR_BACKWARDS
            : VOLTS_BACKWARDS),
    };
  });
  const builtIn: Record<string, number> = {};
  const cellAmps: Record<string, number[]> = {};
  const meters: Record<string, number> = {};
  const sounding: string[] = [];
  const coils: Record<string, number> = {};
  const shows: Record<string, number | null> = {};
  for (const part of game.board.builtIn) {
    if (part.kind === "relay") coils[part.id] = ampsOf(`${part.id}/coil`);
    if (part.kind === "display") {
      // An end with nothing on it has no electricity on it.
      const over = (port: string) =>
        legged.has(portId(part.id, port)) &&
        legged.has(portId(part.id, "minus"))
          ? volts[portId(part.id, port)]! - volts[portId(part.id, "minus")]!
          : 0;
      shows[part.id] =
        over("plus") < DISPLAY_ON_VOLTS
          ? null
          : DISPLAY_BITS.reduce(
              (sum, bit) =>
                sum + (over(`d${bit}`) >= DISPLAY_ON_VOLTS ? bit : 0),
              0,
            );
    }
    const keys = cells.get(part.id);
    if (keys) cellAmps[part.id] = keys.map(ampsOf);
    // A battery with taps: the most that leaves any part of it.
    builtIn[part.id] = keys ? Math.max(...keys.map(ampsOf)) : ampsOf(part.id);
    // A meter with a loose end reads nothing.
    if (part.kind === "meter")
      meters[part.id] =
        legged.has(portId(part.id, "a")) && legged.has(portId(part.id, "b"))
          ? volts[portId(part.id, "a")]! - volts[portId(part.id, "b")]!
          : 0;
    if (part.kind === "buzzer" && Math.abs(builtIn[part.id]!) >= AMPS_BUZZ)
      sounding.push(part.id);
  }

  const batteries = game.board.builtIn.filter(
    (part) => part.kind === "battery",
  );
  const out = Math.max(0, ...batteries.map((part) => builtIn[part.id] ?? 0));
  const lit = things.filter(
    (thing) => thing.part === "led" && thing.level !== "off",
  ).length;
  const hot = out > AMPS_HOT;
  const flowing = out >= AMPS_ON;
  const leds = things.some((thing) => thing.part === "led");
  return {
    volts,
    things,
    builtIn,
    cells: cellAmps,
    meters,
    sounding,
    coils,
    shows,
    charge,
    lit,
    flowing,
    hot,
    settled: solved.settled,
    near: solved.volts,
    why:
      hot || lit > 0 || (flowing && !leds)
        ? null
        : whyDark(
            game,
            state,
            things.some(
              (thing) =>
                (thing.part === "led" ||
                  thing.part === "diode" ||
                  thing.part === "sign") &&
                thing.backwards,
            ),
          ),
  };
}

/**
 * Whether the board is built as the project's rules say: no more of a part
 * than it may hold, and the parts it must keep still where they started.
 */
function builtToRule(game: KitGame, state: KitState): boolean {
  const { most, keeps } = game.project ?? {};
  for (const [part, count] of Object.entries(most ?? {}))
    if (state.placed.filter((each) => each.part === part).length > count)
      return false;
  if (!keeps?.length) return true;
  const start = kitStart(game).placed;
  return keeps.every((id) => {
    const was = start.find((each) => each.id === id);
    const now = state.placed.find((each) => each.id === id);
    return (
      was !== undefined &&
      now?.part === was.part &&
      now.at.every((junction, leg) => junction === was.at[leg])
    );
  });
}

/** Whether the project's goal is reached as the board stands now. */
export function kitSolved(game: KitGame, state: KitState): boolean {
  const goal = game.project?.goal;
  if (!goal || state.burnt.length) return false;
  const run = runKit(game, state);
  /** The board as it would be with these push buttons or switches set so. */
  const with_ = (closed: Record<string, boolean>) =>
    runKit(
      game,
      atRest(game, { ...state, closed: { ...state.closed, ...closed } }),
    );
  if (run.hot) return false;
  if (run.things.some((thing) => thing.part === "capacitor" && thing.backwards))
    return false;
  if (!builtToRule(game, state)) return false;
  const leds = run.things.filter((thing) => thing.part === "led");
  switch (goal.reach) {
    case "lit":
      return run.lit >= goal.leds;
    case "level":
      return (
        leds.filter((led) => led.level === goal.level).length >= goal.leds &&
        (!goal.through || Math.abs(run.builtIn[goal.through] ?? 0) >= AMPS_ON)
      );
    case "press":
      return (
        state.closed[goal.button] === true &&
        run.lit > 0 &&
        (!goal.through ||
          Math.abs(run.builtIn[goal.through] ?? 0) >= AMPS_ON) &&
        with_({ [goal.button]: false }).lit === 0
      );
    case "buzz":
      return (
        state.closed[goal.button] === true &&
        run.sounding.length > 0 &&
        with_({ [goal.button]: false }).sounding.length === 0
      );
    case "meter": {
      const reads = run.meters[goal.meter] ?? 0;
      return reads >= goal.from && reads <= goal.to;
    }
    case "dark": {
      const dark = runKit(game, { ...state, light: 0 });
      const bright = runKit(game, { ...state, light: 1 });
      const [on, off] = goal.inLight ? [bright, dark] : [dark, bright];
      return on.lit > 0 && !on.hot && off.lit === 0;
    }
    case "after":
      return (
        !state.closed[goal.button] &&
        (state.clock ?? 0) >= AFTER_SECONDS &&
        run.lit > 0 &&
        !run.flowing
      );
    case "blink":
      // One that flickers, too fast to see, is not seen to blink.
      return (
        leds.filter((led) => kitBlinks(state, led.id) === "blinking").length >=
        goal.leds
      );
    case "shows":
      return run.shows[goal.display] === goal.number;
    case "either": {
      const litWith = (up: boolean) => {
        const tried = with_({ [goal.toggle]: up });
        if (tried.hot) return [];
        return tried.things
          .filter((thing) => thing.part === "led" && thing.level !== "off")
          .map((thing) => thing.id);
      };
      const [up, down] = [litWith(true), litWith(false)];
      return up.length === 1 && down.length === 1 && up[0] !== down[0];
    }
    case "table": {
      const [first, second] = goal.buttons;
      return goal.lit.every((lit, index) => {
        const tried = with_({
          [first]: index >= 2,
          [second]: index % 2 === 1,
        });
        return !tried.hot && tried.lit > 0 === lit;
      });
    }
    case "tone": {
      const hertz = kitPitch(state, goal.speaker);
      return (
        hertz !== null &&
        hertz >= LOWEST_NOTE &&
        hertz < (goal.below ?? Infinity) &&
        hertz > (goal.above ?? 0)
      );
    }
  }
}

/** Hertz. Slower than this, a speaker ticks, and sounds no note. */
const LOWEST_NOTE = 20;
/** How many of a speaker's ups and downs are remembered. */
const SWINGS_KEPT = 5;

/**
 * How fast a speaker's electricity is going up and down by itself, on a
 * board that keeps time: its note, in hertz. Null when it is not.
 */
export function kitPitch(state: KitState, speaker: string): number | null {
  const changes = state.swings?.[speaker]?.changes ?? [];
  if (changes.length < 3) return null;
  // Two changes are one whole swing: up, and down again.
  const swing = ((changes.at(-1)! - changes[0]!) / (changes.length - 1)) * 2;
  if (swing <= 0) return null;
  // It has stopped when it is late for its next change.
  if ((state.clock ?? 0) - changes.at(-1)! > swing) return null;
  return 1 / swing;
}

/**
 * Which way each relay and each chip's out legs should be, by what the
 * electricity is doing now. The same state when they are already so.
 */
function latched(game: KitGame, state: KitState, run: KitRun): KitState {
  let closed = state.closed;
  for (const part of game.board.builtIn) {
    if (part.kind !== "relay") continue;
    const amps = Math.abs(run.coils[part.id] ?? 0);
    const was = Boolean(closed[part.id]);
    // It lets go at less than it takes to pull in, as a real one does.
    const now = amps > (was ? AMPS_RELAY_OFF : AMPS_RELAY_ON);
    if (now !== was) closed = { ...closed, [part.id]: now };
  }
  const before = state.high ?? {};
  let high = before;
  for (const placed of state.placed) {
    if (placed.part !== "timer" && placed.part !== "gates") continue;
    const at = (leg: number) => run.volts[placed.at[leg]!] ?? 0;
    const was = high[placed.id] ?? [];
    let now: boolean[];
    if (placed.part === "timer") {
      const minus = at(TIMER_LEGS.minus);
      const runs = at(TIMER_LEGS.plus) - minus;
      const over = (leg: number) => at(leg) - minus;
      now = [
        runs < CHIP_LEAST_VOLTS || over(TIMER_LEGS.reset) < TIMER_RESET_VOLTS
          ? false
          : // A low trigger turns it on, and a high threshold turns it off.
            over(TIMER_LEGS.trigger) < runs / 3
            ? true
            : over(TIMER_LEGS.threshold) > (runs * 2) / 3
              ? false
              : Boolean(was[0]),
      ];
    } else {
      const minus = at(GATES_MINUS);
      const runs = at(GATES_PLUS) - minus;
      now = GATE_LEGS.map(
        (gate) =>
          runs >= CHIP_LEAST_VOLTS &&
          !(at(gate.a) - minus > runs / 2 && at(gate.b) - minus > runs / 2),
      );
    }
    if (now.some((each, index) => each !== Boolean(was[index])))
      high = { ...high, [placed.id]: now };
  }
  // A chip that was taken off is forgotten.
  const gone = Object.keys(high).filter(
    (id) => !state.placed.some((each) => each.id === Number(id)),
  );
  if (gone.length)
    high = Object.fromEntries(
      Object.entries(high).filter(([id]) => !gone.includes(id)),
    );
  if (closed === state.closed && high === before) return state;
  return { ...state, closed, high };
}

/** The most turns a relay or a chip is given to come to rest. */
const MOST_TURNS = 12;

/**
 * The board with its relays and chips come to rest: each as the electricity
 * leaves it. One that never rests, like a relay that cuts off its own coil,
 * is `restless`, and goes on changing as time goes by.
 */
function atRest(game: KitGame, state: KitState): KitState {
  const has =
    game.board.builtIn.some((part) => part.kind === "relay") ||
    state.placed.some((each) => each.part === "timer" || each.part === "gates");
  if (!has) return state.restless ? { ...state, restless: false } : state;
  let now = state;
  for (let turn = 0; turn < MOST_TURNS; turn += 1) {
    const next = latched(game, now, runKit(game, now));
    if (next === now) return now.restless ? { ...now, restless: false } : now;
    now = next;
  }
  return now.restless ? now : { ...now, restless: true };
}

/** Seconds an LED has to stay lit after its push button is let go. */
const AFTER_SECONDS = 0.5;
/** How many of an LED's changes between lit and dark are remembered. */
const BLINKS_KEPT = 3;
/** Seconds. An LED that takes longer than this to go off and on is not blinking. */
const SLOWEST_BLINK = 20;
/** Seconds. An LED that goes off and on in less than this flickers: too fast to see. */
const FASTEST_BLINK = 1 / 3;

/**
 * Whether an LED is blinking by itself on a board that keeps time, and
 * whether it does so too fast to see each blink (more than three a second).
 */
export function kitBlinks(
  state: KitState,
  led: number,
): "blinking" | "flickering" | null {
  const changes = state.blinks?.[led] ?? [];
  if (changes.length < BLINKS_KEPT) return null;
  // Three changes are one whole blink: off, on and off again.
  const blink = changes.at(-1)! - changes[0]!;
  if (blink > SLOWEST_BLINK) return null;
  // It has stopped when it is late for its next change.
  if ((state.clock ?? 0) - changes.at(-1)! > blink) return null;
  return blink < FASTEST_BLINK ? "flickering" : "blinking";
}

/** A board that forgot which LEDs were blinking: the student changed it. */
function unwatched(state: KitState): KitState {
  if (
    state.clock === undefined &&
    !state.glow &&
    !state.blinks &&
    !state.swings
  )
    return state;
  const {
    clock: _clock,
    glow: _glow,
    blinks: _blinks,
    swings: _swings,
    ...rest
  } = state;
  return rest;
}

/** The LEDs and LED signs with too much electricity in them, by number. */
function burningOut(run: KitRun): number[] {
  if (!run.settled) return [];
  return run.things
    .filter(
      (thing) =>
        (thing.part === "led" || thing.part === "sign") &&
        thing.amps > AMPS_BURN,
    )
    .map((thing) => thing.id);
}

/**
 * Each launcher's fuse a step later. It launches once in a gulp: when
 * `LAUNCH_GULP` has gone through it at `AMPS_LAUNCH` or more, which a battery
 * may not give. A gulp that ends with less was a fizzle.
 */
function fused(
  was: Readonly<Record<number, KitLauncher>>,
  run: KitRun,
  seconds: number,
): Readonly<Record<number, KitLauncher>> {
  let now = was;
  for (const thing of run.things) {
    if (thing.part !== "launcher") continue;
    const before = now[thing.id] ?? IDLE_LAUNCHER;
    const amps = Math.abs(thing.amps);
    const fizzing = amps >= AMPS_FIZZ;
    const gulp =
      amps >= AMPS_LAUNCH && !run.hot ? before.gulp + amps * seconds : 0;
    const fires = !before.fired && gulp >= LAUNCH_GULP;
    const fizzled = before.fizzing && !fizzing && !before.fired;
    const after: KitLauncher = {
      gulp: fizzing ? gulp : 0,
      fizzing,
      fired: fizzing && (before.fired || fires),
      launches: before.launches + (fires ? 1 : 0),
      fizzles: before.fizzles + (fizzled ? 1 : 0),
    };
    if (
      after.gulp !== before.gulp ||
      after.fizzing !== before.fizzing ||
      after.fired !== before.fired ||
      fires ||
      fizzled
    )
      now = { ...now, [thing.id]: after };
  }
  return now;
}

const IDLE_LAUNCHER: KitLauncher = {
  gulp: 0,
  fizzing: false,
  fired: false,
  launches: 0,
  fizzles: 0,
};

/**
 * What follows a move by itself: an LED with too much electricity in it
 * burns out, and that can send the lot through the next one. Then the goal.
 */
function settle(game: KitGame, state: KitState): KitState {
  let now = atRest(game, state);
  for (let pass = 0; pass <= state.placed.length; pass += 1) {
    const run = runKit(game, now);
    const burning = burningOut(run);
    if (!burning.length) break;
    now = atRest(game, { ...now, burnt: [...now.burnt, ...burning] });
  }
  return now.reached || !kitSolved(game, now) ? now : { ...now, reached: true };
}

/** How long one step of time is, in seconds. */
export const KIT_STEP = 0.001;
/**
 * How many steps a board takes in the time of one, by its smallest
 * capacitor, in farads. A small one fills and empties so fast that whole
 * steps smooth a quick blinker out until it stops, and a tiny one makes a
 * note, hundreds of times a second.
 */
const FINE_STEPS = [
  { below: 0.000_001, steps: 40 },
  { below: 0.000_05, steps: 4 },
] as const;
/**
 * The most of `KIT_STEP` one tick moves on, however long it is asked to. A
 * slow computer then runs the board in slow motion, and stays quick to use.
 */
const MOST_STEPS = 40;
/**
 * The most steps one tick takes, fine ones too. A board with a tiny
 * capacitor runs in slow motion: its note is counted in the board's own
 * time, so it is the same note.
 */
const MOST_FINE_STEPS = 160;
/** Volts. A capacitor that changed by less has not changed. */
const SAME_CHARGE = 0.000_001;

/**
 * Whether the board keeps time: it has a capacitor on it, or a relay or a
 * chip that never comes to rest.
 */
export function kitKeepsTime(state: KitState): boolean {
  return (
    Boolean(state.restless) ||
    state.placed.some((each) => each.part === "capacitor")
  );
}

/** A speaker's ups and downs, with what is in it now. */
function swung(
  was: KitSwing | undefined,
  amps: number,
  clock: number,
): KitSwing {
  if (!was) return { low: amps, high: amps, up: false, changes: [] };
  // The least and the most creep together, so an old peak is forgotten.
  const creep = (was.high - was.low) * 0.002;
  const high = Math.max(amps, was.high - creep);
  const low = Math.min(amps, was.low + creep);
  if (high - low < AMPS_SPEAK * 2) return { ...was, low, high };
  const up = amps > (high + low) / 2;
  return {
    low,
    high,
    up,
    changes:
      up === was.up ? was.changes : [...was.changes, clock].slice(-SWINGS_KEPT),
  };
}

/**
 * The board `seconds` later: its capacitors fill and empty, its relays and
 * chips change, and an LED that gets too much burns out. Gives back the same
 * state when nothing changed.
 */
export function kitTick(
  game: KitGame,
  state: KitState,
  seconds: number,
): KitState {
  if (!kitKeepsTime(state)) return state;
  const smallest = Math.min(
    Infinity,
    ...state.placed
      .filter((each) => each.part === "capacitor")
      .map((each) => capacitorFarads(each.pick)),
  );
  const fine = FINE_STEPS.find((each) => smallest < each.below)?.steps ?? 1;
  const stepSeconds = KIT_STEP / fine;
  const steps = Math.min(
    MOST_FINE_STEPS,
    Math.min(MOST_STEPS, Math.max(1, Math.round(seconds / KIT_STEP))) * fine,
  );
  const speakers = game.board.builtIn.filter((part) => part.kind === "speaker");
  let now = state;
  let clock = state.clock ?? 0;
  let glow = state.glow;
  let blinks = state.blinks ?? {};
  let swings = state.swings ?? {};
  let launchers = state.launchers ?? {};
  for (let step = 0; step < steps; step += 1) {
    let run = runKit(game, now, stepSeconds);
    if (!run.settled) {
      // The instant a transistor switches is hard on the sums. The same
      // step in ten small ones nearly always gets through it.
      let small = now;
      for (let part = 0; part < 10; part += 1) {
        run = runKit(game, small, stepSeconds / 10);
        small = { ...small, charge: run.charge, near: run.near };
      }
    }
    const burning = burningOut(run);
    // A relay or a chip changes a step after what changed it.
    const turned = run.settled ? latched(game, now, run) : now;
    const moved =
      turned !== now ||
      Object.entries(run.charge).some(
        ([id, volts]) =>
          Math.abs(volts - (now.charge[Number(id)] ?? 0)) > SAME_CHARGE,
      );
    if (!moved && !burning.length) {
      // Nothing is changing any more, so nothing blinks or sounds.
      if (Object.keys(blinks).length || Object.keys(swings).length)
        now = { ...now, blinks: {}, swings: {} };
      // A gulp that was cut short is over: the fuse works it out here.
      const rested = fused(launchers, run, 0);
      if (rested !== launchers) now = { ...now, launchers: rested };
      break;
    }
    // An LED that went from lit to dark or back by itself, and when.
    const lit = run.things
      .filter((thing) => thing.part === "led" && thing.level !== "off")
      .map((thing) => thing.id);
    clock += stepSeconds;
    if (glow && run.settled)
      for (const thing of run.things) {
        if (thing.part !== "led") continue;
        if (lit.includes(thing.id) === glow.includes(thing.id)) continue;
        blinks = {
          ...blinks,
          [thing.id]: [...(blinks[thing.id] ?? []), clock].slice(-BLINKS_KEPT),
        };
      }
    if (run.settled || !glow) glow = lit;
    if (run.settled && speakers.length)
      swings = Object.fromEntries(
        speakers.map((part) => [
          part.id,
          swung(swings[part.id], run.builtIn[part.id] ?? 0, clock),
        ]),
      );
    if (run.settled) launchers = fused(launchers, run, stepSeconds);
    now = {
      ...turned,
      charge: run.charge,
      near: run.near,
      burnt: burning.length ? [...now.burnt, ...burning] : now.burnt,
      clock,
      glow,
      blinks,
      swings,
      ...(Object.keys(launchers).length ? { launchers } : {}),
    };
  }
  if (now === state) return state;
  return now.reached || !kitSolved(game, now) ? now : { ...now, reached: true };
}

/** A board as it is kept for another day: plain data, for JSON. */
export type KitBoardKept = Omit<
  KitState,
  "near" | "clock" | "glow" | "blinks" | "swings" | "launchers"
>;

/**
 * What of a board is worth keeping for another day: all but what a board
 * that keeps time works out again as it goes.
 */
export function kitKeeps(state: KitState): KitBoardKept {
  const {
    near: _near,
    clock: _clock,
    glow: _glow,
    blinks: _blinks,
    swings: _swings,
    launchers: _launchers,
    ...worthKeeping
  } = state;
  return worthKeeping;
}

/** The board before the student does anything. */
export function kitStart(game: KitGame): KitState {
  const empty: KitState = {
    placed: [],
    next: 1,
    knobs: Object.fromEntries(
      game.board.builtIn
        .filter((part) => part.kind === "knob")
        .map((part) => [part.id, 1]),
    ),
    closed: {},
    burnt: [],
    charge: {},
    light: 0.5,
    reached: false,
  };
  return atRest(
    game,
    (game.project?.start ?? []).reduce<KitState>(
      (state, move) => change(game, state, move, true),
      empty,
    ),
  );
}

/**
 * A board that was kept (its state, as it comes back from JSON), with all
 * that does not fit this board left out. Null when it is no board at all.
 */
export function kitRestore(game: KitGame, kept: unknown): KitState | null {
  if (!kept || typeof kept !== "object") return null;
  const from = kept as Record<string, unknown>;
  if (!Array.isArray(from.placed)) return null;
  const empty = kitStart({ board: game.board, project: null });
  const free = kitFree(game, empty);
  const placed: KitPlaced[] = [];
  for (const each of from.placed as unknown[]) {
    if (placed.length >= MOST_PLACED) break;
    if (!each || typeof each !== "object") continue;
    const thing = each as Record<string, unknown>;
    const part = KIT_PARTS.find((known) => known.id === thing.part);
    const id = thing.id;
    const at: unknown[] = Array.isArray(thing.at) ? thing.at : [];
    if (!part || typeof id !== "number" || !Number.isInteger(id)) continue;
    if (placed.some((other) => other.id === id)) continue;
    if (at.length !== part.legs.length || new Set(at).size !== at.length)
      continue;
    const legs = at.filter(
      (junction): junction is string =>
        typeof junction === "string" && (free[junction] ?? []).length > 0,
    );
    if (legs.length !== at.length) continue;
    const keptHoles: unknown[] = Array.isArray(thing.holes) ? thing.holes : [];
    // A leg keeps its hole when that is still free, or takes the first.
    const holes = legs.map((junction, leg) => {
      const open = free[junction]!;
      const hole = open.find((each) => each === keptHoles[leg]) ?? open[0]!;
      free[junction] = open.filter((each) => each !== hole);
      return hole;
    });
    placed.push({
      id,
      part: part.id,
      at: legs,
      holes,
      pick:
        partPicks(part.id, game.board.numbers).find(
          (pick) => pick.id === thing.pick,
        )?.id ?? partPicks(part.id, game.board.numbers)[0]!.id,
    });
  }
  const numbers = (value: unknown): Record<string, unknown> =>
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const share = (value: unknown, otherwise: number) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(1, Math.max(0, value))
      : otherwise;
  const is = (part: KitPartId) => (id: unknown) =>
    placed.some((each) => each.id === id && each.part === part);
  const keptKnobs = numbers(from.knobs);
  const keptClosed = numbers(from.closed);
  const keptCharge = numbers(from.charge);
  return atRest(game, {
    placed,
    next: Math.max(0, ...placed.map((each) => each.id)) + 1,
    knobs: Object.fromEntries(
      Object.keys(empty.knobs).map((id) => [id, share(keptKnobs[id], 1)]),
    ),
    // A switch stays as it was. A push button nobody is holding is up.
    closed: Object.fromEntries(
      game.board.builtIn
        .filter(
          (part) =>
            (part.kind === "switch" || part.kind === "toggle") &&
            keptClosed[part.id] === true,
        )
        .map((part) => [part.id, true]),
    ),
    burnt: (Array.isArray(from.burnt) ? from.burnt : []).filter(
      (id) => is("led")(id) || is("sign")(id),
    ),
    charge: Object.fromEntries(
      placed
        .filter((each) => each.part === "capacitor")
        .map((each) => [each.id, keptCharge[each.id]] as const)
        .filter(
          (pair): pair is readonly [number, number] =>
            typeof pair[1] === "number" && Number.isFinite(pair[1]),
        ),
    ),
    light: share(from.light, empty.light),
    reached: Boolean(game.project) && from.reached === true,
  });
}

/** Seconds a kept board is watched for a goal that takes time. */
const PROOF_SECONDS = 6;
/** Seconds a push button is held down, and then left up, to try a goal. */
const PROOF_HOLD = 2;
const PROOF_TICK = 0.04;

/** The board `seconds` later, or as it is when its goal is reached. */
function later(game: KitGame, state: KitState, seconds: number): KitState {
  let now = state;
  for (let done = 0; done < seconds && !now.reached; done += PROOF_TICK) {
    const next = kitTick(game, now, PROOF_TICK);
    if (next === now) break;
    now = next;
  }
  return now;
}

/**
 * Whether a kept board really reaches its project's goal: for a server that
 * keeps count of what was passed. What the board says of itself (`reached`)
 * counts for nothing. The board is built again and tried: as it stands, a
 * while later, and with the goal's push button held down and let go.
 */
export function kitProves(game: KitGame, kept: unknown): boolean {
  const { project } = game;
  const restored = project ? kitRestore(game, kept) : null;
  if (!project || !restored) return false;
  // Every part is one the start had or one the drawers offer.
  const start = kitStart(game).placed;
  const allowed = restored.placed.every(
    (each) =>
      project.offers.includes(each.part) ||
      start.some((was) => was.id === each.id && was.part === each.part),
  );
  if (!allowed) return false;
  const board = settle(game, { ...restored, reached: false });
  if (board.reached) return true;
  const { goal } = project;
  if (goal.reach !== "press" && goal.reach !== "buzz" && goal.reach !== "after")
    return later(game, board, PROOF_SECONDS).reached;
  const down = later(
    game,
    kitMove(game, board, { set: goal.button, on: true }),
    PROOF_HOLD,
  );
  if (down.reached) return true;
  return later(
    game,
    kitMove(game, down, { set: goal.button, on: false }),
    PROOF_HOLD,
  ).reached;
}

/** A move of the student's. One that can't be made changes nothing. */
export function kitMove(
  game: KitGame,
  state: KitState,
  move: KitMove,
): KitState {
  const next = change(game, state, move, false);
  return next === state ? state : settle(game, unwatched(next));
}

/** What a fun part is doing with the electricity, when one is doing anything. */
function funSays(run: KitRun): string | null {
  const doing = (part: KitPartId, least: number) =>
    run.things.some(
      (thing) =>
        thing.part === part && !thing.burnt && Math.abs(thing.amps) >= least,
    );
  if (doing("launcher", AMPS_FIZZ))
    return "The rocket's fuse fizzes. It needs one big gulp of electricity to launch, more than a battery may give.";
  if (doing("fan", AMPS_FAN))
    return "Electricity is going round. The fan spins.";
  if (doing("sign", AMPS_ON))
    return "Electricity is going round. The sign is lit.";
  if (doing("lamp", AMPS_LAMP))
    return "Electricity is going round. The lava lamp warms up.";
  if (run.flowing && run.things.some((thing) => thing.part === "fan"))
    return "Hardly any electricity gets through. The fan needs more to turn.";
  if (run.flowing && run.things.some((thing) => thing.part === "lamp"))
    return "Hardly any electricity gets through. The lava lamp stays cold.";
  return null;
}

/** What the electricity is doing, in a sentence. */
export function kitSays(run: KitRun): string {
  if (run.hot)
    return "Too hot! The electricity has a path with nothing to hold it back. Never join a real battery's two ends with only a wire.";
  if (run.things.some((thing) => thing.burnt))
    return run.things.some((thing) => thing.burnt && thing.part === "led")
      ? "An LED burnt out: too much electricity went through it. An LED needs a resistor in its path. Press the LED for a new one."
      : "The LED sign burnt out: too much electricity went through it. A sign needs a resistor in its path. Press the sign for a new one.";
  if (run.things.some((thing) => thing.part === "capacitor" && thing.backwards))
    return "A capacitor is the wrong way round. Its plus leg goes toward the battery's plus end.";
  if (run.sounding.length) return "Electricity is going round. Buzz!";
  if (run.lit > 0) return "Electricity is going round.";
  const fun = funSays(run);
  if (fun) return fun;
  switch (run.why) {
    case "empty":
      return "Nothing is joined up yet.";
    case "path":
      return "There is no path yet from the battery's plus end round to its minus end.";
    case "capacitor":
      return "The capacitor has filled up, and lets no more through.";
    case "switch":
      return "The switch is off.";
    case "button":
      return "The push button is up. Hold it down.";
    case "backwards":
      if (run.things.some((thing) => thing.part === "led" && thing.backwards))
        return "An LED is the wrong way round. Its plus leg goes toward the battery's plus end.";
      return run.things.some(
        (thing) => thing.part === "sign" && thing.backwards,
      )
        ? "The LED sign is the wrong way round. Its plus leg goes toward the battery's plus end."
        : "A diode is the wrong way round. It lets electricity through from its plus leg to its minus leg only.";
    case "weak":
      return run.things.some(
        (thing) =>
          thing.part === "transistor" && Math.abs(thing.amps) < AMPS_ON,
      )
        ? "A transistor is off. It lets electricity through only while a little goes into its base."
        : "Hardly any electricity gets through.";
    default:
      return "Electricity is going round, with nothing to light.";
  }
}
