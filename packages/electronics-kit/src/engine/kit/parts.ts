// The Electronics kit's parts. A part with legs comes from a drawer, as often as the student
// likes, and each leg goes on a junction. What is built into the kit (the
// battery, a knob, a switch, a push button, a buzzer, a meter, a light
// sensor) has ports of its own, and is in boards.ts.
//
// Pure: what each part is, and the numbers its sums need.

import type { CircuitLevel } from "../circuit";

/** One way a part can be: a resistor's size, an LED's or a wire's color. */
export type KitPick = {
  id: string;
  /** Its name in the part's settings. */
  name: string;
};

export type KitPart = {
  id: string;
  /** Its name on its tile and in the block's words. */
  name: string;
  /** The drawer its tile is in. */
  drawer: string;
  /** What it is, in a line, under its name in the drawer. */
  about: string;
  /** Its legs, in the order they are placed. Each goes on a junction. */
  legs: readonly string[];
  /** It works one way round only, so it can be flipped. */
  oneWay: boolean;
  /** What its settings call its picks: "Size", "Color". */
  picksName: string;
  picks: readonly KitPick[];
};

/** The colors a wire comes in. A new wire takes the next one. */
export const KIT_WIRE_COLORS = [
  { id: "yellow", name: "Yellow" },
  { id: "blue", name: "Blue" },
  { id: "red", name: "Red" },
  { id: "green", name: "Green" },
  { id: "white", name: "White" },
] as const satisfies readonly KitPick[];

/** A resistor's sizes, for a board that shows no numbers. */
export const KIT_RESISTOR_SIZES = [
  { id: "small", name: "Small", ohms: 220 },
  { id: "medium", name: "Medium", ohms: 1000 },
  { id: "big", name: "Big", ohms: 10_000 },
] as const satisfies readonly (KitPick & { ohms: number })[];

/**
 * A resistor's values, in ohms, for a board that shows numbers. A value's
 * id is its ohms.
 */
export const KIT_RESISTOR_VALUES = [
  { id: "100", name: "100 ohms", ohms: 100 },
  { id: "470", name: "470 ohms", ohms: 470 },
  { id: "1000", name: "1,000 ohms", ohms: 1000 },
  { id: "10000", name: "10,000 ohms", ohms: 10_000 },
  { id: "47000", name: "47,000 ohms", ohms: 47_000 },
  { id: "100000", name: "100,000 ohms", ohms: 100_000 },
] as const satisfies readonly (KitPick & { ohms: number })[];

/**
 * An LED's colors. Each needs its own push before it lights: `saturation`
 * and `slope` put red's at about 1.8 volts and green's at about 2.1.
 */
export const KIT_LED_COLORS = [
  { id: "red", name: "Red", saturation: 2.3e-18, slope: 0.05 },
  { id: "green", name: "Green", saturation: 5.7e-21, slope: 0.05 },
] as const satisfies readonly (KitPick & {
  saturation: number;
  slope: number;
})[];

/**
 * A capacitor's sizes. With the big resistor, the small one fills in about a
 * tenth of a second, the medium one in about a second, and the big one in
 * about ten.
 */
export const KIT_CAPACITOR_SIZES = [
  { id: "tiny", name: "Tiny", value: "0.1 microfarads", farads: 0.000_000_1 },
  { id: "small", name: "Small", value: "10 microfarads", farads: 0.000_01 },
  { id: "medium", name: "Medium", value: "100 microfarads", farads: 0.000_1 },
  { id: "big", name: "Big", value: "1,000 microfarads", farads: 0.001 },
] as const satisfies readonly (KitPick & {
  /** Its name on a board that shows numbers. */
  value: string;
  farads: number;
})[];

/** What an LED sign shows: a word or a shape, never typed. */
export const KIT_SIGN_SHOWS = [
  { id: "hi", name: "HI" },
  { id: "wow", name: "WOW" },
  { id: "star", name: "Star" },
  { id: "heart", name: "Heart" },
  { id: "smiley", name: "Smiley" },
  { id: "arrow", name: "Arrow" },
] as const satisfies readonly KitPick[];

/** A mini lava lamp's colors. */
export const KIT_LAMP_COLORS = [
  { id: "purple", name: "Purple" },
  { id: "green", name: "Green" },
  { id: "orange", name: "Orange" },
] as const satisfies readonly KitPick[];

/** The drawer the fun parts are in. */
export const KIT_FUN_DRAWER = "Fun";

