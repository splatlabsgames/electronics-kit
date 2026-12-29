"use client";

import { useMemo, useReducer } from "react";
import { faRotateLeft } from "@fortawesome/free-solid-svg-icons";

import {
  CIRCUIT_LEVEL_WORDS,
  type CircuitBoard,
  type CircuitPartId,
  type CircuitState,
  boardSlots,
  boardThings,
  circuitFlip,
  circuitPart,
  circuitPut,
  circuitSays,
  circuitSolved,
  circuitStart,
  isCoil,
  magnetWords,
  runBoard,
  testPasses,
} from "../engine";

import { FrameButton, FrameProgress, WidgetFrame } from "@splatlabsgames/ui";
import { HOLDER_HALF, clipPlaces, layoutBoard } from "./layout";
import { BARE_PART_BOX, CircuitPartShape, PaperClips } from "./parts";
import { onOff, useToy, type ToyProps } from "../toy/use-toy";

const LETTERS = ["A", "B", "C", "D"];
/**
 * A table with more rows than this goes beside the drawing. A shorter one
 * goes under it, and leaves the drawing the whole width.
 */
const SHORT_TABLE = 4;
const TRAY_VIEW = `${BARE_PART_BOX.x} ${BARE_PART_BOX.y} ${BARE_PART_BOX.width} ${BARE_PART_BOX.height}`;

type ToyState = CircuitState & {
  /** The gap the tray is for: its slot. -1 when the board has no gap. */
  picked: number;
};

type ToyAction =
  { put: CircuitPartId | null } | { flip: number } | { pick: number } | "again";

function toyStart(board: CircuitBoard): ToyState {
  return {
    ...circuitStart(board),
    picked: boardSlots(board).findIndex(({ slot }) => "gap" in slot),
  };
}

function toyChange(
  board: CircuitBoard,
  state: ToyState,
  action: ToyAction,
): ToyState {
  if (action === "again") return toyStart(board);
  if ("pick" in action) return { ...state, picked: action.pick };
  if ("flip" in action)
    return { ...state, ...circuitFlip(board, state, action.flip) };
  return { ...state, ...circuitPut(board, state, state.picked, action.put) };
}

export type CircuitBuilderProps = ToyProps & {
  /** The loop, its gaps and its goal: `circuitBoard("build-the-loop")`. */
  board: CircuitBoard;
  /** What to do, in a line at its top. The board has one of its own. */
  about?: string;
};

/**
 * A battery, bulbs and switches in a loop. Each gap in the loop is filled from
 * a small tray of parts. Dots of electricity sit in every wire, and move when
 * the loop is whole. A coil in the loop is a magnet while they move, and picks
 * up the paper clips under it.
 */
