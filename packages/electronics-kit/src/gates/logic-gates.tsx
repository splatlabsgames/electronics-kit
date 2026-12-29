"use client";

import { useMemo, useReducer } from "react";
import { faRotateLeft } from "@fortawesome/free-solid-svg-icons";

import {
  type GateCircuit,
  type GateSource,
  runCircuit,
  truthRow,
  truthTable,
} from "../engine";

import { FrameButton, FrameProgress, WidgetFrame } from "@splatlabsgames/ui";
import {
  GATE_HALF,
  INPUT_RADIUS,
  LAMP_RADIUS,
  gateShape,
  layoutCircuit,
} from "./layout";
import { onOff, useToy, type ToyProps } from "../toy/use-toy";

const LETTERS = ["A", "B", "C", "D"];
/** The little lines round a lamp that is on. */
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

type GatesState = {
  inputs: boolean[];
  /** The rows of the table that have been seen. Every switch off is one. */
  seen: boolean[];
  /** A lamp has been lit, whatever is flipped after. */
  lit: boolean;
};

type GatesAction = { flip: number } | "again";

function gatesStart(circuit: GateCircuit): GatesState {
  return {
    inputs: circuit.inputs.map(() => false),
    seen: Array.from(
      { length: 2 ** circuit.inputs.length },
      (_, row) => row === 0,
    ),
    lit: false,
  };
}

function gatesChange(
  circuit: GateCircuit,
  state: GatesState,
  action: GatesAction,
): GatesState {
  if (action === "again") return gatesStart(circuit);
  const inputs = state.inputs.map((was, each) =>
    each === action.flip ? !was : was,
  );
  const now = truthRow(inputs);
  return {
    inputs,
    seen: state.seen.map((was, row) => was || row === now),
    lit: state.lit || runCircuit(circuit, inputs).lamps.some(Boolean),
  };
}

export type LogicGatesProps = ToyProps & {
  /** Gates and their switches: `singleGate("and")`, or `gateCircuit("adder")`. */
  circuit: GateCircuit;
  /** `table`: try every way the switches go. `lamp`: light the lamp. */
  goal?: "table" | "lamp";
  /** What to do, in a line at its top. The circuit has one of its own. */
  about?: string;
};

/**
 * Switches going into a gate, or into a few gates joined up, and a lamp. A
 * truth table fills in a row for each way the switches have been set.
 */