export const KIT_PARTS = [
  {
    id: "wire",
    name: "Wire",
    drawer: "Wires",
    about: "Joins two junctions.",
    legs: ["one end", "other end"],
    oneWay: false,
    picksName: "Color",
    picks: KIT_WIRE_COLORS,
  },
  {
    id: "resistor",
    name: "Resistor",
    drawer: "Resistors",
    about: "Holds electricity back. A bigger one holds back more.",
    legs: ["one end", "other end"],
    oneWay: false,
    picksName: "Size",
    picks: KIT_RESISTOR_SIZES,
  },
  {
    id: "led",
    name: "LED",
    drawer: "LEDs",
    about: "A small light. It works one way round only.",
    legs: ["plus leg", "minus leg"],
    oneWay: true,
    picksName: "Color",
    picks: KIT_LED_COLORS,
  },
  {
    id: "capacitor",
    name: "Capacitor",
    drawer: "Capacitors",
    about:
      "Fills up with electricity, and gives it back. A bigger one holds more.",
    legs: ["plus leg", "minus leg"],
    oneWay: true,
    picksName: "Size",
    picks: KIT_CAPACITOR_SIZES,
  },
  {
    id: "diode",
    name: "Diode",
    drawer: "Diodes",
    about: "Lets electricity through one way only.",
    legs: ["plus leg", "minus leg"],
    oneWay: true,
    picksName: "Kind",
    picks: [{ id: "diode", name: "Diode" }],
  },
  {
    id: "transistor",
    name: "Transistor",
    drawer: "Transistors",
    about:
      "A switch that electricity works: a little into its base lets a lot through from its collector to its emitter.",
    legs: ["collector", "base", "emitter"],
    oneWay: false,
    picksName: "Kind",
    picks: [{ id: "npn", name: "NPN" }],
  },
  {
    id: "timer",
    name: "Timer chip",
    drawer: "Chips",
    about:
      "Turns its out leg on and off, over and over. Two resistors and a capacitor set how fast.",
    // The legs of a real 555 timer, in its own order.
    legs: [
      "minus leg",
      "trigger",
      "out",
      "reset",
      "control",
      "threshold",
      "discharge",
      "plus leg",
    ],
    oneWay: false,
    picksName: "Kind",
    picks: [{ id: "timer", name: "Timer" }],
  },
  {
    id: "gates",
    name: "Gate chip",
    drawer: "Chips",
    about:
      "Four NAND gates in one chip. A gate's out leg is off only while both its in legs are on.",
    // The legs of a real 4011 chip, in its own order.
    legs: [
      "gate 1 in A",
      "gate 1 in B",
      "gate 1 out",
      "gate 2 out",
      "gate 2 in A",
      "gate 2 in B",
      "minus leg",
      "gate 3 in A",
      "gate 3 in B",
      "gate 3 out",
      "gate 4 out",
      "gate 4 in A",
      "gate 4 in B",
      "plus leg",
    ],
    oneWay: false,
    picksName: "Kind",
    picks: [{ id: "nand", name: "NAND" }],
  },
  // The fun parts. Each is a real part in the sums, and works only when the circuit is right.
  {
    id: "fan",
    name: "Mini fan",
    drawer: KIT_FUN_DRAWER,
    about:
      "Spins faster with more electricity. The other way round, it spins the other way.",
    legs: ["red leg", "black leg"],
    oneWay: true,
    picksName: "Kind",
    picks: [{ id: "fan", name: "Fan" }],
  },
  {
    id: "sign",
    name: "LED sign",
    drawer: KIT_FUN_DRAWER,
    about:
      "LEDs in a row that show a word or a shape. It needs twice an LED's push, and a resistor.",
    legs: ["plus leg", "minus leg"],
    oneWay: true,
    picksName: "Shows",
    picks: KIT_SIGN_SHOWS,
  },
  {
    id: "lamp",
    name: "Mini lava lamp",
    drawer: KIT_FUN_DRAWER,
    about: "Warms up with electricity. The warmer it is, the faster it flows.",
    legs: ["one end", "other end"],
    oneWay: false,
    picksName: "Color",
    picks: KIT_LAMP_COLORS,
  },
  {
    id: "launcher",
    name: "Mini rocket launcher",
    drawer: KIT_FUN_DRAWER,
    about:
      "Launches on one big gulp of electricity, all at once. A full capacitor has one.",
    legs: ["one end", "other end"],
    oneWay: false,
    picksName: "Kind",
    picks: [{ id: "rocket", name: "Rocket" }],
  },
] as const satisfies readonly KitPart[];

