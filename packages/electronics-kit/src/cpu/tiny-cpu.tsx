"use client";

import { useEffect, useRef, useState } from "react";
import {
  faForwardStep,
  faPause,
  faPlay,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";

import {
  CPU_BOX_MAX,
  CPU_OPS,
  CPU_OP_NAMES,
  type CpuInstruction,
  type CpuOp,
  type CpuProgram,
  type CpuState,
  type CpuStep,
  cpuBoxValue,
  cpuInstruction,
  cpuOpUsesBox,
  cpuRun,
  cpuSolved,
  cpuStart,
  cpuStep,
  instructionWords,
} from "../engine";

import {
  FrameButton,
  FrameProgress,
  WidgetFrame,
  motionIsReduced,
} from "@splatlabsgames/ui";
import { useToy, type ToyProps } from "../toy/use-toy";

/** A whole run takes about this long to watch, however many steps it is. */
const RUN_TIME = 12000;
const FASTEST_STEP = 60;
const SLOWEST_STEP = 500;
/** A program that never stops is watched for this many steps, this fast. */
const ENDLESS_STEPS = 40;
const ENDLESS_STEP = 150;

/** How a run ended. */
type Ending = "stopped" | "solved" | "missed" | "endless";

export type TinyCpuProps = ToyProps & {
  /** The program, its memory and its puzzle: `cpuProgram("add-two-numbers")`. */
  program: CpuProgram;
  /** What to do, in a line at its top. The program has one of its own. */
  about?: string;
};

/**
 * A tiny pretend CPU: a short program, the CPU's working box and a few memory
 * boxes. Step does one line and says what happened. In a puzzle, some boxes
 * or lines can be changed, so that a box ends up holding a number.
 */
export function TinyCpu({
  program,
  about,
  title = program.name,
  ...page
}: TinyCpuProps) {
  const puzzle = program.puzzle;
  /** What is in the memory boxes at the start: the student's, in a puzzle. */
  const [boxes, setBoxes] = useState<number[]>(() => [...program.boxes]);
  const [lines, setLines] = useState<CpuInstruction[]>(() => [
    ...program.lines,
  ]);
  const [state, setState] = useState<CpuState>(() => cpuStart(program.boxes));
  /** The step just done: what it said, and what it changed. */
  const [last, setLast] = useState<CpuStep | null>(null);
  /** The line the step just done was on. */
  const [lastLine, setLastLine] = useState<number | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [running, setRunning] = useState(false);
  /** The puzzle has been solved, whatever is changed after. */
  const [solved, setSolved] = useState(false);
  const timerRef = useRef<number | null>(null);
  const toy = useToy({ ...page, hasGoal: Boolean(puzzle), done: solved });

  const stopTimer = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };
  // A run that is still going when the page moves on is stopped.
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    },
    [],
  );

  /** Shows a step that has been done, and ends the run if it stopped. */
  const show = (step: CpuStep, wasOn: number) => {
    setState(step.state);
    setLast(step);
    setLastLine(wasOn);
    if (!step.state.stopped) return;
    if (!puzzle) setEnding("stopped");
    else if (cpuSolved(program, step.state)) {
      setEnding("solved");
      setSolved(true);
    } else setEnding("missed");
  };

  /** Back to line 1, with these boxes and lines. */
  const restart = (
    withBoxes: readonly number[] = boxes,
    withLines: readonly CpuInstruction[] = lines,
  ) => {
    stopTimer();
    setRunning(false);
    setBoxes([...withBoxes]);
    setLines([...withLines]);
    setState(cpuStart(withBoxes));
    setLast(null);
    setLastLine(null);
    setEnding(null);
  };

  const step = () => {
    if (state.stopped || running) return;
    toy.used();
    show(cpuStep(lines, state), state.line);
  };

  const pause = () => {
    stopTimer();
    setRunning(false);
  };

  const run = () => {
    if (state.stopped || running) return;
    toy.used();
    const whole = cpuRun(lines, state);
    const steps = whole.endless
      ? whole.steps.slice(0, ENDLESS_STEPS)
      : whole.steps;
    if (!steps.length) return;
    const finish = () => {
      if (!whole.endless) return;
      setEnding("endless");
    };
    // Calm, or a device that asks for less motion: no watching, the end at
    // once.
    if (motionIsReduced()) {
      const final = steps[steps.length - 1]!;
      const before = steps[steps.length - 2]?.state ?? state;
      show(final, before.line);
      finish();
      return;
    }
    let index = 0;
    let before = state;
    setRunning(true);
    timerRef.current = window.setInterval(
      () => {
        const next = steps[index]!;
        show(next, before.line);
        before = next.state;
        index += 1;
        if (index < steps.length) return;
        stopTimer();
        setRunning(false);
        finish();
      },
      whole.endless
        ? ENDLESS_STEP
        : Math.min(
            SLOWEST_STEP,
            Math.max(FASTEST_STEP, RUN_TIME / steps.length),
          ),
    );
  };

  const changeBox = (box: number, written: string) => {
    const value = cpuBoxValue(Number(written.replace(/\D/g, "") || "0"));
    restart(boxes.map((was, index) => (index === box - 1 ? value : was)));
  };

  const changeLine = (line: number, op: CpuOp, n: number) => {
    const changed = cpuInstruction(op, n, { boxes, lines });
    restart(
      boxes,
      lines.map((was, index) => (index === line - 1 ? changed : was)),
    );
  };

  const canChangeBox = (box: number) => Boolean(puzzle?.boxes?.includes(box));
  const canChangeLine = (line: number) =>
    Boolean(puzzle?.lines?.includes(line));
  const goal = puzzle?.goal;
  const got = goal ? (state.boxes[goal.box - 1] ?? 0) : 0;

  const said =
    ending === "solved" ? (
      <strong>
        Box {goal!.box} holds {goal!.value}. You did it!
      </strong>
    ) : ending === "missed" ? (
      <>
        It stopped with {got} in box {goal!.box}. It should be {goal!.value}.
        Change it and try again.
      </>
    ) : ending === "endless" ? (
      <>
        It is going round and round, with no end in sight. So we stopped it for
        you.{puzzle ? " Change it and try again." : " Press Reset."}
      </>
    ) : last ? (
      last.said
    ) : (
      "Press Step to do one line, or Run to do them all."
    );

  return (
    <WidgetFrame
      title={title}
      kind="Computers"
      {...toy.frame}
      label={`Tiny CPU: ${title}. Press Step to do one line of the program, or Run to do them all.`}
      stageRatio={toy.narrow ? 0.55 : 1.55}
      minWidth={toy.narrow ? 4000 : 620}
      layoutKey={`${toy.narrow ? "narrow" : "wide"} ${program.id}`}
      bar={
        <>
          <FrameProgress>
            {state.steps === 1 ? "1 step" : `${state.steps} steps`}
          </FrameProgress>
          <FrameButton
            icon={faForwardStep}
            title="Do the next line"
            disabled={state.stopped || running || ending === "endless"}
            onClick={step}
          >
            Step
          </FrameButton>
          {running ? (
            <FrameButton
              icon={faPause}
              title="Stop where it is, for a look"
              onClick={pause}
            >
              Pause
            </FrameButton>
          ) : (
            <FrameButton
              icon={faPlay}
              title="Do every line, one after another"
              disabled={state.stopped || ending === "endless"}
              onClick={run}
            >
              Run
            </FrameButton>
          )}
          <FrameButton
            icon={faRotateLeft}
            title="Go back to line 1"
            onClick={() => {
              restart();
              toy.rootRef.current?.focus();
            }}
          >
            Reset
          </FrameButton>
        </>
      }
    >
      <div
        className="splat-toy splat-toy-cpu"
        data-narrow={toy.narrow ? "" : undefined}
      >
        <p className="splat-toy-about">
          {about || puzzle?.says || program.about}
        </p>
        <section className="splat-toy-program" aria-label="The program">
          <p className="splat-toy-heading">Program</p>
          <ol>
            {lines.map((instruction, index) => {
              const line = index + 1;
              const next = !state.stopped && state.line === line;
              return (
                <li
                  key={line}
                  data-next={next ? "" : undefined}
                  data-done={lastLine === line && !next ? "" : undefined}
                  aria-current={next ? "step" : undefined}
                >
                  <span className="splat-toy-line-number">
                    <span className="splat-toy-hidden">Line </span>
                    {line}
                  </span>
                  {canChangeLine(line) ? (
                    <span className="splat-toy-line-edit">
                      <select
                        aria-label={`Line ${line}: what it does`}
                        value={instruction.op}
                        disabled={running}
                        onChange={(event) =>
                          changeLine(
                            line,
                            event.target.value as CpuOp,
                            instruction.n,
                          )
                        }
                      >
                        {CPU_OPS.map((op) => (
                          <option key={op} value={op}>
                            {CPU_OP_NAMES[op]}
                          </option>
                        ))}
                      </select>
                      {instruction.op === "stop" ? null : (
                        <select
                          aria-label={
                            cpuOpUsesBox(instruction.op)
                              ? `Line ${line}: which box`
                              : `Line ${line}: which line to jump to`
                          }
                          value={instruction.n}
                          disabled={running}
                          onChange={(event) =>
                            changeLine(
                              line,
                              instruction.op,
                              Number(event.target.value),
                            )
                          }
                        >
                          {Array.from(
                            {
                              length: cpuOpUsesBox(instruction.op)
                                ? boxes.length
                                : lines.length,
                            },
                            (_, each) => (
                              <option key={each} value={each + 1}>
                                {each + 1}
                              </option>
                            ),
                          )}
                        </select>
                      )}
                    </span>
                  ) : (
                    <span className="splat-toy-line-words">
                      {instructionWords(instruction)}
                    </span>
                  )}
                  {next ? (
                    <span className="splat-toy-next-mark">Next</span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
        <section
          className="splat-toy-machine"
          aria-label="The CPU and its memory"
        >
          <div className="splat-toy-working">
            <p className="splat-toy-heading">Working box</p>
            <strong>{state.working}</strong>
            <span>The CPU&apos;s own</span>
          </div>
          <div className="splat-toy-memory">
            <p className="splat-toy-heading">Memory</p>
            <ul>
              {state.boxes.map((value, index) => {
                const box = index + 1;
                return (
                  <li
                    key={box}
                    data-changed={last?.changedBox === box ? "" : undefined}
                    data-goal={goal?.box === box ? "" : undefined}
                    data-solved={
                      goal?.box === box && ending === "solved" ? "" : undefined
                    }
                  >
                    <span>Box {box}</span>
                    {canChangeBox(box) ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={3}
                        aria-label={`Box ${box}: a number from 0 to ${CPU_BOX_MAX}`}
                        value={String(value)}
                        disabled={running}
                        onChange={(event) => changeBox(box, event.target.value)}
                      />
                    ) : (
                      <strong>{value}</strong>
                    )}
                  </li>
                );
              })}
            </ul>
            {goal ? (
              <p className="splat-toy-goal">
                Goal: it stops with {goal.value} in box {goal.box}.
              </p>
            ) : null}
          </div>
        </section>
        <p className="splat-toy-ask" aria-live={running ? "off" : "polite"}>
          {said}
        </p>
      </div>
    </WidgetFrame>
  );
}
