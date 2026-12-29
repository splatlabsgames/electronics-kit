// The kit's parts, as little pictures. A part with legs is drawn round its own
// middle, lying along the line between its two legs, with its first leg on the
// left. A transistor stands up, with its three legs under it. What is built
// into the board is drawn between its ports. The battery and the switch are the
// Circuit builder's. A chip on the board is a box between its two rows of legs
// (drawn.tsx); here is its tile's picture, and each leg's name in a word.

import type { CSSProperties } from "react";

import {
  type CircuitLevel,
  KIT_RESISTOR_VALUES,
  type KitBuiltIn,
  type KitPartId,
} from "../engine";

import { Battery, Fan, Switch } from "../circuit/parts";
import {
  DISPLAY_END_STEP,
  DISPLAY_ENDS_Y,
  RELAY_ENDS,
  TOGGLE_ENDS,
} from "./layout";

/** Half the length of each size of resistor's body. */
const RESISTOR_HALF: Record<string, number> = {
  small: 10,
  medium: 14,
  big: 18,
};
/** Half the length of a resistor that says its ohms. */
const VALUE_HALF = 14;
/** Where a resistor's bands are, as shares of half its body. */
const BANDS = [-0.55, 0, 0.55];
/** The colors that stand for 0 to 9 in a real resistor's bands. */
const BAND_COLORS = [
  "black",
  "brown",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "violet",
  "gray",
  "white",
];
const LED_RADIUS = 10;
/** Half the length of each size of capacitor's body. */
const CAPACITOR_HALF: Record<string, number> = {
  tiny: 6,
  small: 8,
  medium: 11,
  big: 14,
};
const DIODE_HALF = 9;
/** A transistor's body: half its width, and how far its flat side is down. */
const TRANSISTOR_HALF = 12;
const TRANSISTOR_FLAT = 5;
/** A chip on its tile: half its length, for 8 legs and for 14. */
const CHIP_HALF = { timer: 13, gates: 20 } as const;

/**
 * The fun parts. Each stands
 * up, whichever way its legs lie. `reach` is how far its body goes from its
 * middle, `foot` how far down its word is written, and `tile` how much
 * smaller it is drawn on its drawer's tile.
 */
const FUN_SHAPES = {
  fan: { reach: 15, foot: 33, tile: 0.9 },
  sign: { reach: 24, foot: 31, tile: 0.9 },
  lamp: { reach: 17, foot: 46, tile: 0.52 },
  launcher: { reach: 17, foot: 40, tile: 0.62 },
} as const;
type FunPart = keyof typeof FUN_SHAPES;

export function isFunShape(part: KitPartId): part is FunPart {
  return part in FUN_SHAPES;
}

/** How far under a part's middle its word is written, on the board. */
export function partWordY(part: KitPartId): number {
  if (isFunShape(part)) return FUN_SHAPES[part].foot;
  // A resistor is thin, so its value sits close under it.
  return part === "resistor" ? 22 : 31;
}

/** What a fun part is doing, for its picture. */
export type KitFun = {
  /** How fast a fan turns: -1 to 1, by which way. */
  spin?: number;
  /** How warm a lava lamp is: 0 to 1. */
  warmth?: number;
  /** A rocket in the air: a number that is new for each launch. */
  flight?: number;
  /** A fuse that fizzled out: a number that is new for each time. */
  puff?: number;
};

/** What an LED sign shows that is a shape: drawn round (0, 0), 16 across. */
const SIGN_SHAPES: Record<string, string> = {
  star: "M0 -8L2.2 -2.6L8 -2.4L3.5 1.3L5 7L0 3.8L-5 7L-3.5 1.3L-8 -2.4L-2.2 -2.6Z",
  heart:
    "M0 7C-9 1 -8 -7 -3.5 -7C-1.5 -7 0 -5.5 0 -4C0 -5.5 1.5 -7 3.5 -7C8 -7 9 1 0 7Z",
  smiley:
    "M-8 0A8 8 0 1 0 8 0A8 8 0 1 0 -8 0ZM-4.5 -2.5A1.4 1.4 0 1 0 -1.7 -2.5A1.4 1.4 0 1 0 -4.5 -2.5ZM1.7 -2.5A1.4 1.4 0 1 0 4.5 -2.5A1.4 1.4 0 1 0 1.7 -2.5ZM-4.5 2Q0 6.5 4.5 2L3.4 1.2Q0 4.6 -3.4 1.2Z",
  arrow: "M-9 -2.5H2V-7L9 0L2 7V2.5H-9Z",
};
const SIGN_WORDS: Record<string, string> = { hi: "HI", wow: "WOW" };

