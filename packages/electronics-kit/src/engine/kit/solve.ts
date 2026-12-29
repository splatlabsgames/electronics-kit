// The Electronics kit's sums: what the electricity does in anything a student joins up.
//
// Every junction has a push (its volts), and the sums find the pushes at which
// what flows into each junction is what flows out of it. That is one equation
// for each junction, all solved together ("nodal analysis"). An LED and a
// transistor do not let through an even share of the push, so the sums are
// done over and over, each time nearer, until they stop changing.
//
// Three things keep them from breaking on a student's wiring: a wire is a
// tiny resistor and not nothing, a battery has a little resistance of its
// own, and every junction leaks a touch to the ground junction. So a short is
// a very big current, and a loose end is no current, and neither is an error.
//
// Pure: numbers only. It knows nothing of the kit's parts or boards.

export type KitElement =
  /** Lets current through from `a` to `b`, evenly with the push across it. */
  | { kind: "resistor"; a: number; b: number; ohms: number }
  /** A battery: pushes out of `plus`, with a little resistance of its own. */
  | { kind: "source"; plus: number; minus: number; volts: number; ohms: number }
  /**
   * Lets current through one way only, from `a` to `b`, and hardly any until
   * the push across it is high enough. `saturation` and `slope` set how high.
   */
  | { kind: "diode"; a: number; b: number; saturation: number; slope: number }
  /**
   * A transistor (NPN): a little current into `base` lets `gain` times as
   * much through from `collector` to `emitter`. It is two diodes back to
   * back, each steering current in the other (the Ebers-Moll sums).
   */
  | {
      kind: "transistor";
      collector: number;
      base: number;
      emitter: number;
      saturation: number;
      slope: number;
      gain: number;
    };

export type KitSolved = {
  /** The push at each junction, over the ground junction's. */
  volts: number[];
  /**
   * The current in each element, in amps: from `a` to `b`, for a source out
   * of its plus end, and for a transistor into its collector.
   */
  amps: number[];
  /** The sums stopped changing. */
  settled: boolean;
};

/** What every junction leaks to ground, in siemens. */
const LEAK = 1e-9;
const MOST_PASSES = 200;
/** Volts. Nearer than this is the same. */
const CLOSE = 1e-6;
/** The most a diode's `e` is raised to, so its current is never infinite. */
const MOST_POWER = 80;

/**
 * Solves the rows of `matrix`, each with its answer in the last place, by
 * taking one unknown out of every row below in turn. Changes `matrix`.
 */
function eliminate(matrix: Float64Array[]): number[] {
  const size = matrix.length;
  for (let column = 0; column < size; column += 1) {
    // The row with the biggest number in this column goes first: it loses
    // the least in the dividing.
    let best = column;
    for (let row = column + 1; row < size; row += 1)
      if (Math.abs(matrix[row]![column]!) > Math.abs(matrix[best]![column]!))
        best = row;
    const top = matrix[best]!;
    matrix[best] = matrix[column]!;
    matrix[column] = top;
    const pivot = top[column]!;
    if (pivot === 0) continue;
    for (let row = column + 1; row < size; row += 1) {
      const under = matrix[row]!;
      const share = under[column]! / pivot;
      if (share === 0) continue;
      for (let each = column; each <= size; each += 1)
        under[each]! -= share * top[each]!;
    }
  }
  const answer = new Array<number>(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    const line = matrix[row]!;
    let left = line[size]!;
    for (let each = row + 1; each < size; each += 1)
      left -= line[each]! * answer[each]!;
    answer[row] = line[row] === 0 ? 0 : left / line[row]!;
  }
  return answer;
}

/**
 * Keeps a diode's push from jumping too far in one pass: its current grows
 * so fast with push that a big jump sends the sums the wrong way. (SPICE's
 * "pnjlim".)
 */
