// How an Electronics kit's board is drawn, piece by piece: a built-in part
// with its short wires, a junction's holes, and a placed part. The kit
// itself (electronics-kit.tsx) draws them with the electricity moving and with what
// makes each one work under a press. A board's still picture
// (kit-picture.tsx) draws the same pieces with nothing in them.

import type { ReactNode, SVGProps } from "react";

import {
  type CircuitLevel,
  type KitBuiltIn,
  type KitPlaced,
  type KitRun,
  PORT_ROOM,
  ampsLevel,
  partPicks,
} from "../engine";

import type { Point } from "../gates/layout";
import {
  PORT_PRESS,
  PORT_RADIUS,
  ROW_HALF,
  ROW_PAD,
  chipBox,
  thingLegs,
  thingLine,
  type BuiltInPlace,
  type JunctionPlace,
} from "./layout";
import {
  CHIP_LEG_WORDS,
  CHIP_NAMES,
  KitBatteryCell,
  KitBuiltInShape,
  KitPartShape,
  isFunShape,
  partReach,
  partWordY,
  type KitFun,
} from "./parts";

/** How far from its middle each built-in part's picture ends. */
const BUILT_IN_REACH: Record<KitBuiltIn["kind"], number> = {
  battery: 60,
  knob: 23,
  switch: 23,
  button: 20,
  buzzer: 19,
  meter: 28,
  light: 23,
  speaker: 19,
  // These have more than two ends, and draw their own short wires.
  toggle: 0,
  relay: 0,
  display: 0,
};
/** The same for one cell of a battery drawn as its cells in a row. */
const CELL_REACH = 39;

/** A placed part's picture is drawn this much bigger than its tile's. */
const BODY_SCALE = 1.4;

/** How far from its middle a press on a knob, a switch or a button counts. */
const CONTROL_PRESS = 27;

/** What a `<g>` of the drawing may be given, with `data-` marks for its CSS. */
export type KitGroupProps = SVGProps<SVGGElement> &
  Record<`data-${string}`, string | undefined>;

/**
 * A placed part's drawing, in the order it is painted: a chip lies `under`
 * the wires, then come the wires and legs, then the part's own picture.
 */
export type KitDrawn = {
  under: ReactNode;
  lines: ReactNode;
  body: ReactNode;
};

/** One of a built-in part's short wires, from a port to its picture. */
export type KitTrace = {
  /** The wire, as an SVG path, drawn the way its electrons go. */
  path: string;
  /** How much electricity is in it. */
  amps: number;
};

/**
 * A built-in part's short wires, from each port to its picture: one at
 * either end, or for a battery drawn as cells, one at either end of each
 * cell. Electrons go the other way to the current: in a battery, from its
 * plus end (the left) to its minus end. With no `run`, nothing is in them.
 */
export function kitTraces(
  place: BuiltInPlace,
  run?: Pick<KitRun, "cells" | "builtIn">,
): KitTrace[] {
  const { part, ports, y } = place;
  const span = (from: number, to: number, amps: number, right: boolean) => ({
    path: right ? `M${from} ${y}H${to}` : `M${to} ${y}H${from}`,
    amps,
  });
  if (place.cells) {
    // `run.cells` counts up from the minus end, which is drawn last.
    const cells = run?.cells[part.id] ?? [];
    return place.cells.flatMap((cell, index) => {
      const amps = cells[place.cells!.length - 1 - index] ?? 0;
      return [
        span(ports[index]!.x, cell.x - CELL_REACH, amps, amps >= 0),
        span(cell.x + CELL_REACH, ports[index + 1]!.x, amps, amps >= 0),
      ];
    });
  }
  // A part with more ends draws its own short wires, with no dots.
  if (ports.length !== 2) return [];
  const amps = run?.builtIn[part.id] ?? 0;
  const right = part.kind === "battery" ? amps >= 0 : amps < 0;
  const reach = BUILT_IN_REACH[part.kind];
  return [
    span(ports[0]!.x, place.x - reach, amps, right),
    span(place.x + reach, ports[1]!.x, amps, right),
  ];
}

/** What is written over each of a battery's ends: "9 V", or "+" and "−". */
function batterySigns(part: KitBuiltIn): string[] {
  if (part.kind !== "battery") return [];
  if (!part.taps?.length) return ["+", "−"];
  return [part.volts, ...[...part.taps].reverse()]
    .map((volts) => `${volts} V`)
    .concat("−");
}

/**
 * A part built into the board: its short wires, its picture, its name, and
 * what is written by its ends.
 */
