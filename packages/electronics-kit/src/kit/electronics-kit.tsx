"use client";

import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import {
  faRotateLeft,
  faRotateRight,
  faTrashCan,
  faVolumeHigh,
  faVolumeXmark,
} from "@fortawesome/free-solid-svg-icons";
import {
  FrameButton,
  FrameProgress,
  WidgetFrame,
  useStill,
} from "@splatlabsgames/ui";

import {
  CIRCUIT_LEVEL_WORDS,
  type KitBoardKept,
  type KitGame,
  type KitMove,
  type KitPartId,
  type KitRun,
  boardJunctions,
  fanSpin,
  isFunPart,
  kitBlinks,
  kitFree,
  kitKeeps,
  kitKeepsTime,
  kitPart,
  kitPitch,
  kitRestore,
  kitSays,
  kitTick,
  lampWarmth,
  runKit,
} from "../engine";
import type { Point } from "../gates/layout";
import { onOff, useToy, type ToyProps } from "../toy/use-toy";
import { KitDrawers } from "./drawers";
import {
  KitBuiltInDrawn,
  KitJunctionHoles,
  drawKitPart,
  kitTraces,
  partValueWord,
  portUsed,
  type KitDrawn,
} from "./drawn";
import { readKept, writeKept } from "./keep";
import {
  chipBox,
  layoutKit,
  legEnds,
  nearestHole,
  thingBows,
  type BuiltInPlace,
  type JunctionPlace,
} from "./layout";
import type { KitLogLine } from "./log";
import { KNOB_SWEEP, type KitFun } from "./parts";
import { BUZZ_HERTZ, playWhoosh, useKitSound } from "./sound";
import {
  CHIP_LEGS_FROM,
  KIT_SAYS,
  funWord,
  ledWord,
  meterWords,
  seatFor,
  toyChange,
  toyStart,
  type ToyAction,
  type ToyState,
} from "./state";

/** On a phone, a board is drawn at least this big, and scrolls sideways. */
const NARROW_SCALE = 0.85;

/** On a board that keeps time: how long between two looks at it, at least. */
const TICK_MS = 30;
/** The most time one look moves the board on, in seconds. */
const MOST_TICK = 0.04;
/** A look that takes longer than this to work out asks for less next time. */
const TICK_COST_MS = 12;
/** How long a rocket is in the air, and a fizzle's puff hangs, in milliseconds. */
const FLIGHT_MS = 4200;
const PUFF_MS = 900;

/**
 * The game, as the same object for as long as it says the same. A page may
 * well make its game anew each time it draws, and that is no new board.
 */
function useSameGame(game: KitGame): KitGame {
  const [kept, setKept] = useState(game);
  if (game === kept) return kept;
  if (JSON.stringify(game) === JSON.stringify(kept)) return kept;
  setKept(game);
  return game;
}

/**
 * A dial being spun with the pointer: which one, where round it the pointer
 * was a moment ago, and how far up the dial is.
 */
function useSpin() {
  const spinRef = useRef<{ id: string; turn: number; up: number } | null>(null);
  return useMemo(
    () => ({
      start(id: string, turn: number, up: number) {
        spinRef.current = { id, turn, up };
      },
      /** How far up the dial is with the pointer here. Null when it is not being spun. */
      turned(id: string, turn: number): number | null {
        const spin = spinRef.current;
        if (!spin || spin.id !== id) return null;
        // The short way round from where the pointer was a moment ago.
        const moved = ((turn - spin.turn + 540) % 360) - 180;
        const up = Math.min(1, Math.max(0, spin.up + moved / KNOB_SWEEP));
        spinRef.current = { id, turn, up };
        return up;
      },
      stop() {
        spinRef.current = null;
      },
    }),
    [],
  );
}

/** Enter and Space press a part of the drawing, as they press a button. */
function pressKey(press: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    press();
  };
}

