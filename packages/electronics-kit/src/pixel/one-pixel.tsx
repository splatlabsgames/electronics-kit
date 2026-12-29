"use client";

import { useReducer } from "react";
import {
  faCheck,
  faForward,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import {
  PIXEL_CHANNELS,
  PIXEL_COLORS,
  PIXEL_MAX,
  type PixelTarget,
  type Rgb,
  pixelHint,
  pixelMatches,
  rgbHex,
} from "../engine";

import { FrameButton, FrameProgress, WidgetFrame } from "@splatlabsgames/ui";
import { useToy, type ToyProps } from "../toy/use-toy";

const CHANNEL_NAMES = ["Red", "Green", "Blue"] as const;
const OFF: Rgb = [0, 0, 0];
/** In free play, a mix this close to a color we name is called by it. */
const NAMED_SLACK = 24;

type PixelState = {
  rgb: Rgb;
  /** Which target is up. Past the last, the round is finished. */
  at: number;
  /** The target that is up has been matched, whatever is slid after. */
  hit: boolean;
  /** How many of the targets gone by were matched. */
  matched: number;
};

type PixelAction = { channel: number; value: number } | "next" | "again";

const PIXEL_START: PixelState = { rgb: OFF, at: 0, hit: false, matched: 0 };

function pixelChange(
  targets: readonly PixelTarget[],
  state: PixelState,
  action: PixelAction,
): PixelState {
  if (action === "again") return PIXEL_START;
  if (action === "next") {
    const coming = targets[state.at + 1];
    return {
      // A color that is matched already would be no puzzle: every light
      // moves as far from it as it can.
      rgb:
        coming && pixelMatches(coming.rgb, state.rgb)
          ? [
              coming.rgb[0] < 128 ? PIXEL_MAX : 0,
              coming.rgb[1] < 128 ? PIXEL_MAX : 0,
              coming.rgb[2] < 128 ? PIXEL_MAX : 0,
            ]
          : state.rgb,
      at: state.at + 1,
      hit: false,
      matched: state.matched + (state.hit ? 1 : 0),
    };
  }
  const rgb: Rgb = [
    action.channel === 0 ? action.value : state.rgb[0],
    action.channel === 1 ? action.value : state.rgb[1],
    action.channel === 2 ? action.value : state.rgb[2],
  ];
  const target = targets[state.at];
  return {
    ...state,
    rgb,
    hit: state.hit || Boolean(target && pixelMatches(target.rgb, rgb)),
  };
}

/** A color's name inside a sentence. One written as #rrggbb has none. */
function spoken(name: string) {
  return name.startsWith("#") ? null : name.toLowerCase();
}

/** One light by itself: the others off. */
function lightOf(rgb: Rgb, channel: number): string {
  return rgbHex([
    channel === 0 ? rgb[0] : 0,
    channel === 1 ? rgb[1] : 0,
    channel === 2 ? rgb[2] : 0,
  ]);
}

export type OnePixelProps = ToyProps & {
  /** The colors to match, one after another. None is free play. */
  targets?: readonly PixelTarget[];
  /** What to do, in a line at its top. */
  about?: string;
};

const NO_TARGETS: readonly PixelTarget[] = [];

/**
 * One pixel's red, green and blue lights, each from 0 to 255: close up, and
 * as the one color the eye mixes them into. `Next` never waits for a match, so
 * a color that is too hard can be passed.
 */
export function OnePixel({
  targets = NO_TARGETS,
  about,
  title = "One pixel",
  ...page
}: OnePixelProps) {
  const [{ rgb, at, hit, matched }, change] = useReducer(
    (state: PixelState, action: PixelAction) =>
      pixelChange(targets, state, action),
    PIXEL_START,
  );
  const hasGoal = targets.length > 0;
  const finished = hasGoal && at >= targets.length;
  const toy = useToy({ ...page, hasGoal, done: finished });

  const target = finished ? undefined : targets[at];
  const last = at + 1 >= targets.length;
  const mine = rgbHex(rgb);

  const slide = (channel: number, value: number) => {
    change({ channel, value });
    toy.used();
  };

  const next = () => change("next");

  const startAgain = () => {
    change("again");
    toy.rootRef.current?.focus();
  };

  // In free play: the name of what the three lights have mixed.
  const named = hasGoal
    ? null
    : PIXEL_COLORS.find((color) => pixelMatches(color.rgb, rgb, NAMED_SLACK));
  const targetName = target ? spoken(target.name) : null;

  return (
    <WidgetFrame
      title={title}
      kind="Computers"
      {...toy.frame}
      label="One pixel. Slide red, green and blue to mix a color."
      stageRatio={toy.narrow ? 0.72 : 1.85}
      minWidth={toy.narrow ? 4000 : 620}
      layoutKey={`${toy.narrow ? "narrow" : "wide"} ${hasGoal}`}
      bar={
        <>
          <FrameProgress>
            {hasGoal
              ? `Color ${Math.min(at + 1, targets.length)} of ${targets.length}`
              : `Red ${rgb[0]}, green ${rgb[1]}, blue ${rgb[2]}`}
          </FrameProgress>
          {hasGoal ? (
            <FrameButton
              icon={faForward}
              title={
                last
                  ? "Finish the round"
                  : hit
                    ? "Go on to the next color"
                    : "Go on to the next color without matching this one"
              }
              disabled={finished}
              onClick={next}
            >
              {last ? "Finish" : "Next"}
            </FrameButton>
          ) : null}
          <FrameButton
            icon={faRotateLeft}
            title="Turn all three lights off and start again"
            onClick={startAgain}
          >
            Start again
          </FrameButton>
        </>
      }
    >
      <div
        className="splat-toy splat-toy-pixel"
        data-narrow={toy.narrow ? "" : undefined}
      >
        {about ? <p className="splat-toy-about">{about}</p> : null}
        <div className="splat-toy-pixel-views">
          <figure className="splat-toy-pixel-view">
            <div className="splat-toy-sub-pixels" aria-hidden="true">
              {PIXEL_CHANNELS.map((channel, index) => (
                <span
                  key={channel}
                  style={{ backgroundColor: lightOf(rgb, index) }}
                />
              ))}
            </div>
            <figcaption>Close up: three lights</figcaption>
          </figure>
          <figure className="splat-toy-pixel-view">
            {target ? (
              <div className="splat-toy-compare">
                <span style={{ backgroundColor: rgbHex(target.rgb) }} />
                <span style={{ backgroundColor: mine }} />
              </div>
            ) : (
              <div
                className="splat-toy-mix"
                style={{ backgroundColor: mine }}
              />
            )}
            <figcaption>
              {target ? (
                <span className="splat-toy-compare-names">
                  <span>Match this</span>
                  <span>Yours</span>
                </span>
              ) : (
                "From far away: one color"
              )}
            </figcaption>
          </figure>
        </div>
        <div className="splat-toy-sliders">
          {PIXEL_CHANNELS.map((channel, index) => (
            <label
              key={channel}
              className="splat-toy-slider"
              data-channel={channel}
            >
              <span>{CHANNEL_NAMES[index]}</span>
              <input
                type="range"
                min={0}
                max={PIXEL_MAX}
                step={1}
                value={rgb[index]}
                disabled={finished}
                onChange={(event) => slide(index, Number(event.target.value))}
              />
              <output>{rgb[index]}</output>
            </label>
          ))}
          <p className="splat-toy-ask" aria-live="polite">
            {finished ? (
              <strong>
                {matched >= targets.length
                  ? "You matched every color!"
                  : `You matched ${matched} of ${targets.length} colors.`}
              </strong>
            ) : target && hit ? (
              <strong>
                <FontAwesomeIcon icon={faCheck} aria-hidden="true" />{" "}
                {targetName ? `You matched ${targetName}!` : "You matched it!"}{" "}
                Press {last ? "Finish" : "Next"}.
              </strong>
            ) : target ? (
              <>
                {targetName ? `Make ${targetName}. ` : "Match the color. "}
                {pixelHint(target.rgb, rgb)}
              </>
            ) : named ? (
              <strong>That is {named.name.toLowerCase()}.</strong>
            ) : (
              "0 is off. 255 is as bright as it goes."
            )}
          </p>
        </div>
      </div>
    </WidgetFrame>
  );
}