export function KitBuiltInDrawn({
  place,
  traces,
  hot = false,
  control = null,
  up,
  on,
  reads,
  shows,
  words,
}: {
  place: BuiltInPlace;
  traces: readonly KitTrace[];
  /** Too much electricity is in it: the board is hot. */
  hot?: boolean;
  /**
   * What makes a knob, a switch or a push button work under a press. With
   * none it is only a picture.
   */
  control?: KitGroupProps | null;
  up?: number;
  on?: boolean;
  reads?: number;
  shows?: number | null;
  /** Its name, and what it is doing. */
  words: string;
}) {
  const { part } = place;
  const shape = (
    <KitBuiltInShape part={part} up={up} on={on} reads={reads} shows={shows} />
  );
  return (
    <g
      data-hot={
        hot && traces.some((trace) => ampsLevel(trace.amps) !== "off")
          ? ""
          : undefined
      }
    >
      {traces.map((trace, index) => {
        const flow = ampsLevel(trace.amps);
        return (
          <g key={index}>
            <path className="splat-kit-trace" d={trace.path} />
            <path
              className="splat-toy-electrons splat-kit-dots"
              data-flow={flow === "off" ? undefined : flow}
              d={trace.path}
            />
          </g>
        );
      })}
      {place.cells ? (
        place.cells.map((cell, index) => (
          <g key={index} transform={`translate(${cell.x} ${cell.y})`}>
            <KitBatteryCell />
          </g>
        ))
      ) : control ? (
        <g
          className="splat-kit-control"
          data-kind={part.kind}
          transform={`translate(${place.x} ${place.y})`}
          tabIndex={0}
          {...control}
        >
          <circle className="splat-kit-control-press" r={CONTROL_PRESS} />
          {shape}
        </g>
      ) : (
        <g transform={`translate(${place.x} ${place.y})`}>{shape}</g>
      )}
      {words ? (
        <text
          className="splat-kit-built-in-name"
          x={place.label.x}
          y={place.label.y}
        >
          {words}
        </text>
      ) : null}
      {place.marks?.map((mark) => (
        <text
          key={`${mark.x} ${mark.y}`}
          className="splat-kit-end-mark"
          x={mark.x}
          y={mark.y}
        >
          {mark.text}
        </text>
      ))}
      {batterySigns(part).map((sign, index) => (
        <text
          key={sign}
          className="splat-kit-port-sign"
          data-volts={sign.length > 1 ? "" : undefined}
          x={place.ports[index]!.x}
          y={place.y - 20}
        >
          {sign}
        </text>
      ))}
    </g>
  );
}

/**
 * A junction's holes: a column of breadboard or a rail with its holes in a
 * line, or a port, which is one round hole. The `<g>` round it is the
 * caller's: in the kit it takes the presses.
 */
export function KitJunctionHoles({
  place,
  used,
  aimed = null,
}: {
  place: JunctionPlace;
  /** Whether a hole has a leg in it. A port has one hole, 0. */
  used: (hole: number) => boolean;
  /** The hole a leg would go in for a press now. */
  aimed?: number | null;
}) {
  if (!place.row && !place.rail)
    return (
      <>
        <circle
          className="splat-kit-port-press"
          cx={place.x}
          cy={place.y}
          r={PORT_PRESS}
        />
        <circle
          className="splat-kit-port"
          cx={place.x}
          cy={place.y}
          r={PORT_RADIUS}
        />
        <circle
          className="splat-kit-hole"
          data-used={used(0) ? "" : undefined}
          data-aim={aimed !== null ? "" : undefined}
          cx={place.x}
          cy={place.y}
          r={4.5}
        />
      </>
    );
  const [along, across] = place.rail
    ? [ROW_PAD, ROW_HALF]
    : [ROW_HALF, ROW_PAD];
  const first = place.holes[0]!;
  const last = place.holes.at(-1)!;
  return (
    <>
      <rect
        className="splat-kit-row"
        x={first.x - along}
        y={first.y - across}
        width={last.x - first.x + along * 2}
        height={last.y - first.y + across * 2}
        rx={8}
      />
      {place.rail ? (
        <path
          className="splat-kit-rail-line"
          d={`M${first.x - 8} ${place.y - 10}H${last.x + 8}`}
        />
      ) : null}
      {place.holes.map((hole, index) => (
        <circle
          key={index}
          className="splat-kit-hole"
          data-used={used(index) ? "" : undefined}
          data-aim={aimed === index ? "" : undefined}
          cx={hole.x}
          cy={hole.y}
          r={4.5}
        />
      ))}
      {place.row ? (
        <text
          className="splat-kit-row-number"
          x={place.x}
          y={first.y - ROW_PAD - 6}
        >
          {place.id.replace("row", "")}
        </text>
      ) : null}
    </>
  );
}

/** Whether a port's one hole is drawn as taken: it has less room than new. */
export function portUsed(free: readonly number[]): boolean {
  return free.length < PORT_ROOM;
}

/**
 * A placed part, drawn: a chip over its legs' holes, a part with three legs
 * over its holes with a leg to each, and any other as a line from one leg's
 * hole to the other's with its picture in the middle. Null when its legs
 * have no place on this board.
 */
