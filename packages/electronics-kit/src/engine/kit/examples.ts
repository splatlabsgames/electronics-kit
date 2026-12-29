import type { KitProject } from "./kit";

/**
 * A few projects to start with, and to copy from when you make your own. Give
 * one to `projectGame`.
 */
export const KIT_EXAMPLES: readonly KitProject[] = [
  {
    id: "find-the-gap",
    name: "Find the gap",
    about: "This LED should be lit, but its path has a gap in it.",
    size: "small",
    start: [
      { place: "wire", at: ["battery.plus", "row1"] },
      { place: "resistor", at: ["row1", "row3"] },
      { place: "led", at: ["row3", "row5"] },
      { place: "wire", at: ["row7", "battery.minus"], pick: "blue" },
    ],
    offers: ["wire"],
    goal: {
      reach: "lit",
      leds: 1,
      label: "Close the gap",
      says: "Electricity only moves when its path goes all the way round. Find the gap, and join it with a wire.",
      done: "The path goes all the way round now, so the LED is lit.",
    },
    // What was on the board has to stay where it is.
    keeps: [1, 2, 3, 4],
  },
  {
    id: "three-in-a-row",
    name: "Three in a row",
    about: "Light three LEDs, one after another in the same path.",
    size: "medium",
    start: [{ place: "wire", at: ["battery.plus", "row1"] }],
    offers: ["wire", "resistor", "led"],
    goal: {
      reach: "lit",
      leds: 3,
      label: "Light three LEDs with one resistor",
      says: "Make one path that goes through a resistor and three LEDs, and back to the battery. You may use one resistor.",
      done: "The same electricity goes through all three. Each LED uses some of the battery's 9 volts.",
    },
    most: { resistor: 1 },
  },
  {
    id: "hands-off",
    name: "Hands off!",
    about: "Make an LED that goes dark when anyone touches a button.",
    size: "medium",
    start: [
      { place: "wire", at: ["battery.plus", "row1"] },
      { place: "resistor", at: ["row1", "row4"], pick: "1000" },
      { place: "led", at: ["row4", "row7"] },
      { place: "wire", at: ["row7", "battery.minus"], pick: "blue" },
    ],
    offers: ["wire"],
    goal: {
      reach: "table",
      buttons: ["button1", "button2"],
      lit: [true, false, false, false],
      label: "Dark while either button is down",
      says: "The LED is lit. Join up the two push buttons so that holding either one down makes it go dark. Electricity takes the easy way: give it a way round the LED.",
      done: "Pressing a button gives the electricity an easier way than the LED, so hardly any goes through the LED.",
    },
    keeps: [1, 2, 3, 4],
  },
];