/** An LED sign: a dark case, with its word or shape in lights. */
function Sign({
  pick,
  level,
  burnt,
}: {
  pick: string;
  level: CircuitLevel;
  burnt: boolean;
}) {
  const word = SIGN_WORDS[pick];
  return (
    <g
      className="splat-kit-sign"
      data-level={burnt ? undefined : level}
      data-burnt={burnt ? "" : undefined}
    >
      {level === "extra" && !burnt ? (
        <rect
          className="splat-kit-sign-halo"
          x={-29}
          y={-17}
          width={58}
          height={34}
          rx={9}
        />
      ) : null}
      <rect
        className="splat-kit-sign-case"
        x={-24}
        y={-12}
        width={48}
        height={24}
        rx={4}
      />
      {word ? (
        <text className="splat-kit-sign-lights" y={0.5}>
          {word}
        </text>
      ) : (
        // A shape is two paths in one, so its holes are left open.
        <path
          className="splat-kit-sign-lights"
          fillRule="evenodd"
          d={SIGN_SHAPES[pick] ?? SIGN_SHAPES.star}
        />
      )}
      {burnt ? (
        <path className="splat-kit-led-crack" d="M-6 -6L6 6M6 -6L-6 6" />
      ) : null}
      <text className="splat-kit-led-plus" x={-31} y={-9}>
        +
      </text>
    </g>
  );
}

/** Where a lava lamp's blobs rest, at the foot of its glass. */
const LAMP_BLOBS = [
  { x: -2.5, y: 5, r: 4.2 },
  { x: 3, y: 6.5, r: 3 },
  { x: 0, y: -1, r: 2.6 },
];

/**
 * A mini lava lamp: a glass on a foot, with blobs that rise and fall faster
 * the warmer it is. Cold, they lie at the bottom.
 */
function Lamp({ pick, warmth }: { pick: string; warmth: number }) {
  return (
    <g
      className="splat-kit-lamp"
      data-color={pick}
      data-warm={warmth > 0 ? "" : undefined}
      style={
        {
          "--splat-kit-lamp-warmth": warmth.toFixed(2),
          // A whole rise and fall: 9 seconds just warm, 2.5 at its warmest.
          "--splat-kit-lamp-beat": `${(9 - 6.5 * warmth).toFixed(1)}s`,
        } as CSSProperties
      }
    >
      <path
        className="splat-kit-lamp-glow"
        d="M-10 10L-6.5 -23Q0 -27 6.5 -23L10 10Z"
      />
      <path
        className="splat-kit-lamp-glass"
        d="M-10 10L-6.5 -23Q0 -27 6.5 -23L10 10Z"
      />
      {LAMP_BLOBS.map((blob, index) => (
        <circle
          key={index}
          className="splat-kit-lamp-blob"
          data-blob={index}
          cx={blob.x}
          cy={blob.y}
          r={blob.r}
        />
      ))}
      <path className="splat-kit-lamp-metal" d="M-5.5 -23H5.5L4 -29H-4Z" />
      <path className="splat-kit-lamp-metal" d="M-11.5 10H11.5L8.5 22H-8.5Z" />
    </g>
  );
}

/**
 * A mini rocket launcher: a pad with a rocket on it. A new `flight` sends
 * the rocket up and brings it back under its parachute, and a new `puff` is
 * a fuse that fizzled out.
 */