export function CircuitBuilder({
  board,
  about,
  title = board.name,
  ...page
}: CircuitBuilderProps) {
  const [state, change] = useReducer(
    (was: ToyState, action: ToyAction) => toyChange(board, was, action),
    board,
    toyStart,
  );
  const placed = useMemo(() => boardSlots(board), [board]);
  const layout = useMemo(() => layoutBoard(board), [board]);
  const things = useMemo(() => boardThings(board), [board]);

  const run = runBoard(board, state);
  // Reached once, the goal stays reached, whatever is changed after.
  const done = state.reached;
  const solvedNow = circuitSolved(board, state);
  const toy = useToy({ ...page, hasGoal: true, done });

  const gaps = placed.flatMap(({ slot }, index) =>
    "gap" in slot ? [index] : [],
  );
  /** A gap's letter. With one gap it has none: it is "the gap". */
  const letterOf = (index: number) =>
    gaps.length > 1 ? (LETTERS[gaps.indexOf(index)] ?? "") : "";
  const gapName = (index: number) =>
    gaps.length > 1 ? `Gap ${letterOf(index)}` : "The gap";
  const fixedSwitches = placed.filter(({ slot }) => "switch" in slot).length;
  const switchName = (index: number) => {
    const { slot } = placed[index]!;
    if ("switch" in slot) return slot.switch;
    return gaps.length > 1 ? `Switch ${letterOf(index)}` : "Switch";
  };
  const pickedSlot = placed[state.picked]?.slot;
  const tray = pickedSlot && "gap" in pickedSlot ? pickedSlot.gap : [];

  const put = (part: CircuitPartId | null) => {
    change({ put: part });
    toy.used();
  };
  const flip = (index: number) => {
    change({ flip: index });
    toy.used();
  };
  const startAgain = () => {
    change("again");
    toy.rootRef.current?.focus();
  };

  const says = [
    ...run.loads.map(
      (load) => `${load.name}: ${CIRCUIT_LEVEL_WORDS[load.part][load.level]}.`,
    ),
    ...run.magnets.map((magnet) => `Magnet: ${magnetWords(magnet)}.`),
    circuitSays(run),
  ].join(" ");

  /** The words beside a slot in the drawing. */
  const wordsOf = (index: number) => {
    const { slot } = placed[index]!;
    const part = run.parts[index];
    if (part === null || part === undefined)
      return `Gap ${letterOf(index)}`.trim();
    if (part === "bulb" || part === "fan")
      return CIRCUIT_LEVEL_WORDS[part][run.flows[index]!];
    if (part === "switch")
      return "switch" in slot && fixedSwitches < 2 ? "" : switchName(index);
    if (isCoil(part)) {
      const magnet = run.magnets.find((each) => each.slot === index);
      if (!magnet?.on) return "Off";
      return magnet.clips ? `Holds ${magnet.clips}` : "Too weak";
    }
    return circuitPart(part).kind === "thing" ? circuitPart(part).name : "";
  };

  const table = board.goal.reach === "table";
  /** The table is of coils, and whether each picks up a paper clip. */
  const coils = things.some(isCoil);
  const held =
    run.magnets.find((magnet) => magnet.slot === layout.clips?.slot)?.clips ??
    0;

  return (
    <WidgetFrame
      title={title}
      kind="Science"
      {...toy.frame}
      label={`Circuit builder: ${title}. Fill the gaps and flip the switches, and watch what the electricity does.`}
      stageRatio={toy.narrow ? 0.6 : 1.1}
      minWidth={toy.narrow ? 4000 : 620}
      layoutKey={`${toy.narrow ? "narrow" : "wide"} ${board.id}`}
      bar={
        <>
          <FrameProgress>
            {table
              ? `${state.tried.length} of ${things.length} tested`
              : done
                ? "Goal reached"
                : board.goal.label}
          </FrameProgress>
          <FrameButton
            icon={faRotateLeft}
            title="Empty every gap and turn every switch off"
            onClick={startAgain}
          >
            Start again
          </FrameButton>
        </>
      }
    >
      <div
        className="splat-toy splat-toy-loop"
        data-narrow={toy.narrow ? "" : undefined}
        data-table={table && things.length > SHORT_TABLE ? "" : undefined}
      >
        <p className="splat-toy-about">{about || board.about}</p>
        {gaps.length > 1 || run.parts.includes("switch") ? (
          <div
            className="splat-toy-loop-controls"
            role="group"
            aria-label={gaps.length > 1 ? "Gaps and switches" : "Switches"}
          >
            {placed.map((_, index) => {
              const part = run.parts[index];
              const gap = gaps.length > 1 && gaps.includes(index);
              if (!gap && part !== "switch") return null;
              return (
                <span key={index} className="splat-toy-loop-control">
                  {gap ? (
                    <button
                      type="button"
                      className="splat-toy-gap-button"
                      aria-pressed={state.picked === index}
                      onClick={() => change({ pick: index })}
                    >
                      <span className="splat-toy-letter" aria-hidden="true">
                        {letterOf(index)}
                      </span>
                      <span className="splat-toy-hidden">
                        {gapName(index)}:{" "}
                      </span>
                      {part ? circuitPart(part).name : "Empty"}
                    </button>
                  ) : null}
                  {part === "switch" ? (
                    <button
                      type="button"
                      role="switch"
                      className="splat-toy-gate-switch splat-toy-loop-switch"
                      aria-checked={state.closed[index]}
                      aria-label={switchName(index)}
                      onClick={() => flip(index)}
                    >
                      <span
                        className="splat-toy-gate-switch-name"
                        aria-hidden="true"
                      >
                        {switchName(index)}
                      </span>
                      <span className="splat-toy-lever" aria-hidden="true">
                        <span className="splat-toy-knob" />
                      </span>
                      <span
                        className="splat-toy-gate-switch-state"
                        aria-hidden="true"
                      >
                        {onOff(state.closed[index]!)}
                      </span>
                    </button>
                  ) : null}
                </span>
              );
            })}
          </div>
        ) : null}
        <svg
          className="splat-toy-loop-drawing"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{ maxWidth: layout.width * 1.6 }}
          role="img"
          aria-label={`The loop. ${says}`}
        >
          {layout.wires.map((wire, index) => {
            const flow =
              wire.slot === null ? run.loop : (run.flows[wire.slot] ?? "off");
            return (
              <g
                key={index}
                data-hot={run.hot && flow !== "off" ? "" : undefined}
              >
                <path className="splat-toy-tube" d={wire.path} />
                <path className="splat-toy-tube-inside" d={wire.path} />
                <path
                  className="splat-toy-electrons"
                  data-flow={flow === "off" ? undefined : flow}
                  d={wire.path}
                />
              </g>
            );
          })}
          {layout.joins.map((join, index) => (
            <circle
              key={index}
              className="splat-toy-loop-join"
              cx={join.x}
              cy={join.y}
              r={7}
            />
          ))}
          {layout.slots.map((place, index) => {
            const part = run.parts[index] ?? null;
            const gap = gaps.includes(index);
            const flips = part === "switch";
            const words = wordsOf(index);
            return (
              <g key={index}>
                <g
                  className={gap || flips ? "splat-toy-pressable" : undefined}
                  transform={`translate(${place.x} ${place.y}) rotate(${place.turn})`}
                  onClick={
                    gap || flips
                      ? () => {
                          if (gap) change({ pick: index });
                          if (flips) flip(index);
                        }
                      : undefined
                  }
                >
                  <rect
                    className="splat-toy-holder"
                    data-gap={gap ? "" : undefined}
                    data-empty={part === null ? "" : undefined}
                    data-picked={
                      gap && gaps.length > 1 && state.picked === index
                        ? ""
                        : undefined
                    }
                    x={-HOLDER_HALF.along}
                    y={-HOLDER_HALF.across}
                    width={HOLDER_HALF.along * 2}
                    height={HOLDER_HALF.across * 2}
                    rx={12}
                  />
                  {part ? (
                    <CircuitPartShape
                      part={part}
                      flow={run.flows[index]}
                      on={state.closed[index]}
                    />
                  ) : null}
                </g>
                {part === null ? (
                  // An empty gap says what it is, in its own middle.
                  <text
                    className="splat-toy-gap-words"
                    x={place.x}
                    y={place.y + 5}
                  >
                    {words}
                  </text>
                ) : (
                  <>
                    {letterOf(index) ? (
                      <g className="splat-toy-gap-letter">
                        <circle
                          cx={place.corner.x}
                          cy={place.corner.y}
                          r={10}
                        />
                        <text x={place.corner.x} y={place.corner.y + 4.5}>
                          {letterOf(index)}
                        </text>
                      </g>
                    ) : null}
                    {words ? (
                      <text
                        className="splat-toy-part-words"
                        data-on={run.flows[index] !== "off" ? "" : undefined}
                        x={place.words.x}
                        y={place.words.y}
                        style={{ textAnchor: place.words.anchor }}
                      >
                        {words}
                      </text>
                    ) : null}
                  </>
                )}
              </g>
            );
          })}
          {layout.clips ? (
            <PaperClips
              room={layout.clips}
              places={clipPlaces(layout.clips, held)}
            />
          ) : null}
        </svg>
        {tray.length ? (
          <div
            className="splat-toy-tray"
            role="group"
            aria-label={`Parts for ${gapName(state.picked).toLowerCase()}`}
          >
            <p className="splat-toy-heading">{gapName(state.picked)} takes</p>
            <div className="splat-toy-tray-parts">
              {[null, ...tray].map((part) => (
                <button
                  key={part ?? "nothing"}
                  type="button"
                  className="splat-toy-tray-part"
                  aria-pressed={(run.parts[state.picked] ?? null) === part}
                  onClick={() => put(part)}
                >
                  <svg viewBox={TRAY_VIEW} aria-hidden="true">
                    {part ? (
                      <CircuitPartShape part={part} bare />
                    ) : (
                      // Nothing: an empty gap.
                      <rect
                        className="splat-toy-holder"
                        data-gap=""
                        data-empty=""
                        x={-30}
                        y={-17}
                        width={60}
                        height={34}
                        rx={9}
                      />
                    )}
                  </svg>
                  {part ? circuitPart(part).name : "Nothing"}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {table ? (
          <div className="splat-toy-truth">
            <p className="splat-toy-heading">
              {coils ? "What picks up paper clips?" : "What gets through?"}
            </p>
            <table
              aria-label={
                coils
                  ? "Which coils pick up paper clips"
                  : "Which things let electricity through"
              }
            >
              <thead>
                <tr>
                  <th scope="col">{coils ? "Coil" : "Thing"}</th>
                  <th scope="col" className="splat-toy-truth-lamp">
                    {coils ? "Picks up?" : "Gets through?"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {things.map((thing) => {
                  const tried = state.tried.includes(thing);
                  const now = run.parts.includes(thing);
                  const { name } = circuitPart(thing);
                  const passes = testPasses(thing);
                  return (
                    <tr
                      key={thing}
                      data-now={now ? "" : undefined}
                      aria-current={now ? "true" : undefined}
                    >
                      <td data-on="">{name}</td>
                      <td
                        className="splat-toy-truth-lamp"
                        data-on={tried && passes ? "" : undefined}
                      >
                        {tried ? (
                          passes ? (
                            "Yes"
                          ) : (
                            "No"
                          )
                        ) : (
                          <span aria-label="Not tried yet">?</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="splat-toy-ask" aria-live="polite">
          {says}{" "}
          {solvedNow ? <strong>{board.goal.done}</strong> : board.goal.says}
        </p>
      </div>
    </WidgetFrame>
  );
}
