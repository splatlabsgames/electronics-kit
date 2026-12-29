// A tiny pretend CPU. It has a short program, a few memory boxes that each
// hold a number from 0 to 255, and one working box. It does one instruction
// at a time, then goes on to the next line, as a real CPU does.
//
// The instructions are a real CPU's simplest ones, in plain words: load, add,
// take away, store, jump, jump if zero, and stop. Programs are ours, picked
// by name. Some are only to watch; some are puzzles, where the student
// changes a box or a line so that a box ends up holding a number.
//
// Pure: the machine and its programs. Boxes and lines count from 1.

export const CPU_OPS = [
  "load",
  "add",
  "take",
  "store",
  "jump",
  "jumpzero",
  "stop",
] as const;
export type CpuOp = (typeof CPU_OPS)[number];

/** One line of a program. `n` is a box, or a line to jump to; 0 for stop. */
export type CpuInstruction = { op: CpuOp; n: number };

/** A box holds one byte: 0 to 255. */
export const CPU_BOX_MAX = 255;

/** A run is stopped after this many steps: the program never ends. */
export const CPU_STEP_LIMIT = 400;

export type CpuProgram = {
  id: string;
  /** Its name in the title bar. */
  name: string;
  /** What it does, in a line. */
  about: string;
  /** What is in each memory box at the start, box 1 first. */
  boxes: readonly number[];
  lines: readonly CpuInstruction[];
  /** A puzzle: what the student may change, and where it must end. */
  puzzle?: {
    /** What to do, in a sentence or two. */
    says: string;
    /** The memory boxes the student may change. */
    boxes?: readonly number[];
    /** The lines the student may change. */
    lines?: readonly number[];
    /** The program must stop with this box holding this number. */
    goal: { box: number; value: number };
  };
};

export type CpuState = {
  /** The line it does next. */
  line: number;
  /** The CPU's own working box. */
  working: number;
  /** The memory boxes, box 1 first. */
  boxes: number[];
  stopped: boolean;
  /** How many instructions it has done. */
  steps: number;
};

export type CpuStep = {
  state: CpuState;
  /** What just happened, in a sentence. */
  said: string;
  /** The memory box that was changed, if one was. */
  changedBox: number | null;
};

/** Whether an instruction names a box (and not a line, or nothing). */
export function cpuOpUsesBox(op: CpuOp): boolean {
  return op === "load" || op === "add" || op === "take" || op === "store";
}

/** An instruction as the program shows it: "Add box 2". */
export function instructionWords(instruction: CpuInstruction): string {
  switch (instruction.op) {
    case "load":
      return `Load box ${instruction.n}`;
    case "add":
      return `Add box ${instruction.n}`;
    case "take":
      return `Take away box ${instruction.n}`;
    case "store":
      return `Store in box ${instruction.n}`;
    case "jump":
      return `Jump to line ${instruction.n}`;
    case "jumpzero":
      return `If zero, jump to line ${instruction.n}`;
    case "stop":
      return "Stop";
  }
}

/** An instruction's name by itself, for a list to pick from. */
export const CPU_OP_NAMES: Record<CpuOp, string> = {
  load: "Load box",
  add: "Add box",
  take: "Take away box",
  store: "Store in box",
  jump: "Jump to line",
  jumpzero: "If zero, jump to line",
  stop: "Stop",
};

export function cpuStart(boxes: readonly number[]): CpuState {
  return { line: 1, working: 0, boxes: [...boxes], stopped: false, steps: 0 };
}

/** Does the next instruction. A stopped CPU stays as it is. */
export function cpuStep(
  lines: readonly CpuInstruction[],
  state: CpuState,
): CpuStep {
  if (state.stopped)
    return { state, said: "The CPU has stopped.", changedBox: null };
  const instruction = lines[state.line - 1];
  const next: CpuState = {
    ...state,
    boxes: [...state.boxes],
    steps: state.steps + 1,
    line: state.line + 1,
  };
  if (!instruction) {
    next.stopped = true;
    next.line = state.line;
    return {
      state: next,
      said: "There are no more lines, so the CPU stopped.",
      changedBox: null,
    };
  }
  const box = instruction.n;
  const inBox = state.boxes[box - 1] ?? 0;
  switch (instruction.op) {
    case "load":
      next.working = inBox;
      return {
        state: next,
        said: `It copied ${inBox} from box ${box} into the working box.`,
        changedBox: null,
      };
    case "add": {
      const sum = state.working + inBox;
      next.working = sum % (CPU_BOX_MAX + 1);
      return {
        state: next,
        said:
          sum > CPU_BOX_MAX
            ? `${state.working} + ${inBox} is ${sum}. That is too big for one box, so it rolled over to ${next.working}.`
            : `${state.working} + ${inBox} = ${sum}. The working box holds ${sum}.`,
        changedBox: null,
      };
    }
    case "take": {
      const left = state.working - inBox;
      next.working = (left + CPU_BOX_MAX + 1) % (CPU_BOX_MAX + 1);
      return {
        state: next,
        said:
          left < 0
            ? `${state.working} take away ${inBox} is under 0. A box can't go under 0, so it rolled round to ${next.working}.`
            : `${state.working} - ${inBox} = ${left}. The working box holds ${left}.`,
        changedBox: null,
      };
    }
    case "store":
      if (box >= 1 && box <= next.boxes.length)
        next.boxes[box - 1] = state.working;
      return {
        state: next,
        said: `It copied ${state.working} from the working box into box ${box}.`,
        changedBox: box,
      };
    case "jump":
      next.line = box;
      return {
        state: next,
        said: `It jumped to line ${box}.`,
        changedBox: null,
      };
    case "jumpzero":
      if (state.working === 0) {
        next.line = box;
        return {
          state: next,
          said: `The working box holds 0, so it jumped to line ${box}.`,
          changedBox: null,
        };
      }
      return {
        state: next,
        said: `The working box holds ${state.working}, not 0, so it went on to the next line.`,
        changedBox: null,
      };
    case "stop":
      next.stopped = true;
      next.line = state.line;
      return { state: next, said: "It stopped.", changedBox: null };
  }
}