function Launcher({ flight, puff }: { flight?: number; puff?: number }) {
  return (
    <g className="splat-kit-launcher">
      <path className="splat-kit-launcher-rail" d="M11 15V-12" />
      <rect
        className="splat-kit-launcher-pad"
        x={-16}
        y={15}
        width={32}
        height={6}
        rx={2}
      />
      {puff !== undefined ? (
        <g key={`puff ${puff}`} className="splat-kit-rocket-puff">
          <circle cx={-5} cy={13} r={3.5} />
          <circle cx={3} cy={12} r={4.5} />
          <circle cx={8} cy={14} r={3} />
        </g>
      ) : null}
      {/* A new flight is a new rocket, so its flight starts from the pad. */}
      <g
        key={`flight ${flight ?? "none"}`}
        className="splat-kit-rocket"
        data-flying={flight === undefined ? undefined : ""}
      >
        <path
          className="splat-kit-rocket-chute"
          d="M-11 -30A11 9 0 0 1 11 -30ZM-11 -30L-2 -17M11 -30L2 -17M0 -30V-17"
        />
        <path className="splat-kit-rocket-flame" d="M-3 14Q0 27 3 14Z" />
        <path
          className="splat-kit-rocket-fin"
          d="M-4 5L-9 14L-4 12ZM4 5L9 14L4 12Z"
        />
        <rect
          className="splat-kit-rocket-body"
          x={-4}
          y={-8}
          width={8}
          height={22}
          rx={2.5}
        />
        <path className="splat-kit-rocket-nose" d="M-4 -6Q0 -21 4 -6Z" />
        <circle className="splat-kit-rocket-window" cy={0} r={2} />
      </g>
    </g>
  );
}

/**
 * What is written on a chip by each of its legs, in the legs' own order:
 * short enough to fit over one column of breadboard.
 */
export const CHIP_LEG_WORDS: Record<"timer" | "gates", readonly string[]> = {
  timer: ["−", "trig", "out", "reset", "ctrl", "thres", "disch", "+"],
  gates: [
    "1 in",
    "1 in",
    "1 out",
    "2 out",
    "2 in",
    "2 in",
    "−",
    "3 in",
    "3 in",
    "3 out",
    "4 out",
    "4 in",
    "4 in",
    "+",
  ],
};
/** A chip's name, as it is written on it. */
export const CHIP_NAMES: Record<"timer" | "gates", string> = {
  timer: "Timer",
  gates: "4 NAND gates",
};

/**
 * A resistor's three bands, as a real one has them: its ohms' first two
 * digits, then how many noughts follow. Null for one that says only its size.
 */
function resistorBands(pick: string): string[] | null {
  const value = KIT_RESISTOR_VALUES.find((each) => each.id === pick);
  if (!value) return null;
  const digits = String(value.ohms);
  return [
    BAND_COLORS[Number(digits[0])]!,
    BAND_COLORS[Number(digits[1] ?? 0)]!,
    BAND_COLORS[digits.length - 2]!,
  ];
}
/** How far a knob's pointer turns, from all the way down to all the way up. */
export const KNOB_SWEEP = 270;
/** How far from a knob's middle its dial is: the arc that shows how far up. */
const KNOB_DIAL = 22;

