import { draw, find, press, words } from "./page";

import assert from "node:assert/strict";
import fs from "node:fs";
import { beforeEach, test } from "node:test";

import {
  KIT_BOARDS,
  KIT_PARTS,
  type KitMove,
  type KitProject,
  boardJunctions,
  kitStart,
  partPicks,
  projectGame,
} from "../src/engine";
import { type Block, blocksIn } from "./readme";

const GUIDE = "docs/making-a-project.md";
const guide = fs.readFileSync(GUIDE, "utf8");
/** What a part of the guide has in `code`. */
const codeIn = (from: string, to: string) =>
  [
    ...guide
      .split(from)[1]!
      .split(to)[0]!
      .matchAll(/`([^`\n]+)`/g),
  ].map((match) => match[1]!);

beforeEach(() => localStorage.clear());

test("the README's files do what it says", async () => {
  const blocks = await blocksIn("README.md");
  assert.equal(blocks.length, 6);
  const [Page, FindTheGap, MyKit, Picture, Toys, engine] = blocks as [
    Block,
    Block,
    Block,
    Block,
    Block,
    Block,
  ];

  await draw(<Page.default />);
  await press("470 ohms", "Battery, 9 volt end", "Row 1");
  await press("+Red LED", "Row 1", "Battery, minus end");
  assert.match(words("[role='log']"), /LED: Bright\./);
  assert.ok(localStorage.getItem("my-kit"));

  await draw(<FindTheGap.default />);
  assert.doesNotMatch(words(), /You found it!/);
  await press("Row 5", "Row 7");
  assert.match(words(), /You found it!/);

  await draw(<MyKit.default />);
  assert.ok(find(".splat-kit"));

  await draw(<Picture.default />);
  assert.equal(find("svg")!.getAttribute("aria-label"), "A light");

  await draw(<Toys.default />);
  assert.equal(document.querySelectorAll(".splat-toy").length, 5);

  assert.equal(engine.lit, 1);
  assert.equal(Number(engine.amps).toFixed(3), "0.015");
  assert.equal(engine.says, "Electricity is going round.");
});

test("the guide's project can be passed, and isn't before it is touched", async () => {
  const [project, check] = (await blocksIn(GUIDE)) as [Block, Block];
  const LOCKED_LIGHT = project.LOCKED_LIGHT as KitProject;
  const passes = check.passes as (
    project: KitProject,
    moves: readonly KitMove[],
  ) => boolean;
  assert.equal(passes(LOCKED_LIGHT, []), false);
  assert.equal(passes(LOCKED_LIGHT, check.ANSWER as KitMove[]), true);
  assert.equal(kitStart(projectGame(LOCKED_LIGHT)).placed.length, 1);
  await draw(<project.default />);
  assert.match(
    words(),
    /Light the LED with the button, unless the switch is on/,
  );
});

test("the guide has every place, part and pick, by its real name", () => {
  const places = new Set(
    KIT_BOARDS.flatMap((board) => boardJunctions(board).map(({ id }) => id)),
  );
  const named = codeIn("## 1. Pick a board", "## 2. Put").filter((name) =>
    /^(row\d+|rail\w+|\w+\.[\w.]+)$/.test(name),
  );
  assert.deepEqual(
    named.filter((name) => !places.has(name)),
    [],
  );
  const builtIn = KIT_BOARDS.flatMap((board) => board.builtIn);
  for (const { id } of builtIn)
    assert.match(guide, new RegExp(`\`${id}[.\`]`), id);
  const ends = [...places].filter((place) => !/^(row|knob|button)/.test(place));
  assert.deepEqual(
    ends.filter((place) => !named.includes(place)),
    [],
  );

  const table = guide.split("in this order:")[1]!.split("Plus goes")[0]!;
  for (const { id } of KIT_PARTS) {
    const row = table
      .split("\n")
      .find((line) => line.startsWith(`| \`${id}\``));
    assert.ok(row, id);
    const picks = [...partPicks(id, false), ...partPicks(id, true)];
    const written = [...row.split("|")[3]!.matchAll(/`(\w+)`/g)].map(
      (match) => match[1],
    );
    if (picks.length > 2 || written.length)
      assert.deepEqual(
        new Set(written),
        new Set(picks.map((pick) => pick.id)),
        id,
      );
  }
});

test("the guide has every kind of goal", () => {
  const source = fs.readFileSync("src/engine/kit/kit.ts", "utf8");
  const kinds = source.split("export type KitReach =")[1]!.split("};\n\n")[0]!;
  const goals = [...kinds.matchAll(/reach: ("\w+")/g)].map(
    (match) => match[1]!,
  );
  assert.ok(goals.length > 5);
  const written = codeIn("## 4. Say", "## 5.").filter((name) =>
    goals.includes(name),
  );
  assert.deepEqual(new Set(written), new Set(goals));
});
