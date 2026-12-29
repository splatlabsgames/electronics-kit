// The Circuit builder's parts, as little pictures: a battery, a bulb, a fan, a
// switch, and the things to test in a gap. Each is drawn round its own middle,
// lying along a level wire that comes in at the left of its holder and goes
// out at the right. A coil stands across its wire, and its nail hangs down out
// of the holder, over its paper clips.

import type { ReactNode } from "react";

import {
  CIRCUIT_COILS,
  type CircuitCoilId,
  type CircuitLevel,
  type CircuitPartId,
  isCoil,
} from "../engine";

import {
  CLIP_SIZE,
  HOLDER_HALF,
  NAIL_TIP,
  SHELF_HALF,
  type ClipPlace,
  type ClipRoom,
} from "./layout";

/** The little lines round a bulb that is on. None lie along its wire. */
const RAYS = [0, 45, 135, 180, 225, 315];
const BLADES = [0, 120, 240];

/**
 * How far from its middle each part's two ends are. A short wire joins
 * each end to the edge of the holder.
 */
const REACH: Record<CircuitPartId, number> = {
  wire: HOLDER_HALF.along,
  battery: 30,
  bulb: 17,
  fan: 19,
  switch: 18,
  coin: 14,
  key: 26,
  foil: 26,
  "paper-clip": 25,
  "pencil-lead": 28,
  eraser: 20,
  string: 28,
  "plastic-spoon": 28,
  "wooden-stick": 28,
  "glass-marble": 13,
  "coil-empty": 10,
  "coil-stick": 10,
  "coil-nail-10": 10,
  "coil-nail-30": 10,
};

/** The things to test. Each is held between two clips. */
const THINGS: Partial<Record<CircuitPartId, ReactNode>> = {
  coin: (
    <g className="splat-toy-thing-copper">
      <circle r={14} />
      <circle className="splat-toy-thing-line" r={9.5} />
    </g>
  ),
  key: (
    <g className="splat-toy-thing-silver">
      <path d="M-8 -2.5H26V2.5H22V8H18V2.5H14V6H10V2.5H-8Z" />
      <circle cx={-16} r={10} />
      <circle className="splat-toy-thing-hole" cx={-18} r={3.5} />
    </g>
  ),
  foil: (
    <g className="splat-toy-thing-silver">
      <path d="M-26 -7L-11 -12L3 -8L25 -12L27 6L11 11L-5 7L-24 11Z" />
      <path className="splat-toy-thing-line" d="M-11 -12L-5 7M3 -8L11 11" />
    </g>
  ),
  "paper-clip": (
    <path
      className="splat-toy-thing-bent"
      d="M25 -8H-16A8 8 0 0 0 -16 8H17A5.5 5.5 0 0 0 17 -3H-12"
    />
  ),
  "pencil-lead": (
    <rect
      className="splat-toy-thing-lead"
      x={-28}
      y={-2.5}
      width={56}
      height={5}
      rx={2}
    />
  ),
  eraser: (
    <g>
      <rect
        className="splat-toy-thing-pink"
        x={-20}
        y={-10}
        width={40}
        height={20}
        rx={4}
      />
      <rect
        className="splat-toy-thing-band"
        x={-9}
        y={-10}
        width={18}
        height={20}
      />
    </g>
  ),
  string: (
    <path
      className="splat-toy-thing-string"
      d="M-28 0Q-21 -11 -14 0T0 0T14 0T28 0"
    />
  ),
  "plastic-spoon": (
    <g className="splat-toy-thing-plastic">
      <rect x={-8} y={-2.5} width={36} height={5} rx={2.5} />
      <ellipse cx={-17} rx={11} ry={8} />
      <ellipse className="splat-toy-thing-line" cx={-17} rx={6.5} ry={4.5} />
    </g>
  ),
  "wooden-stick": (
    <g className="splat-toy-thing-wood">
      <rect x={-28} y={-6} width={56} height={12} rx={6} />
      <path className="splat-toy-thing-line" d="M-20 -1H4M-6 2.5H18" />
    </g>
  ),
  "glass-marble": (
    <g className="splat-toy-thing-glass">
      <circle r={13} />
      <path className="splat-toy-thing-line" d="M-7 5Q-2 -9 7 -4Q1 0 2 8" />
      <circle className="splat-toy-thing-shine" cx={-5} cy={-6} r={2.5} />
    </g>
  ),
};