/** A point on a knob's dial: `up` is 0 (all the way down) to 1. */
function dialPoint(up: number): string {
  const turn = ((up - 0.5) * KNOB_SWEEP * Math.PI) / 180;
  const x = Math.sin(turn) * KNOB_DIAL;
  const y = -Math.cos(turn) * KNOB_DIAL;
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

/** A knob's dial from all the way down to `up`, as an SVG path. */
function dialPath(up: number): string {
  const big = up * KNOB_SWEEP > 180 ? 1 : 0;
  return `M${dialPoint(0)}A${KNOB_DIAL} ${KNOB_DIAL} 0 ${big} 1 ${dialPoint(up)}`;
}

/** How far from its middle a part's body ends, where its legs begin. */
export function partReach(part: KitPartId, pick: string): number {
  switch (part) {
    case "resistor":
      return RESISTOR_HALF[pick] ?? VALUE_HALF;
    case "led":
      return LED_RADIUS;
    case "capacitor":
      return CAPACITOR_HALF[pick] ?? CAPACITOR_HALF.small!;
    case "diode":
      return DIODE_HALF;
    case "transistor":
      return TRANSISTOR_HALF;
    case "timer":
    case "gates":
      return CHIP_HALF[part];
    case "wire":
      return 6;
    case "fan":
    case "sign":
    case "lamp":
    case "launcher":
      return FUN_SHAPES[part].reach;
  }
}

/** One part with legs, round (0, 0): its body only, with no legs. */
export function KitPartShape({
  part,
  pick,
  level = "off",
  burnt = false,
  mirrored = false,
  fun = {},
}: {
  part: KitPartId;
  /** Its size or color. */
  pick: string;
  /** How hard an LED shines. */
  level?: CircuitLevel;
  burnt?: boolean;
  /** A transistor whose legs run right to left. */
  mirrored?: boolean;
  /** What a fun part is doing. */
  fun?: KitFun;
}) {
  if (part === "fan")
    return (
      <g transform="scale(0.78)">
        <Fan flow="off" spin={fun.spin ?? 0} />
      </g>
    );
  if (part === "sign") return <Sign pick={pick} level={level} burnt={burnt} />;
  if (part === "lamp") return <Lamp pick={pick} warmth={fun.warmth ?? 0} />;
  if (part === "launcher")
    return <Launcher flight={fun.flight} puff={fun.puff} />;
  if (part === "wire")
    return (
      <rect
        className="splat-kit-wire-sleeve"
        data-color={pick}
        x={-6}
        y={-4.5}
        width={12}
        height={9}
        rx={3}
      />
    );
  if (part === "timer" || part === "gates") {
    const half = CHIP_HALF[part];
    const legs = Array.from(
      { length: part === "timer" ? 4 : 7 },
      (_, leg) =>
        -half + 4 + (leg * (half * 2 - 8)) / (part === "timer" ? 3 : 6),
    );
    return (
      <g className="splat-kit-chip">
        <path
          className="splat-kit-chip-leg"
          d={legs.map((x) => `M${x} -11V11`).join("")}
        />
        <rect x={-half} y={-7} width={half * 2} height={14} rx={2} />
        <circle className="splat-kit-chip-dot" cx={-half + 4} cy={3} r={1.5} />
      </g>
    );
  }
  if (part === "resistor") {
    const half = partReach(part, pick);
    const bands = resistorBands(pick);
    return (
      <g className="splat-kit-resistor">
        <rect x={-half} y={-6} width={half * 2} height={12} rx={5} />
        {BANDS.map((share, index) => (
          <line
            key={share}
            data-band={bands?.[index]}
            x1={share * half}
            y1={-6}
            x2={share * half}
            y2={6}
          />
        ))}
      </g>
    );
  }
  if (part === "capacitor") {
    const half = partReach(part, pick);
    return (
      <g className="splat-kit-capacitor">
        <rect x={-half} y={-8} width={half * 2} height={16} rx={3} />
        {/* The stripe down a real one's side marks its minus leg. */}
        <rect
          className="splat-kit-capacitor-stripe"
          x={half - 6}
          y={-8}
          width={4}
          height={16}
        />
        <text className="splat-kit-led-plus" x={-half - 7} y={-5}>
          +
        </text>
      </g>
    );
  }
  if (part === "diode")
    return (
      <g className="splat-kit-diode">
        <rect
          x={-DIODE_HALF}
          y={-5}
          width={DIODE_HALF * 2}
          height={10}
          rx={2}
        />
        {/* The band at one end marks its minus leg. */}
        <rect
          className="splat-kit-diode-band"
          x={DIODE_HALF - 6}
          y={-5}
          width={3}
          height={10}
        />
        <text className="splat-kit-led-plus" x={-DIODE_HALF - 7} y={-5}>
          +
        </text>
      </g>
    );
  if (part === "transistor") {
    // Its legs' first letters, in the order they leave its body.
    const letters = mirrored ? ["E", "B", "C"] : ["C", "B", "E"];
    return (
      <g className="splat-kit-transistor">
        <path
          d={`M${-TRANSISTOR_HALF} ${TRANSISTOR_FLAT}V-2A${TRANSISTOR_HALF} ${TRANSISTOR_HALF} 0 0 1 ${TRANSISTOR_HALF} -2V${TRANSISTOR_FLAT}Z`}
        />
        {letters.map((letter, index) => (
          <text key={letter} x={(index - 1) * 7} y={2}>
            {letter}
          </text>
        ))}
      </g>
    );
  }
  return (
    <g
      className="splat-kit-led"
      data-color={pick}
      data-level={burnt ? undefined : level}
      data-burnt={burnt ? "" : undefined}
    >
      {level === "extra" && !burnt ? (
        <circle className="splat-kit-led-halo" r={LED_RADIUS + 9} />
      ) : null}
      {/* Round, with a flat side by its minus leg, as a real one has. */}
      <path
        className="splat-kit-led-dome"
        d={`M6 -8A${LED_RADIUS} ${LED_RADIUS} 0 1 0 6 8Z`}
      />
      {burnt ? (
        <path className="splat-kit-led-crack" d="M-5 -5L4 5M4 -5L-5 5" />
      ) : null}
      <text className="splat-kit-led-plus" x={-LED_RADIUS - 7} y={-5}>
        +
      </text>
    </g>
  );
}

/** A part as its drawer's tile shows it: lying level, with short legs. */
export function KitTilePicture({
  part,
  pick,
}: {
  part: KitPartId;
  pick: string;
}) {
  const reach = partReach(part, pick);
  return (
    <svg
      className="splat-kit-tile-picture"
      viewBox="-26 -15 52 30"
      aria-hidden="true"
    >
      {part === "wire" ? (
        <>
          {/* A white wire shows on the pale tile by its dark edge. */}
          <path className="splat-kit-wire-edge" d="M-22 -3Q0 12 22 -3" />
          <path
            className="splat-kit-wire"
            data-color={pick}
            d="M-22 -3Q0 12 22 -3"
          />
        </>
      ) : part === "transistor" ? (
        <g transform="translate(0 -4)">
          <path className="splat-kit-leg" d="M-7 5V17M0 5V17M7 5V17" />
          <KitPartShape part={part} pick={pick} />
        </g>
      ) : part === "timer" || part === "gates" ? (
        <KitPartShape part={part} pick={pick} />
      ) : isFunShape(part) ? (
        // A fun part stands up, as it does on the board, and is working.
        <g
          transform={`translate(0 ${part === "lamp" ? 2 : part === "launcher" ? -1 : 0}) scale(${FUN_SHAPES[part].tile})`}
        >
          <KitPartShape
            part={part}
            pick={pick}
            level="bright"
            fun={{ warmth: 0.6 }}
          />
        </g>
      ) : (
        <>
          <path
            className="splat-kit-leg"
            d={`M-23 0H${-reach}M${reach} 0H23`}
          />
          <KitPartShape part={part} pick={pick} level="bright" />
        </>
      )}
    </svg>
  );
}

/** One cell of a battery that is drawn as its cells in a row. */
export function KitBatteryCell() {
  return (
    <g transform="scale(1.1)">
      <Battery />
    </g>
  );
}

/** What is built into the board, round (0, 0), between its two ports. */
export function KitBuiltInShape({
  part,
  up = 1,
  on = false,
  reads = 0,
  shows = null,
}: {
  part: KitBuiltIn;
  /**
   * How far a knob is turned up, or how much light is on a light sensor: 0
   * to 1.
   */
  up?: number;
  /**
   * A switch that is on, a push button that is down, a buzzer or a speaker
   * that sounds, a two-way switch that is up, a relay that has pulled in.
   */
  on?: boolean;
  /** What a meter reads, in volts. */
  reads?: number;
  /** The number a number display shows. Null is dark. */
  shows?: number | null;
}) {
  if (part.kind === "battery")
    return (
      <g transform="scale(1.7)">
        <Battery />
      </g>
    );
  if (part.kind === "buzzer")
    return (
      <g className="splat-kit-buzzer-part" data-on={on ? "" : undefined}>
        <circle r={17} />
        <circle className="splat-kit-buzzer-hole" r={4} />
        {on ? <path d="M-8 -22Q0 -27 8 -22M-13 -27Q0 -36 13 -27" /> : null}
      </g>
    );
  if (part.kind === "speaker")
    return (
      <g className="splat-kit-speaker-part" data-on={on ? "" : undefined}>
        <rect x={-10} y={-8} width={9} height={16} rx={2} />
        <path d="M-1 -8L11 -17V17L-1 8Z" />
        {on ? (
          <path
            className="splat-kit-sound-waves"
            d="M16 -7Q20 0 16 7M21 -12Q28 0 21 12"
          />
        ) : null}
      </g>
    );
  if (part.kind === "toggle") {
    const { up, mid, down } = TOGGLE_ENDS;
    const to = on ? up : down;
    return (
      <g className="splat-kit-toggle-part">
        <path
          className="splat-kit-trace"
          d={`M${mid.x} 0H-18M18 ${up.y}H${up.x}M18 ${down.y}H${down.x}`}
        />
        <circle cx={18} cy={up.y} r={3.5} />
        <circle cx={18} cy={down.y} r={3.5} />
        <line x1={-18} y1={0} x2={18} y2={to.y} />
        <circle cx={-18} cy={0} r={4.5} />
      </g>
    );
  }
  if (part.kind === "relay") {
    const { coil1, coil2, off, on: onEnd } = RELAY_ENDS;
    const to = on ? onEnd : off;
    return (
      <g className="splat-kit-toggle-part" data-on={on ? "" : undefined}>
        <path
          className="splat-kit-trace"
          d={`M${coil1.x} ${coil1.y}H-46V-14M${coil2.x} ${coil2.y}H-46V14M0 0H24M58 ${off.y}H${off.x}M58 ${onEnd.y}H${onEnd.x}`}
        />
        {/* The coil, and what it pulls the switch with. */}
        <rect
          className="splat-kit-relay-coil"
          x={-56}
          y={-14}
          width={20}
          height={28}
          rx={4}
        />
        <path
          className="splat-kit-relay-turns"
          d="M-56 -7H-36M-56 0H-36M-56 7H-36"
        />
        <path
          className="splat-kit-relay-pull"
          d={`M-34 0L${on ? 38 : 34} ${on ? 9 : -9}`}
        />
        <circle cx={58} cy={off.y} r={3.5} />
        <circle cx={58} cy={onEnd.y} r={3.5} />
        <line x1={24} y1={0} x2={58} y2={to.y} />
        <circle cx={24} cy={0} r={4.5} />
      </g>
    );
  }
  if (part.kind === "display") {
    const half = DISPLAY_END_STEP * 2.5;
    return (
      <g
        className="splat-kit-display-part"
        data-on={shows === null ? undefined : ""}
      >
        <path
          className="splat-kit-trace"
          d={Array.from(
            { length: 6 },
            (_, end) =>
              `M${(end - 2.5) * DISPLAY_END_STEP} ${DISPLAY_ENDS_Y}V12`,
          ).join("")}
        />
        <rect x={-half - 14} y={-34} width={half * 2 + 28} height={48} rx={6} />
        <rect
          className="splat-kit-meter-glass"
          x={-36}
          y={-29}
          width={72}
          height={38}
          rx={4}
        />
        <text y={-9}>{shows === null ? "" : shows}</text>
      </g>
    );
  }
  if (part.kind === "meter")
    return (
      <g className="splat-kit-meter-part">
        <rect x={-28} y={-17} width={56} height={34} rx={5} />
        <rect
          className="splat-kit-meter-glass"
          x={-23}
          y={-12}
          width={46}
          height={18}
          rx={3}
        />
        {/* A reading too small to show has no minus sign. */}
        <text
          y={2}
        >{`${(Math.abs(reads) < 0.05 ? 0 : reads).toFixed(1)} V`}</text>
        <circle className="splat-kit-meter-red" cx={-21} cy={11.5} r={2.5} />
        <circle className="splat-kit-meter-black" cx={21} cy={11.5} r={2.5} />
      </g>
    );
  if (part.kind === "light")
    return (
      <g
        className="splat-kit-knob-part splat-kit-light-part"
        style={{ ["--splat-kit-shine" as string]: `${Math.round(up * 100)}%` }}
      >
        <path className="splat-kit-knob-dial" d={dialPath(1)} />
        {up > 0 ? (
          <path className="splat-kit-knob-dial" data-up="" d={dialPath(up)} />
        ) : null}
        <circle r={16} />
        {/* The wiggly track on the face of a real light sensor. */}
        <path d="M-9 6H-5V-6H-1V6H3V-6H7V6H10" />
      </g>
    );
  if (part.kind === "switch")
    return (
      <g transform="scale(1.25)">
        <Switch on={on} />
      </g>
    );
  if (part.kind === "knob")
    return (
      <g className="splat-kit-knob-part">
        <path className="splat-kit-knob-dial" d={dialPath(1)} />
        {up > 0 ? (
          <path className="splat-kit-knob-dial" data-up="" d={dialPath(up)} />
        ) : null}
        <circle r={16} />
        <line
          y1={-4}
          y2={-13}
          transform={`rotate(${(up - 0.5) * KNOB_SWEEP})`}
        />
      </g>
    );
  return (
    <g className="splat-kit-button-part" data-on={on ? "" : undefined}>
      <rect x={-20} y={-3} width={40} height={14} rx={4} />
      <rect
        className="splat-kit-button-cap"
        x={-13}
        y={on ? -8 : -15}
        width={26}
        height={12}
        rx={4}
      />
    </g>
  );
}
