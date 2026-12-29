"use client";

import { useLayoutEffect, useRef } from "react";
import { faScroll, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { Drawer } from "@splatlabsgames/ui";

/** The most lines the log keeps; older ones drop off the top. */
const MOST_LINES = 200;

export type KitLogLine = {
  /** Who says it: "Kit", "Goal", or a part's name. */
  who: string;
  text: string;
};

export type KitLogEntry = KitLogLine & {
  id: number;
  /** How many times in a row it was said. */
  count: number;
};

/** Adds lines to the log, folding a line said again right after itself. */
export function logWith(
  entries: readonly KitLogEntry[],
  lines: readonly KitLogLine[],
): KitLogEntry[] {
  const next = [...entries];
  for (const line of lines) {
    const last = next.at(-1);
    if (last && last.who === line.who && last.text === line.text)
      next[next.length - 1] = { ...last, count: last.count + 1 };
    else next.push({ ...line, id: (last?.id ?? 0) + 1, count: 1 });
  }
  return next.length > MOST_LINES ? next.slice(-MOST_LINES) : next;
}

/**
 * The Log drawer, the first of the kit's drawers. A line is written when what
 * the board is doing changes, so the board has no words of its own under it.
 */
export function KitLog({
  entries,
  keepAs,
  onClear,
}: {
  entries: readonly KitLogEntry[];
  /** The name this browser remembers it shut under. */
  keepAs: string;
  onClear: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // A line comes only when the student does something, so the newest line
  // is always the one to show.
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [entries]);

  return (
    <Drawer
      storageKey={keepAs}
      title="Log"
      icon={faScroll}
      bodyClassName="splat-kit-log"
      actions={
        <button disabled={entries.length === 0} onClick={onClear} type="button">
          <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
          Clear
        </button>
      }
    >
      <div
        className="splat-kit-log-lines"
        ref={scrollRef}
        role="log"
        tabIndex={0}
      >
        {entries.length === 0 ? (
          <p className="splat-kit-log-empty">
            What your circuit does shows here.
          </p>
        ) : (
          entries.map((entry) => (
            <p key={entry.id}>
              <strong>{entry.who}:</strong> {entry.text}
              {entry.count > 1 ? (
                <span className="splat-kit-log-count">×{entry.count}</span>
              ) : null}
            </p>
          ))
        )}
      </div>
    </Drawer>
  );
}
