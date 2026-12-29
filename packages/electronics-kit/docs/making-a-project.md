# Making a project

A project is something to build on the electronics kit, with a goal. It is
plain data: which board, what is on it at the start, which parts the drawers
hold, and what the circuit has to do. The kit works out for itself whether the
goal is reached, so there is no answer to write down, and any circuit that
does the job passes.

Here is a whole one. An LED is on the board. A push button has to light it,
unless a switch has locked it.

```tsx
import {
  ElectronicsKit,
  projectGame,
  type KitProject,
} from "@splatlabsgames/electronics-kit";

export const LOCKED_LIGHT: KitProject = {
  id: "locked-light",
  name: "Locked light",
  about: "A light with a lock on it.",
  size: "medium",
  start: [{ place: "led", at: ["row4", "row6"] }],
  offers: ["wire", "resistor"],
  goal: {
    reach: "table",
    buttons: ["switch", "button1"],
    // Both off, only the button down, only the switch on, both on.
    lit: [false, true, false, false],
    label: "Light the LED with the button, unless the switch is on",
    says: "Push button 1 lights the LED. When the switch is on, it doesn't. Electricity takes the easy way, so give it one round the LED.",
    done: "The switch gives the electricity an easier way than the LED.",
  },
  // The LED must stay where it is.
  keeps: [1],
};

export default function LockedLight() {
  return <ElectronicsKit game={projectGame(LOCKED_LIGHT)} />;
}
```

`name` is in the title bar, `goal.label` is in the bar under the board, and
the Log says `goal.says` at the start and `goal.done` at the end.

## 1. Pick a board

| `size`     | Battery                       | Breadboard                 | Shows numbers |
| ---------- | ----------------------------- | -------------------------- | ------------- |
| `"small"`  | 4.5 volts                     | `row1` to `row8`           | No            |
| `"medium"` | 9 volts, with ends at 3 and 6 | `row1` to `row24`          | Yes           |
| `"large"`  | 9 volts, with five more ends  | `row1` to `row54`, 2 rails | Yes           |

On a phone, the medium and large boards scroll sideways, and about 8 rows show
at first. Put what matters most in the low numbers.

Every place a leg can go has a name. All the holes in one numbered row are
joined, so a row is one place, with room for 5 legs. An end of a built-in part
has room for 3.

| Built in       | Small                          | Medium                                      | Large                                                                                                                                     |
| -------------- | ------------------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Battery        | `battery.plus` `battery.minus` | The same, and `battery.tap3` `battery.tap6` | The same, and `battery.tap1.5` `battery.tap4.5` `battery.tap7.5`                                                                          |
| Knob           | `knob.a` `knob.b`              | `knob1.a` `knob1.b`, and `knob2`            | The same, and `knob3`                                                                                                                     |
| Switch         | `switch.a` `switch.b`          | `switch.a` `switch.b`                       | A two-way one: `toggle.mid` is joined to `toggle.up` or to `toggle.down`                                                                  |
| Push button    | `button.a` `button.b`          | `button1.a` `button1.b`, and `button2`      | The same, and `button3` and `button4`                                                                                                     |
| Light sensor   |                                | `light.a` `light.b`                         | The same                                                                                                                                  |
| Buzzer         |                                | `buzzer.a` `buzzer.b`                       | The same                                                                                                                                  |
| Meter          |                                | `meter.a` (its red end) `meter.b`           | The same                                                                                                                                  |
| Speaker        |                                |                                             | `speaker.a` `speaker.b`                                                                                                                   |
| Relay          |                                |                                             | `relay.coil1` `relay.coil2`; `relay.mid` is joined to `relay.on` while the coil has electricity in it, and to `relay.off` while it hasn't |
| Number display |                                |                                             | `display.plus` `display.minus`, and `display.d8` `display.d4` `display.d2` `display.d1`                                                   |
| Rails          |                                |                                             | `railRed` `railBlue`                                                                                                                      |

## 2. Put things on it

`start` is a list of moves, made in order. An empty list is an empty board.

```ts
start: [
  { place: "wire", at: ["battery.plus", "row1"], pick: "red" },
  { place: "resistor", at: ["row1", "row3"], pick: "small" },
  { turn: "knob", to: 0.5 },
  { set: "switch", on: true },
];
```

`at` names a place for each of the part's legs, in this order:

| Part         | Legs                          | `pick`                                                                                                |
| ------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| `wire`       | One end, other end            | `yellow` `blue` `red` `green` `white`                                                                 |
| `resistor`   | One end, other end            | Small board: `small` `medium` `big`. The others, in ohms: `100` `470` `1000` `10000` `47000` `100000` |
| `led`        | Plus, minus                   | `red` `green`                                                                                         |
| `capacitor`  | Plus, minus                   | `tiny` `small` `medium` `big`                                                                         |
| `diode`      | Plus, minus                   |                                                                                                       |
| `transistor` | Collector, base, emitter      |                                                                                                       |
| `timer`      | The 8 legs of a 555, in order |                                                                                                       |
| `gates`      | The 14 legs of a 4011         |                                                                                                       |
| `fan`        | Red, black                    |                                                                                                       |
| `sign`       | Plus, minus                   | `hi` `wow` `star` `heart` `smiley` `arrow`                                                            |
| `lamp`       | One end, other end            | `purple` `green` `orange`                                                                             |
| `launcher`   | One end, other end            |                                                                                                       |

Plus goes toward the battery's plus end. The two chips, `timer` and `gates`,
sit across the gap between two blocks of breadboard. `chipSeat(board, legs,
row)` gives their `at` and `holes`.

A move that can't be made is skipped, with no error. If something is missing
from the board, check the names in its `at`.

## 3. Choose what the drawers hold

`offers` lists the parts that can be added. Offer only what the project needs,
or a few more to make it harder. With `most: { resistor: 1 }`, the board may
hold only one resistor when the goal is reached.

`keeps` lists parts of the start that must still be where they were. The
first part placed is 1, the next is 2, and so on. Use it when the board could
be passed by taking everything off and building something else.

## 4. Say what the circuit has to do

| `reach`    | Passes when                                                          | Also takes                                                                                    |
| ---------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `"lit"`    | This many LEDs are lit                                               | `leds`                                                                                        |
| `"level"`  | This many LEDs are this bright                                       | `leds`, `level` (`"dim"` or `"bright"`), `through` (a built-in part that must be in the path) |
| `"press"`  | An LED is lit only while a push button is down                       | `button`, `through`                                                                           |
| `"buzz"`   | A buzzer sounds only while a push button is down                     | `button`                                                                                      |
| `"meter"`  | A meter reads between two numbers of volts                           | `meter`, `from`, `to`                                                                         |
| `"dark"`   | An LED is lit in the dark, and not in the light                      | `inLight: true` turns it round                                                                |
| `"after"`  | An LED stays lit for a while after a push button is let go           | `button`                                                                                      |
| `"blink"`  | This many LEDs blink by themselves                                   | `leds`                                                                                        |
| `"shows"`  | A number display shows this number                                   | `display`, `number`                                                                           |
| `"either"` | One LED is lit with a two-way switch up, another with it down        | `toggle`                                                                                      |
| `"table"`  | An LED is lit for the right settings of two switches or push buttons | `buttons`, `lit` (for both off, only the second on, only the first on, and both on)           |
| `"tone"`   | A speaker sounds a note                                              | `speaker`, `below` or `above`, in hertz                                                       |

A board that is too hot, or has a burnt-out LED on it, never passes.

For `"press"`, `"buzz"` and `"after"`, someone has to press the button. For
`"dark"`, `"either"` and `"table"`, the kit tries each setting by itself, so the
board passes as soon as it is joined up right. A mouse can hold down only one
push button, so in a `"table"` use a switch for one of the two if you want both
on at once to be seen.

## 5. Check that it can be done

Solve it once in a test. Then you know that it can be passed, and that it
isn't passed before anyone has touched it.

```tsx
import {
  kitKeeps,
  kitMove,
  kitProves,
  kitStart,
  projectGame,
  type KitMove,
  type KitProject,
} from "@splatlabsgames/electronics-kit/engine";

/** Whether these moves pass the project. */
export function passes(project: KitProject, moves: readonly KitMove[]) {
  const game = projectGame(project);
  let board = kitStart(game);
  for (const move of moves) board = kitMove(game, board, move);
  return kitProves(game, kitKeeps(board));
}

export const ANSWER: readonly KitMove[] = [
  { place: "wire", at: ["battery.plus", "button1.a"] },
  { place: "resistor", at: ["button1.b", "row4"], pick: "470" },
  { place: "wire", at: ["row6", "battery.minus"] },
  { place: "wire", at: ["row4", "switch.a"] },
  { place: "wire", at: ["switch.b", "row6"] },
];
// passes(LOCKED_LIGHT, []) is false, and passes(LOCKED_LIGHT, ANSWER) is true.
```

`kitProves` presses the buttons for you. It is also what a server
should ask before it gives a prize: the browser sends the board from `onPass`,
and the server works out for itself whether that board does the job.

Keep the answers in your tests, where the page doesn't send them to anyone.
