// One pixel: a screen's pixel is three tiny lights, red, green and blue, each
// set from 0 (off) to 255 (full). The eye mixes them into one color. Pure:
// the colors to match and how close a mix is.

/** Red, green and blue, each from 0 to 255. */
export type Rgb = readonly [number, number, number];

export const PIXEL_CHANNELS = ["red", "green", "blue"] as const;

/** The brightest a sub-pixel goes: the biggest number in one byte. */
export const PIXEL_MAX = 255;

export type PixelTarget = {
  /** Its name to the student, such as "Yellow". */
  name: string;
  rgb: Rgb;
};

/** The colors that have a name to ask for them by. */
export const PIXEL_COLORS: readonly (PixelTarget & { id: string })[] = [
  { id: "red", name: "Red", rgb: [255, 0, 0] },
  { id: "green", name: "Green", rgb: [0, 255, 0] },
  { id: "blue", name: "Blue", rgb: [0, 0, 255] },
  { id: "yellow", name: "Yellow", rgb: [255, 255, 0] },
  { id: "cyan", name: "Cyan", rgb: [0, 255, 255] },
  { id: "magenta", name: "Magenta", rgb: [255, 0, 255] },
  { id: "white", name: "White", rgb: [255, 255, 255] },
  { id: "black", name: "Black", rgb: [0, 0, 0] },
  { id: "gray", name: "Gray", rgb: [128, 128, 128] },
  { id: "orange", name: "Orange", rgb: [255, 128, 0] },
  { id: "purple", name: "Purple", rgb: [128, 0, 255] },
  { id: "pink", name: "Pink", rgb: [255, 128, 192] },
];

/** A channel may be this far off and still match: eyes can't tell. */
export const PIXEL_SLACK = 40;

export function rgbHex(rgb: Rgb): string {
  return `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

/** A color by its name ("yellow") or as "#rrggbb". Null when it is neither. */
export function pixelColor(written: string): PixelTarget | null {
  const plain = written.trim().toLowerCase();
  const named = PIXEL_COLORS.find(
    (color) => color.id === plain || (plain === "grey" && color.id === "gray"),
  );
  if (named) return { name: named.name, rgb: named.rgb };
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(plain);
  if (!hex) return null;
  return {
    name: plain,
    rgb: [
      Number.parseInt(hex[1]!, 16),
      Number.parseInt(hex[2]!, 16),
      Number.parseInt(hex[3]!, 16),
    ],
  };
}

/** True when every one of the three lights is close enough. */
export function pixelMatches(
  target: Rgb,
  made: Rgb,
  slack: number = PIXEL_SLACK,
): boolean {
  return target.every(
    (value, index) => Math.abs(value - made[index]!) <= slack,
  );
}

/**
 * What to change, for the light that is furthest off: "Turn the red up." or
 * "Turn the blue down.". Null when the mix matches.
 */
export function pixelHint(target: Rgb, made: Rgb): string | null {
  if (pixelMatches(target, made)) return null;
  let worst = 0;
  for (let index = 1; index < 3; index += 1)
    if (
      Math.abs(target[index]! - made[index]!) >
      Math.abs(target[worst]! - made[worst]!)
    )
      worst = index;
  const up = target[worst]! > made[worst]!;
  return `Turn the ${PIXEL_CHANNELS[worst]} ${up ? "up" : "down"}.`;
}
