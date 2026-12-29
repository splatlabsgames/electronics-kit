// Bit switches: a row of 1 to 8 switches, each worth twice the one on
// its right. The ones that are on add up to a number. Pure: the sums only.

/** A byte has 8 bits, so a row has at most 8 switches. */
export const MAX_BITS = 8;

/** What each switch is worth, left to right: 8, 4, 2, 1 for four. */
export function bitWorths(count: number): number[] {
  return Array.from({ length: count }, (_, index) => 2 ** (count - 1 - index));
}

/** The biggest number a row of switches can make: 255 for eight. */
export function biggestBitsValue(count: number): number {
  return 2 ** count - 1;
}

/** The number the switches make: what the ones that are on are worth. */
export function bitsValue(switches: readonly boolean[]): number {
  const worths = bitWorths(switches.length);
  return switches.reduce(
    (total, on, index) => total + (on ? worths[index]! : 0),
    0,
  );
}

/** The switches that make a number, left to right. */
export function bitsOf(value: number, count: number): boolean[] {
  return bitWorths(count).map((worth) => Math.floor(value / worth) % 2 === 1);
}

/** The sum the switches show, such as "8 + 4 + 1 = 13". */
export function bitsSum(switches: readonly boolean[]): string {
  const worths = bitWorths(switches.length).filter(
    (_, index) => switches[index],
  );
  const total = bitsValue(switches);
  return worths.length > 1 ? `${worths.join(" + ")} = ${total}` : `${total}`;
}

/**
 * The letter, digit or sign a number stands for in ASCII, the code nearly
 * every computer uses for plain letters: 65 is "A". Null when the number has
 * none to show (under 32, or over 126).
 */
export function letterOf(value: number): string | null {
  return value >= 32 && value <= 126 ? String.fromCharCode(value) : null;
}

/** A letter's number, or null when it isn't one plain letter, digit or sign. */
export function letterCode(letter: string): number | null {
  if (letter.length !== 1) return null;
  const code = letter.charCodeAt(0);
  return code >= 32 && code <= 126 ? code : null;
}
