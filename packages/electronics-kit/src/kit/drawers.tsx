"use client";

import {
  faArrowLeft,
  faArrowsLeftRight,
  faBezierCurve,
  faCaretRight,
  faCodeBranch,
  faDatabase,
  faLightbulb,
  faLock,
  faMicrochip,
  faRotateRight,
  faSliders,
  faStar,
  faTrashCan,
  faWaveSquare,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import {
  CIRCUIT_LEVEL_WORDS,
  KIT_FUN_DRAWER,
  KIT_WIRE_COLORS,
  type KitGame,
  type KitMove,
  type KitPartId,
  type KitPlaced,
  type KitRun,
  type KitState,
  boardJunctions,
  kitOffers,
  kitPart,
  partPicks,
  picksName,
} from "../engine";

import {
  Drawer,
  PictureChoice,
  PictureChoices,
  Tile,
  TileDrawer,
} from "@splatlabsgames/ui";

import { KitLog, type KitLogEntry, type KitLogLine } from "./log";
import { KitTilePicture } from "./parts";

/** The part in hand: the next presses on the board place it. */
export type KitHand = {
  part: KitPartId;
  /** Its size or color. Null lets the kit choose: a wire's next color. */
  pick: string | null;
};

const DRAWER_ICONS: Record<string, IconDefinition> = {
  Wires: faBezierCurve,
  Resistors: faWaveSquare,
  LEDs: faLightbulb,
  Capacitors: faDatabase,
  Diodes: faCaretRight,
  Transistors: faCodeBranch,
  Chips: faMicrochip,
  [KIT_FUN_DRAWER]: faStar,
};

/**
 * A part's tiles: one for each size, color or value, and one for all wires
 * and for each fun part (what a sign shows is picked on the board).
 * On a board that shows `numbers`, a value is the whole label: "470 ohms".
 */
function tilesOf(
  part: KitPartId,
  numbers: boolean,
): { pick: string | null; label: string }[] {
  const { name } = kitPart(part);
  if (part === "wire") return [{ pick: null, label: name }];
  const picks = partPicks(part, numbers);
  if (picks.length === 1 || kitPart(part).drawer === KIT_FUN_DRAWER)
    return [{ pick: picks[0]!.id, label: name }];
  const valued = picksName(part, numbers) === "Value";
  return picks.map((pick) => ({
    pick: pick.id,
    label: valued
      ? pick.name
      : `${pick.name} ${part === "led" ? name : name.toLowerCase()}`,
  }));
}

/** What a picked LED is doing, in a few words. */
function ledWords(thing: KitRun["things"][number]): string {
  if (thing.burnt) return "It burnt out.";
  if (thing.backwards) return "It is the wrong way round.";
  return `${CIRCUIT_LEVEL_WORDS.bulb[thing.level]}.`;
}

/**
 * The drawers beside the board. A press on a tile takes the part in hand.
 * While a part on the board is picked, its settings take the drawers' place,
 * under an "All parts" row. The Log drawer is always the first.
 */
export function KitDrawers({
  game,
  state,
  run,
  hand,
  selected,
  log,
  keepAs,
  locked,
  onHand,
  onLocked,
  onMove,
  onBack,
  onClearLog,
}: {
  game: KitGame;
  state: KitState;
  run: KitRun;
  hand: KitHand | null;
  /** The part on the board that is picked. */
  selected: KitPlaced | null;
  /** The Log drawer's lines: what the kit has said. */
  log: readonly KitLogEntry[];
  /** The start of the names this browser remembers shut drawers under. */
  keepAs: string;
  /** The parts that can't be used yet, each with why: they have a padlock. */
  locked: ReadonlyMap<KitPartId, KitLogLine>;
  onHand: (hand: KitHand) => void;
  /** A locked tile was pressed. */
  onLocked: (part: KitPartId) => void;
  onMove: (move: KitMove) => void;
  /** Back from a picked part's settings to the drawers. */
  onBack: () => void;
  onClearLog: () => void;
}) {
  const logDrawer = (
    <KitLog entries={log} keepAs={`${keepAs}log`} onClear={onClearLog} />
  );
  if (selected) {
    const part = kitPart(selected.part);
    const { numbers } = game.board;
    const picks = partPicks(selected.part, numbers);
    const picksTitle = picksName(selected.part, numbers);
    const thing = run.things.find((each) => each.id === selected.id);
    const names = new Map(
      boardJunctions(game.board).map((each) => [each.id, each.name]),
    );
    const where = part.legs
      .map((leg, index) => `${leg} on ${names.get(selected.at[index]!) ?? "?"}`)
      .join(", ");
    return (
      <div className="splat-kit-drawers">
        {logDrawer}
        <div
          className="splat-kit-settings-bar"
          role="group"
          aria-label="Part settings"
        >
          <button
            className="splat-kit-settings-back"
            type="button"
            onClick={onBack}
          >
            <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
            All parts
          </button>
        </div>
        <Drawer
          title={thing?.name ?? part.name}
          icon={faSliders}
          bodyClassName="splat-kit-settings"
        >
          <p className="splat-kit-note">
            {where.charAt(0).toUpperCase() + where.slice(1)}.
            {thing && (selected.part === "led" || selected.part === "sign")
              ? ` ${ledWords(thing)}`
              : ""}
          </p>
          {/* A part that comes one way only has nothing to pick. */}
          {picks.length > 1 ? (
            <div
              className="splat-kit-picks"
              role="group"
              aria-label={picksTitle}
            >
              <p className="splat-kit-picks-name">{picksTitle}</p>
              <PictureChoices columns="auto">
                {picks.map((pick) => (
                  <PictureChoice
                    key={pick.id}
                    label={pick.name}
                    picture={
                      <KitTilePicture part={selected.part} pick={pick.id} />
                    }
                    selected={selected.pick === pick.id}
                    onSelect={() => onMove({ pick: selected.id, as: pick.id })}
                  />
                ))}
              </PictureChoices>
            </div>
          ) : null}
          <div className="splat-kit-actions">
            {thing?.burnt ? (
              <Tile
                label={selected.part === "sign" ? "New sign" : "New LED"}
                title={
                  selected.part === "sign"
                    ? "Swap the burnt-out sign for a new one"
                    : "Swap the burnt-out LED for a new one"
                }
                onClick={() => onMove({ mend: selected.id })}
              >
                <FontAwesomeIcon icon={faRotateRight} aria-hidden="true" />
              </Tile>
            ) : null}
            {part.oneWay ? (
              <Tile
                label="Flip"
                title="Turn it the other way round"
                onClick={() => onMove({ flip: selected.id })}
              >
                <FontAwesomeIcon icon={faArrowsLeftRight} aria-hidden="true" />
              </Tile>
            ) : null}
            <Tile
              label="Remove"
              title="Take it off the board"
              onClick={() => onMove({ remove: selected.id })}
            >
              <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
            </Tile>
          </div>
        </Drawer>
      </div>
    );
  }

  const offers = kitOffers(game);
  const drawers = [...new Set(offers.map((part) => kitPart(part).drawer))];
  const wires = state.placed.filter((each) => each.part === "wire").length;
  const nextWire = KIT_WIRE_COLORS[wires % KIT_WIRE_COLORS.length]!.id;
  return (
    <div className="splat-kit-drawers">
      {logDrawer}
      {drawers.map((drawer) => (
        <TileDrawer
          key={drawer}
          storageKey={`${keepAs}${drawer.toLowerCase()}`}
          title={drawer}
          icon={DRAWER_ICONS[drawer] ?? faSliders}
        >
          {offers
            .filter((part) => kitPart(part).drawer === drawer)
            .flatMap((part) =>
              tilesOf(part, game.board.numbers).map((tile) =>
                locked.has(part) ? (
                  <Tile
                    key={`${part} ${tile.pick}`}
                    className="splat-kit-locked-tile"
                    label={tile.label}
                    title={`${kitPart(part).about} Locked. ${locked.get(part)?.text}`}
                    onClick={() => onLocked(part)}
                  >
                    <KitTilePicture part={part} pick={tile.pick ?? nextWire} />
                    <FontAwesomeIcon
                      className="splat-kit-padlock"
                      icon={faLock}
                      aria-hidden="true"
                    />
                  </Tile>
                ) : (
                  <Tile
                    key={`${part} ${tile.pick}`}
                    label={tile.label}
                    title={kitPart(part).about}
                    pressed={hand?.part === part && hand.pick === tile.pick}
                    onClick={() => onHand({ part, pick: tile.pick })}
                  >
                    <KitTilePicture part={part} pick={tile.pick ?? nextWire} />
                  </Tile>
                ),
              ),
            )}
        </TileDrawer>
      ))}
    </div>
  );
}
