import {
  type KitBoardKept,
  type KitGame,
  type KitState,
  kitRestore,
} from "../engine";

/**
 * The board this browser keeps under this name. One that began as a saved
 * board is kept with the version it started `from`: one from another version
 * is left behind, so a board saved again somewhere else opens as it was saved.
 */
export function readKept(
  game: KitGame,
  key: string,
  from?: string,
): KitState | null {
  try {
    const kept = window.localStorage.getItem(key);
    if (!kept) return null;
    const read: unknown = JSON.parse(kept);
    if (from === undefined) return kitRestore(game, read);
    const versioned = (read ?? {}) as { from?: unknown; board?: unknown };
    return versioned.from === from ? kitRestore(game, versioned.board) : null;
  } catch {
    // A browser that keeps nothing, or kept something broken: a new board.
    return null;
  }
}

/** Keeps a board under this name, with the version it started `from`. */
export function writeKept(key: string, board: KitBoardKept, from?: string) {
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify(from === undefined ? board : { from, board }),
    );
  } catch {
    // A browser that keeps nothing starts with a new board next time.
  }
}