function limitDiode(
  next: number,
  was: number,
  slope: number,
  saturation: number,
): number {
  const steep = slope * Math.log(slope / (Math.SQRT2 * saturation));
  if (next <= steep || Math.abs(next - was) <= 2 * slope) return next;
  if (was <= 0) return slope * Math.log(next / slope);
  const grow = 1 + (next - was) / slope;
  return grow > 0 ? was + slope * Math.log(grow) : steep;
}

function diodeAmps(volts: number, saturation: number, slope: number): number {
  return saturation * (Math.exp(Math.min(volts / slope, MOST_POWER)) - 1);
}

/** What a transistor lets through backwards, collector and emitter swapped. */
const BACK_GAIN = 1;

type Transistor = Extract<KitElement, { kind: "transistor" }>;

/**
 * The current into a transistor's collector and into its base, with these
 * pushes from base to emitter and from base to collector.
 */
export function transistorAmps(
  element: Transistor,
  toEmitter: number,
  toCollector: number,
): { collector: number; base: number } {
  const forward = diodeAmps(toEmitter, element.saturation, element.slope);
  const back = diodeAmps(toCollector, element.saturation, element.slope);
  return {
    collector: forward - back * (1 + 1 / BACK_GAIN),
    base: forward / element.gain + back / BACK_GAIN,
  };
}

/**
 * The push at every junction and the current in every element. `junctions`
 * is how many there are; `ground` is the one the others are measured from.
 * `near` is the pushes a moment ago, when they are known: the sums start
 * from them, and are done sooner.
 */