function Bulb({ flow }: { flow: CircuitLevel }) {
  const bright = flow === "bright" || flow === "extra";
  return (
    <g className="splat-toy-bulb" data-level={flow}>
      {flow === "extra" ? (
        <circle className="splat-toy-bulb-halo" r={27} />
      ) : null}
      {bright
        ? RAYS.map((turn) => (
            <line
              key={turn}
              x1={0}
              y1={-21}
              x2={0}
              y2={flow === "extra" ? -31 : -27}
              transform={`rotate(${turn})`}
            />
          ))
        : null}
      <circle className="splat-toy-bulb-glass" r={17} />
      <path className="splat-toy-filament" d="M-10 4L-5 -5L0 4L5 -5L10 4" />
    </g>
  );
}

/**
 * A fan. The Circuit builder's turns by its level. The Electronics kit's
 * says how fast with `spin`, from -1 to 1: less than 0 turns the other way.
 */
export function Fan({ flow, spin }: { flow: CircuitLevel; spin?: number }) {
  const turning = spin === undefined ? flow : spin === 0 ? "off" : "bright";
  return (
    <g className="splat-toy-fan" data-level={turning}>
      <circle className="splat-toy-fan-ring" r={19} />
      <g
        className="splat-toy-fan-blades"
        style={
          spin
            ? {
                animationDuration: `${(0.35 / Math.abs(spin)).toFixed(2)}s`,
                animationDirection: spin < 0 ? "reverse" : "normal",
              }
            : undefined
        }
      >
        {BLADES.map((turn) => (
          <ellipse
            key={turn}
            cx={0}
            cy={-9.5}
            rx={5}
            ry={8.5}
            transform={`rotate(${turn})`}
          />
        ))}
      </g>
      <circle className="splat-toy-fan-hub" r={3.5} />
    </g>
  );
}

/** A battery. The electrons come out of its minus end, on the right. */
/** A battery, plus end on the left. The electronics kit draws it too. */
export function Battery() {
  return (
    <g className="splat-toy-battery">
      <rect
        className="splat-toy-battery-cap"
        x={-35}
        y={-6}
        width={7}
        height={12}
      />
      <rect
        className="splat-toy-battery-body"
        x={-30}
        y={-15}
        width={60}
        height={30}
        rx={5}
      />
      <path
        className="splat-toy-battery-end"
        d="M-25 -15H-12V15H-25A5 5 0 0 1 -30 10V-10A5 5 0 0 1 -25 -15Z"
      />
      <text x={-21} y={6}>
        +
      </text>
      <text x={17} y={6}>
        −
      </text>
    </g>
  );
}

/** A switch: a bar between two posts, down when on. The kit draws it too. */
export function Switch({ on }: { on: boolean }) {
  return (
    <g className="splat-toy-switch-part" data-on={on ? "" : undefined}>
      <line
        x1={-18}
        y1={0}
        x2={18}
        y2={0}
        transform={on ? undefined : "rotate(-34 -18 0)"}
      />
      <circle cx={-18} r={4.5} />
      <circle cx={18} r={4.5} />
    </g>
  );
}

/** How far apart the lines of a coil's wire are drawn. */
const TURN_STEP = 4;
/** The top of a nail's head, or of a stick. */
const NAIL_TOP = -22;
/** A paper clip, hanging down from its top end at (0, 0). */
const PAPER_CLIP = `M-4 2V${CLIP_SIZE.long - 4}A4 4 0 0 0 4 ${CLIP_SIZE.long - 4}V5A2.6 2.6 0 0 0 -1.2 5V${CLIP_SIZE.long - 7}`;

/**
 * A coil of wire, seen from the side, round what is inside it: a nail, a
 * wooden stick or nothing. A line of wire stands for about four turns.
 */
