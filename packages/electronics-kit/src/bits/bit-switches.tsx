"use client";

import { useReducer } from "react";
import {
  faCheck,
  faForward,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { MAX_BITS, bitWorths, bitsSum, bitsValue, letterOf } from "../engine";

import { FrameButton, FrameProgress, WidgetFrame } from "@splatlabsgames/ui";
import { useToy, type ToyProps } from "../toy/use-toy";

type BitsState = {
  switches: boolean[];
  /** Which target is up. Past the last, the round is finished. */
  at: number;
  /** The target that is up has been made, whatever is flipped after. */
  hit: boolean;
};

type BitsAction = { flip: number } | "next" | "again";

/** How many switches there are, and what is asked for. */
type Round = { bits: number; targets: readonly number[] };

function bitsStart(round: Round): BitsState {
  return {
    switches: bitWorths(round.bits).map(() => false),
    at: 0,
    hit: false,
  };
}

function bitsChange(
  round: Round,
  state: BitsState,
  action: BitsAction,
): BitsState {
  if (action === "again") return bitsStart(round);
  if (action === "next") {
    const coming = round.targets[state.at + 1];
    return {
      // The next number starts from every switch off, unless that is it.
      switches:
        coming !== undefined && coming !== 0
          ? state.switches.map(() => false)
          : state.switches,
      at: state.at + 1,
      hit: false,
    };
  }
  const switches = state.switches.map((was, each) =>
    each === action.flip ? !was : was,
  );
  return {
    ...state,
    switches,
    hit: state.hit || bitsValue(switches) === round.targets[state.at],
  };
}

/** A letter as a child reads it: a space has nothing to show. */
function letterName(letter: string) {
  return letter === " " ? "a space" : letter;
}

export type BitSwitchesProps = ToyProps & {
  /** How many switches: 1 to 8. */
  bits?: number;
  /** `letter` also shows the letter the number stands for. */
  show?: "number" | "letter";
  /** The numbers to make, one after another. None is free play. */
  targets?: readonly number[];
  /** What to do, in a line at its top. */
  about?: string;
};

const NO_TARGETS: readonly number[] = [];

/**
 * A row of switches, each worth twice the one on its right. The ones that are
 * on add up to a number: how a computer counts.
 */
export function BitSwitches({
  bits = MAX_BITS,
  show = "number",
  targets = NO_TARGETS,
  about,
  title = "Bit switches",
  ...page
}: BitSwitchesProps) {
  const letters = show === "letter";
  const worths = bitWorths(bits);
  const [{ switches, at, hit }, change] = useReducer(
    (state: BitsState, action: BitsAction) =>
      bitsChange({ bits, targets }, state, action),
    { bits, targets },
    bitsStart,
  );
  const hasGoal = targets.length > 0;
  const finished = hasGoal && at >= targets.length;
  const toy = useToy({ ...page, hasGoal, done: finished });

  const value = bitsValue(switches);
  const letter = letterOf(value);
  const target = finished ? undefined : targets[at];
  const targetLetter =
    letters && target !== undefined ? letterOf(target) : null;
  const on = switches.filter(Boolean).length;
  const last = at + 1 >= targets.length;

  const flip = (index: number) => {
    change({ flip: index });
    toy.used();
  };

  const next = () => change("next");

  const startAgain = () => {
    change("again");
    toy.rootRef.current?.focus();
  };

  const asked =
    target === undefined
      ? null
      : targetLetter
        ? `Make the letter ${letterName(targetLetter)}. Its number is ${target}.`
        : `Make ${target}.`;

  return (
    <WidgetFrame
      title={title}
      kind="Computers"
      {...toy.frame}
      label={`Bit switches. ${bits} ${bits === 1 ? "switch" : "switches"}. Turn them on and off to make a number.`}
      stageRatio={toy.narrow ? 0.9 : 2}
      minWidth={toy.narrow ? 4000 : 620}
      layoutKey={`${toy.narrow ? "narrow" : "wide"} ${hasGoal} ${letters}`}
      bar={
        <>
          <FrameProgress>
            {hasGoal
              ? `${Math.min(at + 1, targets.length)} of ${targets.length}`
              : `${bits} ${bits === 1 ? "bit" : "bits"}`}
          </FrameProgress>
          {hasGoal ? (
            <FrameButton
              icon={faForward}
              title="Go on to the next one"
              disabled={!hit || finished}
              onClick={next}
            >
              {last ? "Finish" : "Next"}
            </FrameButton>
          ) : null}
          <FrameButton
            icon={faRotateLeft}
            title="Turn every switch off and start again"
            onClick={startAgain}
          >
            Start again
          </FrameButton>
        </>
      }
    >
      <div className="splat-toy" data-narrow={toy.narrow ? "" : undefined}>
        {about ? <p className="splat-toy-about">{about}</p> : null}
        {hasGoal ? (
          <ol
            className="splat-toy-targets"
            aria-label={letters ? "Letters to make" : "Numbers to make"}
          >
            {targets.map((each, index) => {
              const shown = letters ? letterOf(each) : null;
              return (
                <li
                  key={each}
                  data-done={
                    index < at || (index === at && hit) ? "" : undefined
                  }
                  data-now={index === at ? "" : undefined}
                  aria-current={index === at ? "step" : undefined}
                >
                  {index < at || (index === at && hit) ? (
                    <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                  ) : null}
                  {shown && shown !== " " ? shown : each}
                  {index < at || (index === at && hit) ? (
                    <span className="splat-toy-hidden"> made</span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}
        <p className="splat-toy-ask" aria-live="polite">
          {finished ? (
            <strong>
              {letters ? "You made every letter!" : "You made every number!"}
            </strong>
          ) : hit ? (
            <strong>
              {targetLetter
                ? `Yes! ${target} is the letter ${letterName(targetLetter)}.`
                : `Yes! You made ${target}.`}{" "}
              Press {last ? "Finish" : "Next"}.
            </strong>
          ) : (
            (asked ?? "Turn switches on. Each one adds what it is worth.")
          )}
        </p>
        <div
          className="splat-toy-bits"
          role="group"
          aria-label="The switches"
          style={{ ["--splat-toy-count" as string]: bits }}
        >
          {worths.map((worth, index) => (
            <button
              key={worth}
              type="button"
              role="switch"
              className="splat-toy-bit"
              aria-checked={switches[index]}
              aria-label={`Switch worth ${worth}`}
              disabled={finished}
              onClick={() => flip(index)}
            >
              <span className="splat-toy-bit-worth" aria-hidden="true">
                {worth}
              </span>
              <span className="splat-toy-lever" aria-hidden="true">
                <span className="splat-toy-knob" />
              </span>
              <span className="splat-toy-bit-digit" aria-hidden="true">
                {switches[index] ? 1 : 0}
              </span>
            </button>
          ))}
        </div>
        <div className="splat-toy-readouts">
          <p className="splat-toy-sum" aria-live="polite">
            {on === 0
              ? "Every switch is off. That makes 0."
              : on === 1
                ? `One switch is on. That makes ${value}.`
                : bitsSum(switches)}
          </p>
          <div className="splat-toy-readout">
            <span>Number</span>
            <strong>{value}</strong>
          </div>
          {letters ? (
            <div className="splat-toy-readout" aria-live="polite">
              <span>Letter</span>
              <strong data-empty={letter && letter !== " " ? undefined : ""}>
                {letter === " " ? "space" : (letter ?? "none")}
              </strong>
            </div>
          ) : null}
        </div>
      </div>
    </WidgetFrame>
  );
}
