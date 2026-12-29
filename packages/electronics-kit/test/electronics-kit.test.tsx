import { act, draw, find, key, named, press, words } from "./page";

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  ElectronicsKit,
  KIT_EXAMPLES,
  type KitBoardKept,
  type KitHandle,
  freeGame,
  kitKeeps,
  kitProves,
  kitStart,
  projectGame,
} from "../src";
import { KitPicture } from "../src/picture";

const small = freeGame("small");
const gap = projectGame(KIT_EXAMPLES[0]!);
const placed = () =>
  document.querySelectorAll('[aria-label$="Press for its settings."]').length;
const log = () => words("[role='log']");
const LED = [
  "Wire",
  "Battery, plus end",
  "Row 1",
  "Small resistor",
  "Row 1",
  "Row 3",
  "+Red LED",
  "Row 3",
  "Battery, minus end",
];

beforeEach(() => localStorage.clear());

test("a circuit is built with presses, and its LED lights", async () => {
  const boards: KitBoardKept[] = [];
  let used = 0;
  await draw(
    <ElectronicsKit
      game={small}
      onUse={() => (used += 1)}
      onChange={(board) => boards.push(board)}
    />,
  );
  // It says how it opened, so there is always a board to save.
  assert.equal(boards.length, 1);
  await press(...LED);
  assert.ok(named(/^LED, Row 3 to Battery, minus end\. Bright/));
  assert.match(log(), /LED: Bright\./);
  assert.equal(used, 1);
  assert.equal(boards.length, 4);
  assert.equal(boards.at(-1)!.placed.length, 3);
});

test("it is built with the keyboard too", async () => {
  await draw(<ElectronicsKit game={small} />);
  await press("Wire");
  await key("Battery, plus end", "Enter");
  await key("Row 1", " ");
  assert.equal(placed(), 1);
});

test("a project's goal gives the page a board that proves it", async () => {
  const passed: KitBoardKept[] = [];
  await draw(
    <ElectronicsKit game={gap} onPass={(board) => passed.push(board)} />,
  );
  assert.equal(words(".splat-frame-title"), "Find the gap");
  assert.match(log(), /Goal: Electricity only moves/);
  assert.equal(find(".splat-frame")!.getAttribute("data-goal"), "open");
  await press("Row 5", "Row 7");
  assert.equal(find(".splat-frame")!.getAttribute("data-goal"), "done");
  assert.match(words(".splat-frame-bar"), /Goal reached/);
  assert.equal(passed.length, 1);
  // What a server gets is JSON.
  assert.ok(kitProves(gap, JSON.parse(JSON.stringify(passed[0]))));
});

test("Undo, Redo and Start again", async () => {
  await draw(<ElectronicsKit game={small} />);
  await press("Battery, plus end", "Row 1", "Row 1", "Row 2");
  assert.equal(placed(), 2);
  await press("Undo");
  assert.equal(placed(), 1);
  await press("Redo");
  assert.equal(placed(), 2);
  await press("Start again");
  assert.equal(placed(), 0);
  await press("Undo");
  assert.equal(placed(), 2);

  await draw(<ElectronicsKit game={small} undo={false} />);
  assert.throws(() => named("Undo"));
});

/** A page that makes its game anew each time it draws, as many will. */
for (const [how, props] of [
  ["alone", {}],
  ["with a board it keeps", { keepAs: "anew" }],
  ["with a saved board", { start: kitKeeps(kitStart(gap)) }],
] as const)
  test(`a game made anew at each draw is the same try, ${how}`, async () => {
    let drawn = 0;
    function Page() {
      const [parts, setParts] = useState(0);
      drawn += 1;
      return (
        <>
          <output>{parts} parts</output>
          <ElectronicsKit
            game={projectGame(KIT_EXAMPLES[0]!)}
            onChange={(board) => setParts(board.placed.length)}
            {...props}
          />
        </>
      );
    }
    await draw(<Page />);
    const start = placed();
    await press("Row 1", "Row 2");
    assert.equal(placed(), start + 1);
    assert.equal(words("output"), `${start + 1} parts`);
    await press("Undo");
    assert.equal(placed(), start);
    assert.ok(drawn < 20, `The page was drawn ${drawn} times`);
  });