function Coil({ coil }: { coil: CircuitCoilId }) {
  const { turns, inside } = CIRCUIT_COILS[coil];
  const lines = Math.round(turns / 4);
  const first = (-(lines - 1) * TURN_STEP) / 2;
  const point = NAIL_TIP - 8;
  return (
    <g>
      {inside === "nail" ? (
        <path
          className="splat-toy-thing-silver"
          d={`M-7 ${NAIL_TOP}H7V${NAIL_TOP + 3}H2.5V${point}L0 ${NAIL_TIP}L-2.5 ${point}V${NAIL_TOP + 3}H-7Z`}
        />
      ) : null}
      {inside === "stick" ? (
        <rect
          className="splat-toy-thing-wood"
          x={-3}
          y={NAIL_TOP}
          width={6}
          height={NAIL_TIP - NAIL_TOP}
          rx={2}
        />
      ) : null}
      {Array.from({ length: lines }, (_, index) => {
        const y = first + index * TURN_STEP;
        return (
          <path
            key={index}
            className="splat-toy-coil-turn"
            d={`M-9 ${y + 1.5}L9 ${y - 1.5}`}
          />
        );
      })}
    </g>
  );
}

/**
 * A coil's paper clips, each where the layout puts it, and the shelf that
 * the ones it is not holding lie on.
 */
export function PaperClips({
  room,
  places,
}: {
  room: ClipRoom;
  places: readonly ClipPlace[];
}) {
  return (
    <g>
      <path
        className="splat-toy-clip-shelf"
        d={`M${room.tip.x - SHELF_HALF} ${room.shelf}H${room.tip.x + SHELF_HALF}`}
      />
      {places.map((place, index) => (
        <g
          key={index}
          className="splat-toy-paper-clip"
          style={{
            transform: `translate(${place.x}px, ${place.y}px) rotate(${place.turn}deg)`,
          }}
        >
          <path d={PAPER_CLIP} />
        </g>
      ))}
    </g>
  );
}

/** The box a part's picture fits in when it is drawn `bare`, in the tray. */
export const BARE_PART_BOX = { x: -38, y: -24, width: 76, height: 48 };

/** One part, round (0, 0), with the short wires that join it to its holder. */
export function CircuitPartShape({
  part,
  flow = "off",
  on = false,
  bare = false,
}: {
  part: CircuitPartId;
  /** How much electricity goes through it. */
  flow?: CircuitLevel;
  /** For a switch: whether it is on. */
  on?: boolean;
  /** The part alone, as it lies in the tray: no wires to a holder. */
  bare?: boolean;
}) {
  const reach = REACH[part];
  const thing = THINGS[part];
  const coil = isCoil(part) ? <Coil coil={part} /> : null;
  if (bare)
    return (
      <g>
        {/* A coil with its nail is too tall for the tray, so it is smaller. */}
        {coil ? <g transform="scale(0.7) translate(0 -12)">{coil}</g> : null}
        {part === "wire" ? (
          <path className="splat-toy-jumper" d="M-30 0H30" />
        ) : null}
        {part === "battery" ? <Battery /> : null}
        {part === "bulb" ? <Bulb flow="off" /> : null}
        {part === "fan" ? <Fan flow="off" /> : null}
        {part === "switch" ? <Switch on={false} /> : null}
        {thing}
      </g>
    );
  return (
    <g data-flow={flow === "off" ? undefined : ""}>
      {part === "wire" ? (
        <path className="splat-toy-jumper" d={`M${-reach} 0H${reach}`} />
      ) : (
        <path
          className="splat-toy-lead"
          d={`M${-HOLDER_HALF.along} 0H${-reach}M${reach} 0H${HOLDER_HALF.along}`}
        />
      )}
      {part === "battery" ? <Battery /> : null}
      {part === "bulb" ? <Bulb flow={flow} /> : null}
      {part === "fan" ? <Fan flow={flow} /> : null}
      {part === "switch" ? <Switch on={on} /> : null}
      {coil}
      {thing ? (
        <>
          {thing}
          <circle className="splat-toy-clip" cx={-reach} r={4} />
          <circle className="splat-toy-clip" cx={reach} r={4} />
        </>
      ) : null}
    </g>
  );
}