export function drawKitPart({
  placed,
  at,
  bow = 0,
  group = {},
  press = {},
  level = "off",
  burnt = false,
  word = "",
  wordOn = false,
  flow,
  fun,
}: {
  placed: KitPlaced;
  /** Where each of its legs ends, in the legs' order (`legEnds`). */
  at: readonly Point[];
  /** How far its line bows out of the way of others (`thingBows`). */
  bow?: number;
  /** For the `<g>` round each of its passes: its class and its marks. */
  group?: KitGroupProps;
  /** What makes its picture a button. With none it is only a picture. */
  press?: KitGroupProps;
  /** How brightly an LED shines. */
  level?: CircuitLevel;
  burnt?: boolean;
  /** What is written under it: a resistor's ohms, or what an LED does. */
  word?: string;
  /** The word is about something lit. */
  wordOn?: boolean;
  /**
   * The electricity in it: through its line, and into each leg of a part
   * with three. With none, no dots are drawn.
   */
  flow?: { amps: number; level: CircuitLevel; legs: readonly number[] };
  /** What a fun part is doing. */
  fun?: KitFun;
}): KitDrawn | null {
  if (at.length < 2) return null;
  if (placed.part === "timer" || placed.part === "gates") {
    // A chip lies flat on the board, over its legs' holes, so it is drawn
    // first: a wire can go over it.
    const box = chipBox(at);
    const middle = box.y + box.height / 2;
    const words = CHIP_LEG_WORDS[placed.part];
    return {
      under: (
        <g key={placed.id} {...group}>
          <g className="splat-kit-thing-body" {...press}>
            <rect
              className="splat-kit-chip-body"
              x={box.x}
              y={box.y}
              width={box.width}
              height={box.height}
              rx={5}
            />
            {box.legs.map((leg, index) => (
              <path key={index} className="splat-kit-chip-leg" d={leg} />
            ))}
            {/* The notch at one end of a real chip: its first leg is under
                it. */}
            <path
              className="splat-kit-chip-notch"
              d={`M${box.x} ${middle - 6}A6 6 0 0 1 ${box.x} ${middle + 6}`}
            />
          </g>
        </g>
      ),
      lines: null,
      // Its words go over any wire that crosses it.
      body: (
        <g key={placed.id} className="splat-kit-chip-words">
          <text
            className="splat-kit-chip-name"
            x={box.x + box.width / 2}
            y={middle}
          >
            {CHIP_NAMES[placed.part]}
          </text>
          {at.map((end, leg) => (
            <text
              key={leg}
              className="splat-kit-chip-leg-word"
              x={end.x}
              y={end.y < middle ? end.y + 16 : end.y - 10}
            >
              {words[leg]}
            </text>
          ))}
        </g>
      ),
    };
  }
  const upright = at.length > 2 ? thingLegs(at) : null;
  const line = thingLine(at[0]!, at[1]!, bow);
  const middle = upright?.middle ?? line.middle;
  const dots = (level: CircuitLevel, path: string) =>
    flow ? (
      <path
        className="splat-toy-electrons splat-kit-dots"
        data-flow={level === "off" ? undefined : level}
        d={path}
      />
    ) : null;
  const lines = (
    <g key={placed.id} {...group}>
      {upright ? (
        upright.legs.map((leg, index) => {
          const amps = flow?.legs[index] ?? 0;
          return (
            <g key={index}>
              <path className="splat-kit-leg" d={leg.path} />
              {/* Electrons go the other way to the current. */}
              {dots(ampsLevel(amps), amps >= 0 ? leg.path : leg.back)}
            </g>
          );
        })
      ) : (
        <>
          {placed.part === "wire" ? (
            <>
              <path
                className="splat-kit-wire"
                data-color={placed.pick}
                d={line.path}
              />
              <path className="splat-kit-wire-inside" d={line.path} />
            </>
          ) : (
            <path className="splat-kit-leg" d={line.path} />
          )}
          {/* Electrons go the other way to the current. */}
          {dots(
            flow?.level ?? "off",
            (flow?.amps ?? 0) >= 0 ? line.back : line.path,
          )}
        </>
      )}
    </g>
  );
  const body = (
    <g key={placed.id} {...group}>
      <g
        className="splat-kit-thing-body"
        transform={`translate(${middle.x} ${middle.y})`}
        {...press}
      >
        <circle
          className="splat-kit-thing-press"
          r={partReach(placed.part, placed.pick) * BODY_SCALE + 6}
        />
        <g
          // A fun part stands up, whichever way its legs lie.
          transform={`rotate(${upright || isFunShape(placed.part) ? 0 : line.turn}) scale(${BODY_SCALE})`}
        >
          <KitPartShape
            part={placed.part}
            pick={placed.pick}
            level={level}
            burnt={burnt}
            mirrored={upright?.mirrored}
            fun={fun}
          />
        </g>
        {word ? (
          <text
            className="splat-kit-thing-word"
            data-on={wordOn ? "" : undefined}
            y={partWordY(placed.part)}
          >
            {word}
          </text>
        ) : null}
      </g>
    </g>
  );
  return { under: null, lines, body };
}

/**
 * What is written under a placed resistor or capacitor on a board that
 * prints numbers: its ohms or its size. Nothing for any other part.
 */
export function partValueWord(placed: KitPlaced, numbers: boolean): string {
  if (!numbers) return "";
  if (placed.part !== "resistor" && placed.part !== "capacitor") return "";
  return (
    partPicks(placed.part, true).find((pick) => pick.id === placed.pick)
      ?.name ?? ""
  );
}
