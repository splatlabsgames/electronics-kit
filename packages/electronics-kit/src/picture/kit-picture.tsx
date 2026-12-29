import { KIT_PARTS, type KitGame, type KitPlaced } from "../engine";

import {
  KitBuiltInDrawn,
  KitJunctionHoles,
  drawKitPart,
  kitTraces,
  partValueWord,
} from "../kit/drawn";
import { layoutKit, legEnds, thingBows, type KitLayout } from "../kit/layout";

/** As much of a board as its picture needs. */
export type KitPictured = {
  placed?: unknown;
  knobs?: unknown;
  closed?: unknown;
  light?: unknown;
};

/**
 * The placed parts worth drawing: the ones this board has a place for. A
 * saved board was checked when it was saved (kitRestore), so this only
 * keeps a broken one from breaking a page.
 */
function placedOf(board: KitPictured, layout: KitLayout): KitPlaced[] {
  if (!Array.isArray(board.placed)) return [];
  const junctions = new Set(layout.junctions.map((each) => each.id));
  return board.placed.filter(
    (each): each is KitPlaced =>
      Boolean(each) &&
      typeof each === "object" &&
      typeof each.id === "number" &&
      KIT_PARTS.some((part) => part.id === each.part) &&
      typeof each.pick === "string" &&
      Array.isArray(each.at) &&
      Array.isArray(each.holes) &&
      each.at.every((junction: unknown) => junctions.has(String(junction))),
  );
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

/**
 * A still picture of a board: what is built into it and every placed part, with
 * nothing lit and nothing moving. It works in a server component.
 */
export function KitPicture({
  game,
  board,
  label,
  fill = false,
}: {
  /** What it was built on: `freeGame("medium")`, or a project's game. */
  game: Pick<KitGame, "board">;
  /** The saved board, as `onChange` or `kitKeeps` gave it. */
  board: KitPictured;
  /** What a screen reader says it is. With none, it is skipped. */
  label?: string;
  /** It fills the box it is in, whatever shape that is: a card's picture. */
  fill?: boolean;
}) {
  const layout = layoutKit(game.board);
  const placed = placedOf(board, layout);
  const ends = legEnds(layout, placed);
  const bows = thingBows(placed);
  const knobs = record(board.knobs);
  const closed = record(board.closed);
  const taken = new Set(
    placed.flatMap((each) =>
      each.at.map((junction, leg) => `${junction} ${each.holes[leg]}`),
    ),
  );
  const joined = new Set(placed.flatMap((each) => each.at));
  const drawn = placed.flatMap((each) => {
    const one = drawKitPart({
      placed: each,
      at: ends.get(each.id) ?? [],
      bow: bows.get(each.id) ?? 0,
      group: { className: "splat-kit-thing" },
      word: partValueWord(each, game.board.numbers),
    });
    return one ? [one] : [];
  });
  return (
    <div
      className={`splat-toy splat-kit splat-kit-picture${fill ? ` splat-kit-fill` : ""}`}
    >
      <svg
        className="splat-kit-board"
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        {layout.builtIn.map((place) => {
          const { part } = place;
          const up = part.kind === "light" ? board.light : knobs[part.id];
          return (
            <KitBuiltInDrawn
              key={part.id}
              place={place}
              traces={kitTraces(place)}
              up={typeof up === "number" ? up : undefined}
              on={closed[part.id] === true}
              words={part.kind === "battery" ? "" : part.name}
            />
          );
        })}
        {layout.junctions.map((place) => (
          <g
            key={place.id}
            className="splat-kit-junction"
            data-rail={place.rail}
          >
            <KitJunctionHoles
              place={place}
              used={
                place.row || place.rail
                  ? (hole) => taken.has(`${place.id} ${hole}`)
                  : () => joined.has(place.id)
              }
            />
          </g>
        ))}
        {drawn.map((each) => each.under)}
        {drawn.map((each) => each.lines)}
        {drawn.map((each) => each.body)}
      </svg>
    </div>
  );
}
