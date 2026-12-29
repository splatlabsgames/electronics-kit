# @splatlabsgames/electronics-kit

An electronics kit for your web page. Pick wires, resistors, LEDs and chips
from drawers, join them up on a breadboard, and the electricity does what it
would really do: an LED with no resistor burns out, one the wrong way round
stays dark, and a capacitor takes time to fill.

![The kit: drawers of parts on the left, and on the right a battery and a breadboard with a lit red LED, a lit green LED and a spinning fan](https://raw.githubusercontent.com/splatlabsgames/electronics-kit/main/packages/electronics-kit/images/kit.png)

It comes with five smaller toys: bit switches, logic gates, one pixel, a tiny
CPU and a circuit builder. All of it was made for kids at
[Splat Labs](https://splatlabs.games), and works with a mouse, a finger or
only a keyboard.

> **Early days.** While the version starts with `0.`, any release may change
> the API.

## Install

```sh
npm install @splatlabsgames/electronics-kit @splatlabsgames/ui
```

It needs React 19 or newer. [`ui`](https://www.npmjs.com/package/@splatlabsgames/ui)
is the title bar, the drawers and the colors. Load both stylesheets once,
wherever your app loads its CSS:

```ts
import "@splatlabsgames/ui/styles.css";
import "@splatlabsgames/electronics-kit/styles.css";
```

## Quick start

Each `tsx` block in this README is a whole file. The tests run them all.

```tsx
import { ElectronicsKit, freeGame } from "@splatlabsgames/electronics-kit";

const game = freeGame("medium");

export default function Page() {
  return <ElectronicsKit game={game} keepAs="my-kit" />;
}
```

That is an empty board to build anything on. There are three: `"small"`,
`"medium"` and `"large"`. With `keepAs`, the board is still there on the next
visit, in the same browser.

To light your first LED, press these in turn: **470 ohms**, the battery's
**9 V** end, row **1**, **Red LED**, row **1**, and the battery's **−** end.

## Give it something to do

A project is a board with a goal. Three come with the kit:

```tsx
import { useState } from "react";
import {
  ElectronicsKit,
  KIT_EXAMPLES,
  projectGame,
} from "@splatlabsgames/electronics-kit";

const game = projectGame(KIT_EXAMPLES[0]!); // "Find the gap"

export default function FindTheGap() {
  const [passed, setPassed] = useState(false);
  return (
    <>
      <ElectronicsKit game={game} onPass={() => setPassed(true)} />
      {passed ? <p>You found it!</p> : null}
    </>
  );
}
```

[Making a project](https://github.com/splatlabsgames/electronics-kit/blob/main/packages/electronics-kit/docs/making-a-project.md)
shows how to write your own.

## Save boards yourself

`onChange` gives you the board when the kit opens and after every change. It is
plain data, so `JSON.stringify` it and keep it where you like. Give it back as
`start`.

```tsx
import {
  ElectronicsKit,
  freeGame,
  type KitBoardKept,
} from "@splatlabsgames/electronics-kit";

const game = freeGame("small");

export default function MyKit({
  saved,
  save = () => {},
}: {
  saved?: unknown;
  save?: (board: KitBoardKept) => void;
}) {
  return <ElectronicsKit game={game} start={saved} onChange={save} />;
}
```

`start` can be anything: whatever in it doesn't fit the board is left out. If
passing a project wins a prize, check the board on your server with
`kitProves(game, board)`, which builds it again and tries it.

`KitPicture` shows a saved board as a still picture, in a list say, with
nothing lit and nothing moving. It works in a server component.

```tsx
import {
  freeGame,
  type KitBoardKept,
} from "@splatlabsgames/electronics-kit/engine";
import { KitPicture } from "@splatlabsgames/electronics-kit/picture";

export default function Saved({
  board = {},
}: {
  board?: Partial<KitBoardKept>;
}) {
  return <KitPicture game={freeGame("small")} board={board} label="A light" />;
}
```

## The kit's props

| Prop            | What it does                                                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `game`          | The board: `freeGame(size)` or `projectGame(project)`                                                                                                      |
| `title`         | The name in the title bar                                                                                                                                  |
| `about`         | The Log's first line: what to do                                                                                                                           |
| `keepAs`        | Keeps the board in this browser under this name                                                                                                            |
| `start`         | The board it opens with. Start again goes back to it                                                                                                       |
| `startVersion`  | Which version of a saved board `start` is, so that a newer one isn't hidden by an old kept board                                                           |
| `onChange`      | Called with the board when it opens and after every change                                                                                                 |
| `onPass`        | Called with the board when it reaches the project's goal                                                                                                   |
| `onUse`         | Called once, the first time it is used                                                                                                                     |
| `undo`          | `false` leaves out Undo and Redo                                                                                                                           |
| `locked`        | Parts that can't be used yet, and why: `{ fan: "Finish lesson 2 first." }`                                                                                 |
| `overlay`       | Something of yours over the board, such as a prize                                                                                                         |
| `drawersKeepAs` | The start of the names the browser remembers shut drawers under                                                                                            |
| `frame`         | For the box round it: your `logo`, `kind` (the chip beside the name, which says Science unless you change it), buttons (`tools`, `moreTools`), `className` |
| `ref`           | `ref.current.say({ who, text })` adds a line to the Log                                                                                                    |

The kit is as tall as its open drawers: about 2,200 pixels for the medium
board, with all of them open. Each one shuts, and the browser remembers. A
project offers fewer parts, so it is shorter.

## The toys

Each toy loads on its own. If you use only toys, `toys.css` can take the
place of the kit's `styles.css`, which has it inside.

```tsx
import { BitSwitches } from "@splatlabsgames/electronics-kit/bits";
import {
  CircuitBuilder,
  circuitBoard,
} from "@splatlabsgames/electronics-kit/circuit";
import { TinyCpu, cpuProgram } from "@splatlabsgames/electronics-kit/cpu";
import { LogicGates, singleGate } from "@splatlabsgames/electronics-kit/gates";
import { OnePixel } from "@splatlabsgames/electronics-kit/pixel";
import "@splatlabsgames/ui/styles.css";
import "@splatlabsgames/electronics-kit/toys.css";

export default function Toys() {
  return (
    <div style={{ display: "grid", gap: 32 }}>
      <BitSwitches targets={[5, 12, 200]} />
      <LogicGates circuit={singleGate("and")} />
      <OnePixel targets={[{ name: "Yellow", rgb: [255, 255, 0] }]} />
      <TinyCpu program={cpuProgram("count-down")!} />
      <CircuitBuilder board={circuitBoard("build-the-loop")!} />
    </div>
  );
}
```

| Toy              | What it shows                                              | Give it                                             |
| ---------------- | ---------------------------------------------------------- | --------------------------------------------------- |
| `BitSwitches`    | How switches make a number, and a number makes a letter    | `targets` to make, `bits` (1 to 8), `show="letter"` |
| `LogicGates`     | AND, OR, NOT and XOR, and gates joined up                  | `singleGate("and")`, or one of `GATE_CIRCUITS`      |
| `OnePixel`       | How red, green and blue make every color                   | `targets` to match                                  |
| `TinyCpu`        | A program, one line at a time                              | One of `CPU_PROGRAMS`, or your own                  |
| `CircuitBuilder` | Loops, switches, bulbs in a row and side by side, a magnet | One of `CIRCUIT_BOARDS`, or your own                |

They also take `title`, `about`, `frame`, `onUse` and `onPass`.

## Without a page

`@splatlabsgames/electronics-kit/engine` is what the kit and the toys do, with
nothing drawn: no React, and no browser. Use it on a server or in a test.

```tsx
import {
  freeGame,
  kitMove,
  kitSays,
  kitStart,
  runKit,
} from "@splatlabsgames/electronics-kit/engine";

const game = freeGame("medium");
let board = kitStart(game);
board = kitMove(game, board, {
  place: "resistor",
  at: ["battery.plus", "row1"],
  pick: "470",
});
board = kitMove(game, board, { place: "led", at: ["row1", "battery.minus"] });

const run = runKit(game, board);
export const lit = run.lit; // 1
export const amps = run.things[1]!.amps; // about 0.015
export const says = kitSays(run); // "Electricity is going round."
```

## Your colors and fonts, and calmer looks

The kit uses your page's font, and `ui`'s colors, which you can change. It
keeps still for visitors whose device asks for less motion, and has a high
contrast look. See
[`ui`](https://github.com/splatlabsgames/ui/tree/main/packages/ui#your-colors-and-fonts).

## See it

Get [the code](https://github.com/splatlabsgames/electronics-kit), run
`pnpm install`, then `pnpm example`.

MIT, by Splat Labs Games.