/** Where a pointer is, in the drawing's own units. */
function drawingPoint(
  drawing: SVGSVGElement | null,
  event: { clientX: number; clientY: number },
): Point | null {
  const matrix = drawing?.getScreenCTM();
  if (!matrix) return null;
  const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  return { x: at.x, y: at.y };
}

/** Which way a point is from a knob's middle, in degrees: 0 is straight up. */
function turnOf(place: Point, at: Point): number {
  return (Math.atan2(at.x - place.x, place.y - at.y) * 180) / Math.PI;
}

/** How far a knob goes for one press of an arrow key, and of Page Up. */
const KNOB_STEP = 0.05;
const KNOB_LEAP = 0.2;

/** What the page can do to a kit: `ref` gives it this. */
export type KitHandle = {
  /** Adds a line to the kit's Log drawer: a prize, say. */
  say(line: KitLogLine): void;
};

export type ElectronicsKitProps = Omit<ToyProps, "onPass"> & {
  /** The board, and the project on it: `freeGame("medium")` has none. */
  game: KitGame;
  /** What to do: the Log drawer's first line. */
  about?: string;
  /**
   * The board it opens with, as `onChange` or `kitKeeps` gave it. Start again
   * goes back to it. Without one, it opens as the game starts.
   */
  start?: unknown;
  /**
   * Keeps the board in this browser under this name, so that it is there on
   * the next visit. Start again goes back to `start`.
   */
  keepAs?: string;
  /**
   * Which version of a saved board `start` is, where it can be saved again:
   * a board this browser kept from another version is left behind.
   */
  startVersion?: string;
  /** Undo and Redo, in the bar under the board. On, unless false. */
  undo?: boolean;
  /** Called with the board when it opens, and after every change to it. */
  onChange?: (board: KitBoardKept) => void;
  /**
   * Called with the board when it reaches the project's goal. A board that
   * opens with its goal reached counts. Check a board you give a prize for
   * with `kitProves` on your server.
   */
  onPass?: (board: KitBoardKept) => void;
  /**
   * Parts that can't be used yet, each with what the Log drawer says when its
   * padlock is pressed: `{ fan: "Finish lesson 2 to get the fan." }`.
   */
  locked?: Partial<Record<KitPartId, string | KitLogLine>>;
  /** Something of yours over the top of the board, such as a prize. */
  overlay?: ReactNode;
  /**
   * The start of the names this browser remembers shut drawers under. Every
   * kit with the same one shares them.
   */
  drawersKeepAs?: string;
  ref?: Ref<KitHandle>;
};

/**
 * A board to join up freely. A part is taken in hand from a drawer, and a
 * press on the board places each of its legs. The battery, the knobs and the
 * switches are built into the board. A press on a placed part picks it, and
 * its settings take the drawers' place. What the board does is written in the
 * Log drawer.
 */