export function LogicGates({
  circuit,
  goal = "table",
  about,
  title = circuit.name,
  ...page
}: LogicGatesProps) {
  const [{ inputs, seen, lit }, change] = useReducer(
    (state: GatesState, action: GatesAction) =>
      gatesChange(circuit, state, action),
    circuit,
    gatesStart,
  );
  const table = useMemo(() => truthTable(circuit), [circuit]);
  const layout = useMemo(() => layoutCircuit(circuit), [circuit]);

  const run = runCircuit(circuit, inputs);
  const row = truthRow(inputs);
  const found = seen.filter(Boolean).length;
  const done = goal === "lamp" ? lit : found === table.length;
  const toy = useToy({ ...page, hasGoal: true, done });

  const carries = (source: GateSource) =>
    "input" in source
      ? (inputs[source.input] ?? false)
      : (run.gates[source.gate] ?? false);

  const flip = (index: number) => {
    change({ flip: index });
    toy.used();
  };

  const startAgain = () => {
    change("again");
    toy.rootRef.current?.focus();
  };

  /** A switch's name. One only called "A" is "Switch A". */
  const switchName = (index: number) => {
    const name = circuit.inputs[index]!;
    return name === LETTERS[index] ? `Switch ${name}` : name;
  };

  const lamps = circuit.lamps
    .map((lamp, index) => `${lamp.name}: ${onOff(run.lamps[index]!)}.`)
    .join(" ");

  return (
    <WidgetFrame
      title={title}
      kind="Computers"
      {...toy.frame}
      label={`Logic gates: ${title}. Flip the switches and watch the lamp.`}
      stageRatio={toy.narrow ? 0.62 : 1.9}
      minWidth={toy.narrow ? 4000 : 620}
      layoutKey={`${toy.narrow ? "narrow" : "wide"} ${circuit.id}`}
      bar={
        <>
          <FrameProgress>
            {goal === "lamp"
              ? lit
                ? "Lamp lit"
                : "Light the lamp"
              : `${found} of ${table.length} rows`}
          </FrameProgress>
          <FrameButton
            icon={faRotateLeft}
            title="Turn every switch off and empty the table"
            onClick={startAgain}
          >
            Start again
          </FrameButton>
        </>
      }
    >
      <div
        className="splat-toy splat-toy-gates"
        data-narrow={toy.narrow ? "" : undefined}
      >
        <p className="splat-toy-about">{about || circuit.about}</p>
        <div
          className="splat-toy-gate-switches"
          role="group"
          aria-label="Switches"
        >
          {circuit.inputs.map((name, index) => (
            <button
              key={index}
              type="button"
              role="switch"
              className="splat-toy-gate-switch"
              aria-checked={inputs[index]}
              aria-label={switchName(index)}
              onClick={() => flip(index)}
            >
              <span className="splat-toy-letter" aria-hidden="true">
                {LETTERS[index]}
              </span>
              {name === LETTERS[index] ? null : (
                <span className="splat-toy-gate-switch-name" aria-hidden="true">
                  {name}
                </span>
              )}
              <span className="splat-toy-lever" aria-hidden="true">
                <span className="splat-toy-knob" />
              </span>
              <span className="splat-toy-gate-switch-state" aria-hidden="true">
                {onOff(inputs[index]!)}
              </span>
            </button>
          ))}
        </div>
        <svg
          className="splat-toy-circuit"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{ maxWidth: layout.width * 1.5 }}
          role="img"
          aria-label={`The circuit. ${lamps}`}
        >
          {layout.wires.map((wire, index) => (
            <path
              key={index}
              className="splat-toy-wire"
              data-on={carries(wire.from) ? "" : undefined}
              d={wire.path}
            />
          ))}
          {layout.joins.map((join, index) => (
            <circle
              key={index}
              className="splat-toy-join"
              data-on={carries(join.from) ? "" : undefined}
              cx={join.x}
              cy={join.y}
              r={4.5}
            />
          ))}
          {layout.inputs.map((point, index) => (
            <g
              key={index}
              className="splat-toy-port"
              data-on={inputs[index] ? "" : undefined}
            >
              <circle cx={point.x} cy={point.y} r={INPUT_RADIUS} />
              <text x={point.x} y={point.y + 5}>
                {LETTERS[index]}
              </text>
            </g>
          ))}
          {layout.gates.map((gate, index) => (
            <g
              key={index}
              className="splat-toy-gate"
              data-on={run.gates[index] ? "" : undefined}
              transform={`translate(${gate.x} ${gate.y})`}
            >
              {gate.kind === "xor" ? (
                <path
                  className="splat-toy-gate-back"
                  d={`M${-GATE_HALF.x - 7} ${-GATE_HALF.y}Q${-GATE_HALF.x + 7} 0 ${-GATE_HALF.x - 7} ${GATE_HALF.y}`}
                />
              ) : null}
              <path d={gateShape(gate.kind)} />
              {gate.kind === "not" ? (
                <circle cx={GATE_HALF.x} cy={0} r={6} />
              ) : null}
              <text x={gate.kind === "not" ? -10 : -1} y={5}>
                {gate.kind.toUpperCase()}
              </text>
            </g>
          ))}
          {layout.lamps.map((lamp, index) => {
            const on = run.lamps[index]!;
            return (
              <g
                key={index}
                className="splat-toy-lamp"
                data-on={on ? "" : undefined}
              >
                {on
                  ? RAYS.map((turn) => (
                      <line
                        key={turn}
                        x1={lamp.x}
                        y1={lamp.y - LAMP_RADIUS - 4}
                        x2={lamp.x}
                        y2={lamp.y - LAMP_RADIUS - 10}
                        transform={`rotate(${turn} ${lamp.x} ${lamp.y})`}
                      />
                    ))
                  : null}
                <circle cx={lamp.x} cy={lamp.y} r={LAMP_RADIUS} />
                {circuit.lamps.length > 1 ? (
                  // Lamps one over another: one line each.
                  <text
                    className="splat-toy-lamp-state"
                    x={lamp.x}
                    y={lamp.y + LAMP_RADIUS + 15}
                  >
                    {circuit.lamps[index]!.name}: {onOff(on)}
                  </text>
                ) : (
                  <>
                    <text x={lamp.x} y={lamp.y + LAMP_RADIUS + 24}>
                      {circuit.lamps[index]!.name}
                    </text>
                    <text
                      className="splat-toy-lamp-state"
                      x={lamp.x}
                      y={lamp.y + LAMP_RADIUS + 39}
                    >
                      {onOff(on)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
        <div className="splat-toy-truth">
          <p className="splat-toy-heading">Truth table</p>
          <table aria-label="Truth table: every way the switches can go">
            <thead>
              <tr>
                {circuit.inputs.map((name, index) => (
                  // The switch beside the drawing says which letter is which.
                  <th key={index} scope="col">
                    {LETTERS[index]}
                    {name === LETTERS[index] ? null : (
                      <span className="splat-toy-hidden">: {name}</span>
                    )}
                  </th>
                ))}
                {circuit.lamps.map((lamp, index) => (
                  <th key={index} scope="col" className="splat-toy-truth-lamp">
                    {lamp.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((line, place) => (
                <tr
                  key={place}
                  data-now={place === row ? "" : undefined}
                  aria-current={place === row ? "true" : undefined}
                >
                  {line.inputs.map((on, index) => (
                    <td key={index} data-on={on ? "" : undefined}>
                      {onOff(on)}
                    </td>
                  ))}
                  {line.lamps.map((on, index) => (
                    <td
                      key={index}
                      className="splat-toy-truth-lamp"
                      data-on={seen[place] && on ? "" : undefined}
                    >
                      {seen[place] ? (
                        onOff(on)
                      ) : (
                        <span aria-label="Not tried yet">?</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="splat-toy-ask" aria-live="polite">
          {lamps}{" "}
          {done ? (
            <strong>
              {goal === "lamp"
                ? "You lit the lamp!"
                : "You tried every way the switches can go!"}
            </strong>
          ) : goal === "lamp" ? (
            "Set the switches so the lamp comes on."
          ) : (
            "Flip the switches to fill in every row."
          )}
        </p>
      </div>
    </WidgetFrame>
  );
}