export function solveKit(
  junctions: number,
  ground: number,
  elements: readonly KitElement[],
  near?: readonly number[],
): KitSolved {
  const size = Math.max(0, junctions - 1);
  /** A junction's row in the sums. Ground has none. */
  const rowOf = (junction: number) =>
    junction === ground ? -1 : junction < ground ? junction : junction - 1;
  const start = near?.length === junctions ? near : null;
  let volts = start ? [...start] : new Array<number>(junctions).fill(0);
  /** The push from one junction to another at the start. */
  const startAcross = (from: number, to: number) =>
    start ? start[from]! - start[to]! : 0;
  /**
   * The push across each diode that its last pass was worked out at. For a
   * transistor, from its base to its emitter.
   */
  const across = elements.map((element) =>
    element.kind === "diode"
      ? startAcross(element.a, element.b)
      : element.kind === "transistor"
        ? startAcross(element.base, element.emitter)
        : 0,
  );
  /** And from each transistor's base to its collector. */
  const acrossBack = elements.map((element) =>
    element.kind === "transistor"
      ? startAcross(element.base, element.collector)
      : 0,
  );
  let settled = false;

  for (let pass = 0; pass < MOST_PASSES && !settled; pass += 1) {
    const matrix = Array.from({ length: size }, (_, row) => {
      const line = new Float64Array(size + 1);
      line[row] = LEAK;
      return line;
    });
    /** `siemens` of letting-through between two junctions. */
    const join = (a: number, b: number, siemens: number) => {
      const rowA = rowOf(a);
      const rowB = rowOf(b);
      if (rowA >= 0) matrix[rowA]![rowA]! += siemens;
      if (rowB >= 0) matrix[rowB]![rowB]! += siemens;
      if (rowA >= 0 && rowB >= 0) {
        matrix[rowA]![rowB]! -= siemens;
        matrix[rowB]![rowA]! -= siemens;
      }
    };
    /** `amps` taken out of junction `a` and put into junction `b`. */
    const carry = (a: number, b: number, amps: number) => {
      const rowA = rowOf(a);
      const rowB = rowOf(b);
      if (rowA >= 0) matrix[rowA]![size]! -= amps;
      if (rowB >= 0) matrix[rowB]![size]! += amps;
    };
    elements.forEach((element, index) => {
      if (element.kind === "resistor") {
        join(element.a, element.b, 1 / element.ohms);
      } else if (element.kind === "source") {
        join(element.plus, element.minus, 1 / element.ohms);
        carry(element.minus, element.plus, element.volts / element.ohms);
      } else if (element.kind === "diode") {
        // A diode, for this pass, is a straight line: the slope of its
        // curve at the push it was last at.
        const at = across[index]!;
        const { saturation, slope } = element;
        const amps = diodeAmps(at, saturation, slope);
        const siemens = (amps + saturation) / slope;
        join(element.a, element.b, siemens);
        carry(element.a, element.b, amps - siemens * at);
      } else {
        // A transistor is two such lines, and each one's current also
        // shows up at the third leg.
        const { collector, base, emitter, saturation, slope, gain } = element;
        const toEmitter = across[index]!;
        const toCollector = acrossBack[index]!;
        const now = transistorAmps(element, toEmitter, toCollector);
        const forward =
          (diodeAmps(toEmitter, saturation, slope) + saturation) / slope;
        const back =
          (diodeAmps(toCollector, saturation, slope) + saturation) / slope;
        const backOut = back * (1 + 1 / BACK_GAIN);
        const baseIn = forward / gain;
        const baseBack = back / BACK_GAIN;
        // The current into the collector, and into the base, as sums of the
        // three legs' pushes and a part that does not change.
        const intoCollector = {
          base: forward - backOut,
          emitter: -forward,
          collector: backOut,
          rest: now.collector - forward * toEmitter + backOut * toCollector,
        };
        const intoBase = {
          base: baseIn + baseBack,
          emitter: -baseIn,
          collector: -baseBack,
          rest: now.base - baseIn * toEmitter - baseBack * toCollector,
        };
        const rows = [
          { row: rowOf(collector), sums: [intoCollector], sign: 1 },
          { row: rowOf(base), sums: [intoBase], sign: 1 },
          // What goes in at the other two comes out at the emitter.
          { row: rowOf(emitter), sums: [intoCollector, intoBase], sign: -1 },
        ];
        for (const { row, sums, sign } of rows) {
          if (row < 0) continue;
          const line = matrix[row]!;
          for (const sum of sums) {
            if (rowOf(base) >= 0) line[rowOf(base)]! += sign * sum.base;
            if (rowOf(emitter) >= 0)
              line[rowOf(emitter)]! += sign * sum.emitter;
            if (rowOf(collector) >= 0)
              line[rowOf(collector)]! += sign * sum.collector;
            line[size]! -= sign * sum.rest;
          }
        }
      }
    });

    const answer = eliminate(matrix);
    const next = volts.map((_, junction) =>
      junction === ground ? 0 : (answer[rowOf(junction)] ?? 0),
    );
    let change = 0;
    next.forEach((value, junction) => {
      change = Math.max(change, Math.abs(value - volts[junction]!));
    });
    /** A diode's next push, held back, and counted as a change if it was. */
    const held = (
      raw: number,
      was: number,
      element: { slope: number; saturation: number },
    ) => {
      const limited = limitDiode(raw, was, element.slope, element.saturation);
      change = Math.max(change, Math.abs(limited - raw));
      return limited;
    };
    elements.forEach((element, index) => {
      if (element.kind === "diode") {
        across[index] = held(
          next[element.a]! - next[element.b]!,
          across[index]!,
          element,
        );
      } else if (element.kind === "transistor") {
        const base = next[element.base]!;
        across[index] = held(
          base - next[element.emitter]!,
          across[index]!,
          element,
        );
        acrossBack[index] = held(
          base - next[element.collector]!,
          acrossBack[index]!,
          element,
        );
      }
    });
    volts = next;
    settled = change < CLOSE;
  }

  const amps = elements.map((element) => {
    if (element.kind === "resistor")
      return (volts[element.a]! - volts[element.b]!) / element.ohms;
    if (element.kind === "source")
      return (
        (element.volts - (volts[element.plus]! - volts[element.minus]!)) /
        element.ohms
      );
    if (element.kind === "transistor")
      return transistorAmps(
        element,
        volts[element.base]! - volts[element.emitter]!,
        volts[element.base]! - volts[element.collector]!,
      ).collector;
    return diodeAmps(
      volts[element.a]! - volts[element.b]!,
      element.saturation,
      element.slope,
    );
  });
  return { volts, amps, settled };
}