/**
 * Where each gate of the gate chip has its legs, counted from 0 in the
 * chip's own order: its two in legs and its out leg.
 */
export const GATE_LEGS = [
  { a: 0, b: 1, out: 2 },
  { a: 4, b: 5, out: 3 },
  { a: 7, b: 8, out: 9 },
  { a: 11, b: 12, out: 10 },
] as const;
/** The gate chip's minus and plus legs, and the timer chip's legs. */
export const GATES_MINUS = 6;
export const GATES_PLUS = 13;
export const TIMER_LEGS = {
  minus: 0,
  trigger: 1,
  out: 2,
  reset: 3,
  threshold: 5,
  discharge: 6,
  plus: 7,
} as const;

export type KitPartId = (typeof KIT_PARTS)[number]["id"];

export function kitPart(id: KitPartId): KitPart {
  return KIT_PARTS.find((part) => part.id === id)!;
}

/**
 * The ways a part can be on a board: its sizes in words, or on a board that
 * shows `numbers`, a resistor's values in ohms and a capacitor's in
 * microfarads.
 */
export function partPicks(
  part: KitPartId,
  numbers: boolean,
): readonly KitPick[] {
  if (numbers && part === "resistor") return KIT_RESISTOR_VALUES;
  if (numbers && part === "capacitor")
    return KIT_CAPACITOR_SIZES.map((size) => ({
      id: size.id,
      name: size.value,
    }));
  return kitPart(part).picks;
}

/** What a part's settings call its picks: "Size", "Color", "Value". */
export function picksName(part: KitPartId, numbers: boolean): string {
  return numbers && (part === "resistor" || part === "capacitor")
    ? "Value"
    : kitPart(part).picksName;
}

/** A plain diode: about 0.7 volts across it when it is letting through. */
export const DIODE = { saturation: 2.5e-9, slope: 0.05 } as const;

/**
 * A transistor. No two real ones are quite the same, and `uneven` makes ours
 * a touch different by number too: two that were the same to the last digit
 * would balance for ever where real ones tip over and blink.
 */
export function transistorNumbers(id: number): {
  saturation: number;
  slope: number;
  gain: number;
} {
  const uneven = 1 + 0.02 * (id % 5);
  return { saturation: 1e-14 * uneven, slope: 0.025_85, gain: 100 };
}

/** A wire's resistance, in ohms: tiny, and not nothing (solve.ts). */
export const WIRE_OHMS = 0.01;
/** A battery's own resistance, in ohms. */
export const BATTERY_OHMS = 0.5;
/** The least a knob holds back, turned all the way up, in ohms. */
export const KNOB_LEAST_OHMS = 1;

/** Amps. Less than this in a part is none. */
export const AMPS_ON = 0.0001;
/** From this much, an LED is bright. */
export const AMPS_BRIGHT = 0.006;
/** From this much, it is extra bright. */
export const AMPS_EXTRA = 0.02;
/** More than this burns an LED out. */
export const AMPS_BURN = 0.03;
/** More than this out of a battery is too hot: a short. */
export const AMPS_HOT = 0.5;
/** Volts the wrong way across an LED or a diode that say it is the wrong way round. */
export const VOLTS_BACKWARDS = 0.5;
/**
 * Volts the wrong way across a capacitor that say it is the wrong way
 * round. More than an LED's: in a blinker a capacitor has a little the
 * wrong way across it for a moment, and that is as it should be.
 */