export function ElectronicsKit({
  game: givenGame,
  about = "",
  title: ownTitle,
  start,
  keepAs,
  startVersion,
  undo = true,
  onChange,
  onPass,
  onUse,
  locked: lockedParts,
  overlay,
  drawersKeepAs = "splat-kit-drawer:",
  frame,
  ref,
}: ElectronicsKitProps) {
  const game = useSameGame(givenGame);
  const { board, project } = game;
  const home = useMemo(
    () => (start ? (kitRestore(game, start) ?? undefined) : undefined),
    [game, start],
  );
  const [state, change] = useReducer(
    (was: ToyState, action: ToyAction) => toyChange(game, was, action, home),
    game,
    (first) => toyStart(first, about),
  );
  /**
   * The junction the pointer or the focus is on, and its free hole nearest
   * the pointer: where a leg would go. A null hole is a full junction.
   */
  const [over, setOver] = useState<{
    junction: string;
    hole: number | null;
  } | null>(null);
  /** Where the pointer is, in the drawing, while a part is half placed. */
  const [pointer, setPointer] = useState<Point | null>(null);
  /** The knob being spun: which way the pointer was from it, and how far up. */
  const spin = useSpin();
  /** The buzzer makes its sound. It starts off, as a page should be quiet. */
  const [sound, setSound] = useState(false);
  /** Nothing blinks in the Calm look, or where the device asks for less. */
  const still = useStill();
  /** When time last went by on the board, and how much of it there is room for. */
  const tickedRef = useRef(0);
  const paceRef = useRef(1);

  const layout = useMemo(() => layoutKit(board), [board]);
  const junctions = useMemo(() => boardJunctions(board), [board]);
  const { kit, hand, legs } = state;
  const run = useMemo(() => runKit(game, kit), [game, kit]);
  const free = useMemo(() => kitFree(game, kit), [game, kit]);
  const ends = useMemo(() => legEnds(layout, kit.placed), [layout, kit.placed]);
  const bows = useMemo(() => thingBows(kit.placed), [kit.placed]);
  const done = kit.reached;
  const toy = useToy({
    frame,
    hasGoal: Boolean(project),
    done,
    onUse,
    onPass: () => onPass?.(kitKeeps(kit)),
  });
  useImperativeHandle(
    ref,
    () => ({ say: (line) => change({ say: line }) }),
    [],
  );

  /** Each part that can't be used yet, and what the Log says about it. */
  const locked = useMemo(
    () =>
      new Map(
        Object.entries(lockedParts ?? {}).map(([part, why]) => [
          part as KitPartId,
          typeof why === "string" ? { who: KIT_SAYS, text: why } : why,
        ]),
      ),
    [lockedParts],
  );
  /** A locked tile was pressed: the Log says why, where it can be seen. */
  const whyLocked = (part: KitPartId) => {
    const why = locked.get(part);
    if (why) change({ say: why });
    toy.frame.rootRef.current
      ?.querySelector(".splat-kit-drawers")
      ?.scrollIntoView({ block: "nearest" });
  };

  // The board this browser kept comes back once the page is here, and from
  // then on every change is kept. With none kept, it opens as `start`. A new
  // `start` leaves the board as it is, so `home` is read here, and is not what
  // starts this.
  const savedRef = useRef({ home, startVersion });
  useEffect(() => {
    savedRef.current = { home, startVersion };
  }, [home, startVersion]);
  useEffect(() => {
    const saved = savedRef.current;
    const kept = keepAs ? readKept(game, keepAs, saved.startVersion) : null;
    change({ load: kept ?? saved.home ?? null });
  }, [game, keepAs]);
  const changedRef = useRef(onChange);
  useLayoutEffect(() => {
    changedRef.current = onChange;
  }, [onChange]);
  const { looked, keep } = state;
  useEffect(() => {
    if (!looked) return;
    const now = kitKeeps(keep);
    if (keepAs) writeKept(keepAs, now, startVersion);
    changedRef.current?.(now);
  }, [keep, keepAs, looked, startVersion]);

  // A board with a capacitor keeps time, a look at a time. A look that
  // changes nothing is the last, until the student does something.
  const keepsTime = kitKeepsTime(kit);
  useEffect(() => {
    if (!keepsTime) return;
    let frame = 0;
    const look = (now: number) => {
      const waited = now - tickedRef.current;
      if (waited < TICK_MS) {
        frame = requestAnimationFrame(look);
        return;
      }
      tickedRef.current = now;
      const began = performance.now();
      const next = kitTick(
        game,
        kit,
        Math.min(MOST_TICK, waited / 1000) * paceRef.current,
      );
      // A board that is slow to work out goes in slow motion, so the page
      // still answers a press.
      const cost = performance.now() - began;
      paceRef.current =
        cost > TICK_COST_MS
          ? Math.max(0.05, (paceRef.current * TICK_COST_MS) / cost)
          : Math.min(1, paceRef.current * 1.25);
      if (next !== kit) change({ ticked: next, from: kit });
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [game, kit, keepsTime]);

  // A speaker's note is as fast as its circuit goes. A buzzer has its own.
  const note =
    board.builtIn
      .filter((part) => part.kind === "speaker")
      .map((part) => kitPitch(kit, part.id))
      .find((hertz) => hertz !== null) ??
    (run.sounding.length ? BUZZ_HERTZ : null);
  useKitSound(sound ? note : null);

  // A rocket that launched is in the air for a while, and a fizzle's puff
  // hangs a moment: each launcher's count that has been seen to its end.
  const { launchers } = kit;
  const [landed, setLanded] = useState<Record<number, number>>({});
  const [cleared, setCleared] = useState<Record<number, number>>({});
  /** Each launcher's launches and fizzles: "4:1:0". New when one is. */
  const counts = Object.entries(launchers ?? {})
    .map(([id, each]) => `${id}:${each.launches}:${each.fizzles}`)
    .join(" ");
  const countedRef = useRef<Record<string, [number, number]>>({});
  const waitsRef = useRef<number[]>([]);
  useEffect(() => {
    const before = countedRef.current;
    const now = Object.fromEntries(
      counts
        .split(" ")
        .filter(Boolean)
        .map((each) => {
          const [id, launches, fizzles] = each.split(":").map(Number);
          return [String(id), [launches!, fizzles!] as [number, number]];
        }),
    );
    countedRef.current = now;
    for (const [id, [launches, fizzles]] of Object.entries(now)) {
      if (launches > (before[id]?.[0] ?? 0)) {
        if (sound) playWhoosh();
        waitsRef.current.push(
          window.setTimeout(
            () => setLanded((was) => ({ ...was, [id]: launches })),
            FLIGHT_MS,
          ),
        );
      }
      if (fizzles > (before[id]?.[1] ?? 0))
        waitsRef.current.push(
          window.setTimeout(
            () => setCleared((was) => ({ ...was, [id]: fizzles })),
            PUFF_MS,
          ),
        );
    }
    // The sound button is read when a rocket launches, and starts nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts]);
  useEffect(
    () => () => {
      for (const wait of waitsRef.current) window.clearTimeout(wait);
    },
    [],
  );
  /** What each fun part is doing, for its picture and its word. */
  const funOf = (thing: KitRun["things"][number]): KitFun => {
    const fuse = launchers?.[thing.id];
    return {
      spin: thing.part === "fan" ? fanSpin(thing.amps) : undefined,
      warmth: thing.part === "lamp" ? lampWarmth(thing.amps) : undefined,
      flight:
        fuse && fuse.launches > (landed[thing.id] ?? 0)
          ? fuse.launches
          : undefined,
      puff:
        fuse && fuse.fizzles > (cleared[thing.id] ?? 0)
          ? fuse.fizzles
          : undefined,
    };
  };

  const selected =
    kit.placed.find((each) => each.id === state.selected) ?? null;
  const nameOf = (id: string) =>
    junctions.find((each) => each.id === id)?.name ?? "";

  const move = (made: KitMove) => {
    change({ move: made });
    toy.used();
  };
  const press = (junction: string, hole?: number) => {
    change({ press: junction, hole });
    toy.used();
  };
  const startAgain = () => {
    change("again");
    toy.frame.rootRef.current?.focus();
  };
  /** Holds a push button down, and lets it go. */
  const hold = (id: string, on: boolean) => {
    if (Boolean(kit.closed[id]) !== on) move({ set: id, on });
  };
  /** Turns a knob to a place between all the way down (0) and up (1). */
  const turnTo = (id: string, up: number) => {
    const to = Math.round(Math.min(1, Math.max(0, up)) * 50) / 50;
    if (to !== (kit.knobs[id] ?? 1)) move({ turn: id, to });
  };
  /** Turns the light on the light sensor up or down: dark (0) to bright (1). */
  const lightTo = (light: number) => {
    const to = Math.round(Math.min(1, Math.max(0, light)) * 50) / 50;
    if (to !== kit.light) move({ light: to });
  };

  /** A junction's free hole nearest a pointer: where a leg would go. */
  const aim = (place: JunctionPlace, event: MouseEvent<SVGGElement>) => {
    const holes = free[place.id] ?? [];
    const at = drawingPoint(event.currentTarget.ownerSVGElement, event);
    return (at ? nearestHole(place, holes, at) : holes[0]) ?? null;
  };
  const point = (junction: string, hole: number | null) =>
    setOver((was) =>
      was?.junction === junction && was.hole === hole
        ? was
        : { junction, hole },
    );

  /**
   * What makes a knob, a switch or a push button work, there on the board:
   * a knob is spun with the pointer or the arrow keys, a switch is pressed,
   * and a push button is held down. The light on a light sensor is turned
   * up and down as a knob is.
   */
  const controlProps = (place: BuiltInPlace) => {
    const { part } = place;
    const on = Boolean(kit.closed[part.id]);
    if (part.kind === "switch" || part.kind === "toggle")
      return {
        role: "switch",
        "aria-checked": on,
        "aria-label":
          part.kind === "toggle"
            ? `${part.name}. On is up, and off is down.`
            : part.name,
        onClick: () => move({ set: part.id, on: !on }),
        onKeyDown: pressKey(() => move({ set: part.id, on: !on })),
      };
    if (part.kind === "button")
      return {
        role: "button",
        "aria-pressed": on,
        "aria-label": `${part.name}. Hold it down.`,
        onPointerDown: () => hold(part.id, true),
        onPointerUp: () => hold(part.id, false),
        onPointerLeave: () => hold(part.id, false),
        onPointerCancel: () => hold(part.id, false),
        onContextMenu: (event: MouseEvent) => event.preventDefault(),
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          hold(part.id, true);
        },
        onKeyUp: () => hold(part.id, false),
        onBlur: () => hold(part.id, false),
      };
    const dial =
      part.kind === "knob"
        ? {
            up: kit.knobs[part.id] ?? 1,
            to: (next: number) => turnTo(part.id, next),
            name: part.name,
            words: "percent up",
          }
        : part.kind === "light"
          ? {
              up: kit.light,
              to: lightTo,
              name: `${part.name}. Turn the light on it up and down.`,
              words: "percent light",
            }
          : null;
    if (!dial) return null;
    const { up } = dial;
    const percent = Math.round(up * 100);
    const keys: Record<string, number> = {
      ArrowUp: up + KNOB_STEP,
      ArrowRight: up + KNOB_STEP,
      ArrowDown: up - KNOB_STEP,
      ArrowLeft: up - KNOB_STEP,
      PageUp: up + KNOB_LEAP,
      PageDown: up - KNOB_LEAP,
      Home: 0,
      End: 1,
    };
    return {
      role: "slider",
      "aria-label": dial.name,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuenow": percent,
      "aria-valuetext": `${percent} ${dial.words}`,
      onPointerDown: (event: PointerEvent<SVGGElement>) => {
        const at = drawingPoint(event.currentTarget.ownerSVGElement, event);
        if (!at) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        spin.start(part.id, turnOf(place, at), up);
      },
      onPointerMove: (event: PointerEvent<SVGGElement>) => {
        const at = drawingPoint(event.currentTarget.ownerSVGElement, event);
        const to = at ? spin.turned(part.id, turnOf(place, at)) : null;
        if (to !== null) dial.to(to);
      },
      onPointerUp: spin.stop,
      onPointerCancel: spin.stop,
      onKeyDown: (event: KeyboardEvent) => {
        const to = keys[event.key];
        if (to === undefined) return;
        event.preventDefault();
        dial.to(to);
      },
    };
  };

  const leds = run.things.filter((thing) => thing.part === "led");
  const says = [
    ...leds.map(
      (led) =>
        `${led.name}: ${ledWord(kit, led) || CIRCUIT_LEVEL_WORDS.bulb.off}.`,
    ),
    ...run.things
      .filter((thing) => isFunPart(thing.part))
      .map((thing) => `${thing.name}: ${funWord(kit, thing) || "Off"}.`),
    ...board.builtIn
      .filter((part) => part.kind === "meter")
      .map((part) => `${part.name}: ${meterWords(run.meters[part.id] ?? 0)}.`),
    kitSays(run),
  ].join(" ");

  // The part in hand: a line through the holes its legs have so far, on to
  // the hole its next leg would take under the pointer.
  const placeOf = (id: string) =>
    layout.junctions.find((each) => each.id === id) ?? null;
  const held = legs.flatMap(
    (leg) => placeOf(leg.junction)?.holes[leg.hole] ?? [],
  );
  const overPlace =
    over && !legs.some((leg) => leg.junction === over.junction)
      ? placeOf(over.junction)
      : null;
  const overFull = Boolean(over && over.hole === null);
  const reachFor = overPlace
    ? (overPlace.holes[over?.hole ?? -1] ?? overPlace)
    : pointer;

  // A chip in hand: the place it would sit for a press where the pointer is.
  const seat =
    hand && over && kitPart(hand.part).legs.length >= CHIP_LEGS_FROM
      ? seatFor(game, kit, hand.part, over.junction)
      : null;
  const seatBox = seat
    ? chipBox(
        seat.at.flatMap(
          (id, leg) => placeOf(id)?.holes[seat.holes[leg]!] ?? [],
        ),
      )
    : null;

  const track = (event: PointerEvent<SVGSVGElement>) => {
    if (!legs.length) return;
    setPointer(drawingPoint(event.currentTarget, event));
  };

  // Each placed part: its wire or legs, and its picture.
  const drawn = kit.placed.flatMap((placed): KitDrawn[] => {
    const thing = run.things.find((each) => each.id === placed.id);
    const at = ends.get(placed.id) ?? [];
    if (!thing) return [];
    const part = kitPart(placed.part);
    const chip = placed.part === "timer" || placed.part === "gates";
    const led = placed.part === "led";
    const blinks = led ? kitBlinks(kit, placed.id) : null;
    // One that blinks too fast to see is a steady glow, and
    // nothing blinks where things keep still.
    const level =
      thing.burnt || !blinks
        ? thing.level
        : blinks === "flickering"
          ? "dim"
          : still
            ? "bright"
            : thing.level;
    const fun = isFunPart(placed.part) ? funOf(thing) : undefined;
    const word = led
      ? ledWord(kit, thing)
      : fun
        ? funWord(kit, thing, fun.flight !== undefined)
        : partValueWord(placed, board.numbers);
    const where = chip
      ? `from ${nameOf(placed.at[0]!)}`
      : placed.at.length > 2
        ? part.legs
            .map((leg, index) => `${leg} on ${nameOf(placed.at[index]!)}`)
            .join(", ")
        : `${nameOf(placed.at[0]!)} to ${nameOf(placed.at[1]!)}`;
    const one = drawKitPart({
      placed,
      at,
      bow: bows.get(placed.id) ?? 0,
      group: {
        className: "splat-kit-thing",
        "data-selected": state.selected === placed.id ? "" : undefined,
        "data-hot": run.hot && thing.level !== "off" ? "" : undefined,
      },
      press: {
        role: "button",
        tabIndex: 0,
        "aria-label": `${thing.name}, ${where}${word && !chip ? `. ${word}` : ""}. Press for its settings.`,
        "aria-pressed": state.selected === placed.id,
        onClick: () => change({ select: placed.id }),
        onKeyDown: pressKey(() => change({ select: placed.id })),
      },
      level,
      burnt: thing.burnt,
      word,
      wordOn: (led && level !== "off") || Boolean(fun && word),
      flow: { amps: thing.amps, level: thing.level, legs: thing.legs },
      fun,
    });
    return one ? [one] : [];
  });

  const title = ownTitle ?? project?.name ?? `${board.name} board`;
  return (
    <WidgetFrame
      title={title}
      kind="Science"
      {...toy.frame}
      label={`Electronics kit: ${title}${/[.?!]$/.test(title) ? "" : "."} Pick a part from a drawer, then press a junction on the board for each of its legs.`}
      stageRatio={toy.narrow ? 0.5 : board.banks > 1 ? 1.5 : 1.35}
      minWidth={toy.narrow ? 4000 : 700}
      roomShare={1}
      layoutKey={`${toy.narrow ? "narrow" : "wide"} ${project?.id ?? board.id}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") change("escape");
      }}
      bar={
        <>
          <FrameProgress>
            {project
              ? done
                ? "Goal reached"
                : project.goal.label
              : "Free play"}
          </FrameProgress>
          {board.builtIn.some(
            (part) => part.kind === "buzzer" || part.kind === "speaker",
          ) ? (
            <FrameButton
              icon={sound ? faVolumeHigh : faVolumeXmark}
              pressed={sound}
              title={sound ? "Turn the sound off" : "Turn the sound on"}
              onClick={() => setSound(!sound)}
            >
              Sound
            </FrameButton>
          ) : null}
          {undo ? (
            <>
              <FrameButton
                icon={faRotateLeft}
                title="Take back the last thing you did"
                disabled={!state.past.length}
                onClick={() => change("undo")}
              >
                Undo
              </FrameButton>
              <FrameButton
                icon={faRotateRight}
                title="Do again what Undo took back"
                disabled={!state.future.length}
                onClick={() => change("redo")}
              >
                Redo
              </FrameButton>
            </>
          ) : null}
          <FrameButton
            icon={undo ? faTrashCan : faRotateLeft}
            title="Put the board back as it was at the start"
            onClick={startAgain}
          >
            Start again
          </FrameButton>
        </>
      }
    >
      <div
        className="splat-toy splat-kit"
        data-narrow={toy.narrow ? "" : undefined}
      >
        <KitDrawers
          game={game}
          state={kit}
          run={run}
          hand={hand}
          selected={selected}
          log={state.log}
          keepAs={drawersKeepAs}
          locked={locked}
          onLocked={whyLocked}
          onHand={(next) => change({ hand: next })}
          onMove={move}
          onBack={() => change({ select: null })}
          onClearLog={() => change("clear")}
        />
        {overlay ? <div className="splat-kit-overlay">{overlay}</div> : null}
        <div className="splat-kit-bench">
          <svg
            className="splat-kit-board"
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{
              maxWidth: layout.width * 1.7,
              // On a phone a big board scrolls sideways, so that a finger
              // can still press one hole.
              minWidth: toy.narrow ? layout.width * NARROW_SCALE : undefined,
            }}
            role="group"
            aria-label={`The board. ${says}`}
            data-placing={legs.length ? "" : undefined}
            onPointerMove={track}
            onPointerLeave={() => setPointer(null)}
          >
            {layout.builtIn.map((place) => {
              const { part } = place;
              const on = Boolean(kit.closed[part.id]);
              const sounding =
                part.kind === "speaker"
                  ? kitPitch(kit, part.id) !== null
                  : run.sounding.includes(part.id);
              const words =
                part.kind === "battery"
                  ? ""
                  : part.kind === "switch"
                    ? `${part.name}: ${onOff(on).toLowerCase()}`
                    : part.kind === "button"
                      ? `${part.name}: ${on ? "down" : "up"}`
                      : part.kind === "buzzer" && sounding
                        ? `${part.name}: buzzing`
                        : part.kind === "speaker" && sounding
                          ? `${part.name}: sounding`
                          : part.kind === "toggle"
                            ? `${part.name}: ${on ? "up" : "down"}`
                            : part.kind === "relay"
                              ? `${part.name}: ${onOff(on).toLowerCase()}`
                              : part.name;
              return (
                <KitBuiltInDrawn
                  key={part.id}
                  place={place}
                  traces={kitTraces(place, run)}
                  hot={run.hot}
                  control={controlProps(place)}
                  up={part.kind === "light" ? kit.light : kit.knobs[part.id]}
                  on={
                    part.kind === "buzzer" || part.kind === "speaker"
                      ? sounding
                      : on
                  }
                  reads={run.meters[part.id]}
                  shows={run.shows[part.id]}
                  words={words}
                />
              );
            })}

            {layout.junctions.map((place) => {
              const holes = free[place.id] ?? [];
              const held = legs.find((leg) => leg.junction === place.id);
              const picked = Boolean(held);
              const aimed =
                hand && !picked && over?.junction === place.id
                  ? over.hole
                  : null;
              /** A hole with a leg in it, or one of the part in hand's. */
              const used = (hole: number) =>
                !holes.includes(hole) || held?.hole === hole;
              /** A port has one hole, drawn as taken once a leg is in it. */
              const portTaken = () => portUsed(holes) || picked;
              return (
                <g
                  key={place.id}
                  className="splat-kit-junction"
                  data-rail={place.rail}
                  data-picked={picked ? "" : undefined}
                  data-full={
                    over?.junction === place.id && overFull && hand
                      ? ""
                      : undefined
                  }
                  role="button"
                  tabIndex={0}
                  aria-label={`${nameOf(place.id)}${holes.length ? "" : ", full"}`}
                  aria-pressed={picked}
                  onClick={(event) =>
                    press(place.id, aim(place, event) ?? undefined)
                  }
                  onKeyDown={(event) => {
                    // Up and down pick another free hole of a column, and
                    // left and right another of a rail.
                    const [back, on] = place.rail
                      ? ["ArrowLeft", "ArrowRight"]
                      : ["ArrowUp", "ArrowDown"];
                    const step =
                      event.key === on ? 1 : event.key === back ? -1 : 0;
                    if (step && (place.row || place.rail) && holes.length) {
                      event.preventDefault();
                      const at = holes.indexOf(aimed ?? holes[0]!);
                      const next =
                        holes[(at + step + holes.length) % holes.length]!;
                      point(place.id, next);
                      return;
                    }
                    pressKey(() => press(place.id, aimed ?? undefined))(event);
                  }}
                  onPointerEnter={(event) => point(place.id, aim(place, event))}
                  onPointerMove={(event) => point(place.id, aim(place, event))}
                  onPointerLeave={() => setOver(null)}
                  onFocus={() => point(place.id, holes[0] ?? null)}
                  onBlur={() => setOver(null)}
                >
                  <KitJunctionHoles
                    place={place}
                    used={place.row || place.rail ? used : portTaken}
                    aimed={aimed}
                  />
                </g>
              );
            })}

            {/* Chips first, then every wire and leg, then every other
                part's picture over them, so that no wire hides an LED. */}
            {drawn.map((each) => each.under)}
            {drawn.map((each) => each.lines)}
            {drawn.map((each) => each.body)}

            {seat && seatBox ? (
              <rect
                className="splat-kit-chip-seat"
                data-full={seat.free ? undefined : ""}
                x={seatBox.x}
                y={seatBox.y}
                width={seatBox.width}
                height={seatBox.height}
                rx={4}
              />
            ) : null}
            {held.length && reachFor && hand ? (
              <path
                className="splat-kit-reach"
                data-full={overPlace && overFull ? "" : undefined}
                d={`M${[...held, reachFor].map((at) => `${at.x} ${at.y}`).join("L")}`}
              />
            ) : null}
          </svg>
        </div>
      </div>
    </WidgetFrame>
  );
}