test("a saved board opens, and Start again goes back to it", async () => {
  let board: KitBoardKept | undefined;
  await draw(<ElectronicsKit game={small} onChange={(now) => (board = now)} />);
  await press(...LED);
  const saved: unknown = JSON.parse(JSON.stringify(board));
  await draw(<ElectronicsKit game={small} start={saved} />);
  assert.equal(placed(), 3);
  await press(/^LED, .*Bright/, "Remove");
  assert.equal(placed(), 2);
  await press("Start again");
  assert.equal(placed(), 3);
  // A broken one opens as an empty board.
  await draw(<ElectronicsKit game={small} start={{ placed: "?" }} />);
  assert.equal(placed(), 0);
});

test("this browser keeps the board, for the saved version it began as", async () => {
  await draw(<ElectronicsKit game={small} keepAs="mine" />);
  await press("Battery, plus end", "Row 1");
  await draw(<ElectronicsKit game={small} keepAs="mine" />);
  assert.equal(placed(), 1);
  await draw(<ElectronicsKit game={small} keepAs="another" />);
  assert.equal(placed(), 0);

  await draw(<ElectronicsKit game={small} keepAs="v" startVersion="1" />);
  await press("Battery, plus end", "Row 1");
  await draw(<ElectronicsKit game={small} keepAs="v" startVersion="1" />);
  assert.equal(placed(), 1);
  await draw(<ElectronicsKit game={small} keepAs="v" startVersion="2" />);
  assert.equal(placed(), 0);
});

test("every part is open, unless the page locks it and says why", async () => {
  const fan = ["Mini fan", "Battery, plus end", "Battery, minus end"];
  await draw(<ElectronicsKit game={small} />);
  await press(...fan);
  assert.equal(placed(), 1);
  await draw(
    <ElectronicsKit
      game={small}
      locked={{
        fan: "Finish lesson 2 to get the fan.",
        lamp: { who: "Shop", text: "The lamp costs 5 stars." },
      }}
    />,
  );
  await press("Mini fan", "Mini lava lamp");
  assert.match(log(), /Kit: Finish lesson 2 to get the fan\./);
  assert.match(log(), /Shop: The lamp costs 5 stars\./);
});

test("the page can write in the Log, and put a prize over the board", async () => {
  const kit = createRef<KitHandle>();
  await draw(
    <ElectronicsKit
      ref={kit}
      game={small}
      about="Build anything."
      overlay={<b>10 stars!</b>}
    />,
  );
  assert.match(log(), /Kit: Build anything\./);
  assert.equal(words(".splat-kit-overlay"), "10 stars!");
  await act(async () =>
    kit.current!.say({ who: "Stars", text: "You got 10." }),
  );
  assert.match(log(), /Stars: You got 10\./);
  await press("Clear");
  assert.match(log(), /What your circuit does shows here\./);
});

test("a board's picture needs no browser, and a broken board breaks nothing", () => {
  const picture = renderToStaticMarkup(
    <KitPicture
      game={small}
      board={{
        placed: [
          {
            id: 1,
            part: "led",
            at: ["row1", "row3"],
            holes: [0, 0],
            pick: "red",
          },
          {
            id: 2,
            part: "led",
            at: ["nowhere", "row3"],
            holes: [0, 0],
            pick: "red",
          },
          "nonsense",
        ],
      }}
      label="One LED"
    />,
  );
  assert.match(picture, /role="img" aria-label="One LED"/);
  assert.equal(picture.match(/splat-kit-led-dome/g)?.length, 1);
});