export const VOLTS_CAPACITOR_BACKWARDS = 1.5;
/** A buzzer's resistance, in ohms. */
export const BUZZER_OHMS = 300;
/** From this much in it, a buzzer sounds. */
export const AMPS_BUZZ = 0.003;
/** A meter's resistance, in ohms: so much that it hardly changes the board. */
export const METER_OHMS = 1_000_000;
/** A speaker's coil, and how much has to change in it to move it. */
export const SPEAKER_OHMS = 64;
export const AMPS_SPEAK = 0.001;
/** A relay's coil, and the current that pulls it in and that lets it go. */
export const RELAY_OHMS = 150;
export const AMPS_RELAY_ON = 0.025;
export const AMPS_RELAY_OFF = 0.012;
/** What a number display takes to light, and what each of its ends takes. */
export const DISPLAY_OHMS = 1000;
export const DISPLAY_END_OHMS = 10_000;
/** Volts. A display end with more on it counts, and a display with less is dark. */
export const DISPLAY_ON_VOLTS = 1.5;
/** A chip's out leg, what a chip takes to run, and the least volts it runs on. */
export const CHIP_OUT_OHMS = 20;
export const CHIP_OHMS = 15_000;
export const CHIP_LEAST_VOLTS = 2;
/** What holds a gate's in leg off, and a timer's reset leg on, with nothing joined. */
export const CHIP_IN_OHMS = 1_000_000;
export const TIMER_RESET_OHMS = 100_000;
/** Volts. A timer's reset leg lower than this turns its out leg off. */
export const TIMER_RESET_VOLTS = 0.7;
/** A light sensor's resistance in the dark, and in bright light, in ohms. */
export const LIGHT_DARK_OHMS = 100_000;
export const LIGHT_BRIGHT_OHMS = 500;

/** A mini fan's motor, in ohms, and the current it starts to turn at. */
export const FAN_OHMS = 30;
export const AMPS_FAN = 0.01;
/** From this much, a fan spins as fast as it goes. */
export const AMPS_FAN_FAST = 0.1;
/**
 * An LED sign: LEDs two in a row, so it needs twice a red LED's push before
 * it lights (about 3.6 volts). Too much burns it out, as it does an LED.
 */
export const SIGN = { saturation: 2.3e-18, slope: 0.1 } as const;
/** A mini lava lamp's heater, in ohms, and the current it starts to warm at. */
export const LAMP_OHMS = 150;
export const AMPS_LAMP = 0.002;
/** From this much, a lamp is as warm as it gets. */
export const AMPS_LAMP_FULL = 0.025;
/**
 * A mini rocket launcher's fuse, in ohms. It lights on a gulp: `LAUNCH_GULP`
 * coulombs through it while the current is `AMPS_LAUNCH` or more. That is
 * more than a battery may give (`AMPS_HOT`), so only a capacitor emptied
 * into it does it, and only a big one holds enough.
 */
export const LAUNCHER_OHMS = 5;
export const AMPS_LAUNCH = 0.6;
export const LAUNCH_GULP = 0.001;
/** From this much, a launcher's fuse fizzes. */
export const AMPS_FIZZ = 0.1;

/** How fast a fan spins with this much in it: -1 to 1, by which way. */
export function fanSpin(amps: number): number {
  const size = Math.abs(amps);
  if (size < AMPS_FAN) return 0;
  return Math.sign(amps) * Math.min(1, size / AMPS_FAN_FAST);
}

/** How warm a lava lamp gets with this much in it: 0 to 1. */
export function lampWarmth(amps: number): number {
  const over = (Math.abs(amps) - AMPS_LAMP) / (AMPS_LAMP_FULL - AMPS_LAMP);
  return Math.min(1, Math.max(0, over));
}

/** Whether a part is one of the Fun drawer's. */
export function isFunPart(part: KitPartId): boolean {
  return kitPart(part).drawer === KIT_FUN_DRAWER;
}

/** What a light sensor holds back with this much light on it, 0 to 1. */
export function lightOhms(light: number): number {
  // Evenly by ratio, as a real one's does.
  return LIGHT_DARK_OHMS * (LIGHT_BRIGHT_OHMS / LIGHT_DARK_OHMS) ** light;
}

/** How hard this much current works an LED, and how fast a wire's dots go. */
export function ampsLevel(amps: number): CircuitLevel {
  const size = Math.abs(amps);
  if (size < AMPS_ON) return "off";
  if (size < AMPS_BRIGHT) return "dim";
  return size < AMPS_EXTRA ? "bright" : "extra";
}

export function resistorOhms(pick: string): number {
  return (
    KIT_RESISTOR_SIZES.find((size) => size.id === pick) ??
    KIT_RESISTOR_VALUES.find((value) => value.id === pick) ??
    KIT_RESISTOR_SIZES[0]
  ).ohms;
}

export function capacitorFarads(pick: string): number {
  return (
    KIT_CAPACITOR_SIZES.find((size) => size.id === pick) ??
    KIT_CAPACITOR_SIZES[1]
  ).farads;
}

export function ledColor(pick: string): (typeof KIT_LED_COLORS)[number] {
  return KIT_LED_COLORS.find((color) => color.id === pick) ?? KIT_LED_COLORS[0];
}