/**
 * Runs to the end from where it is. `endless` is true when it was still
 * going after CPU_STEP_LIMIT steps: a loop with no way out.
 */
export function cpuRun(
  lines: readonly CpuInstruction[],
  from: CpuState,
): { steps: CpuStep[]; state: CpuState; endless: boolean } {
  const steps: CpuStep[] = [];
  let state = from;
  while (!state.stopped && state.steps < CPU_STEP_LIMIT) {
    const step = cpuStep(lines, state);
    steps.push(step);
    state = step.state;
  }
  return { steps, state, endless: !state.stopped };
}

/** True when a stopped CPU has the puzzle's box holding its number. */
export function cpuSolved(program: CpuProgram, state: CpuState): boolean {
  const goal = program.puzzle?.goal;
  return Boolean(
    goal && state.stopped && state.boxes[goal.box - 1] === goal.value,
  );
}

/**
 * A changed instruction, made safe: a box that is there, or a line that is
 * there. Anything else goes back to the nearest that is.
 */
export function cpuInstruction(
  op: CpuOp,
  n: number,
  program: Pick<CpuProgram, "boxes" | "lines">,
): CpuInstruction {
  if (op === "stop") return { op, n: 0 };
  const most = cpuOpUsesBox(op) ? program.boxes.length : program.lines.length;
  const whole = Number.isFinite(n) ? Math.round(n) : 1;
  return { op, n: Math.min(most, Math.max(1, whole)) };
}

/** A number made safe for a box: whole, from 0 to 255. */
export function cpuBoxValue(value: number): number {
  const whole = Number.isFinite(value) ? Math.round(value) : 0;
  return Math.min(CPU_BOX_MAX, Math.max(0, whole));
}

const line = (op: CpuOp, n = 0): CpuInstruction => ({ op, n });

/** The programs we wrote, picked by name with `program:`. */
export const CPU_PROGRAMS: readonly CpuProgram[] = [
  {
    id: "add-two-numbers",
    name: "Add two numbers",
    about: "Adds box 1 and box 2, and puts the answer in box 3.",
    boxes: [5, 3, 0],
    lines: [line("load", 1), line("add", 2), line("store", 3), line("stop")],
  },
  {
    id: "make-ten",
    name: "Make ten",
    about: "Adds box 1 and box 2, and puts the answer in box 3.",
    boxes: [6, 0, 0],
    lines: [line("load", 1), line("add", 2), line("store", 3), line("stop")],
    puzzle: {
      says: "Change the number in box 2, so that box 3 ends up holding 10. Then press Run.",
      boxes: [2],
      goal: { box: 3, value: 10 },
    },
  },
  {
    id: "count-down",
    name: "Count down",
    about:
      "Counts box 1 down to 0. It goes round and round, taking away 1 each time.",
    boxes: [3, 1],
    lines: [
      line("load", 1),
      line("jumpzero", 6),
      line("take", 2),
      line("store", 1),
      line("jump", 2),
      line("stop"),
    ],
  },
  {
    id: "times",
    name: "Multiply by adding",
    about:
      "A CPU can multiply by adding again and again. It adds box 1 to box 3, as many times as box 2 says.",
    boxes: [4, 3, 0, 1],
    lines: [
      line("load", 2),
      line("jumpzero", 9),
      line("take", 4),
      line("store", 2),
      line("load", 3),
      line("add", 1),
      line("store", 3),
      line("jump", 1),
      line("stop"),
    ],
    puzzle: {
      says: "Change box 1 and box 2, so that box 3 ends up holding 20. Then press Run.",
      boxes: [1, 2],
      goal: { box: 3, value: 20 },
    },
  },
  {
    id: "fix-the-adder",
    name: "Fix the adder",
    about: "It should add box 1 and box 2, and put the answer in box 3.",
    boxes: [5, 3, 0],
    lines: [line("load", 1), line("take", 2), line("store", 3), line("stop")],
    puzzle: {
      says: "One line is wrong: this program should add, so box 3 should end up holding 8. Fix line 2. Then press Run.",
      lines: [2],
      goal: { box: 3, value: 8 },
    },
  },
  {
    id: "never-stops",
    name: "It never stops!",
    about: "It should count box 1 down to 0, then stop.",
    boxes: [3, 1],
    lines: [
      line("load", 1),
      line("jumpzero", 6),
      line("take", 2),
      line("store", 1),
      line("jump", 3),
      line("stop"),
    ],
    puzzle: {
      says: "This program jumps back to the wrong line, so it never checks for zero and never stops. Fix line 5, so that it stops with 0 in box 1. Then press Run.",
      lines: [5],
      goal: { box: 1, value: 0 },
    },
  },
];

export function cpuProgram(id: string): CpuProgram | null {
  const plain = id.trim().toLowerCase();
  return CPU_PROGRAMS.find((program) => program.id === plain) ?? null;
}
