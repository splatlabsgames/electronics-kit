import { useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ElectronicsKit,
  KIT_BOARDS,
  KIT_EXAMPLES,
  freeGame,
  projectGame,
} from "@splatlabsgames/electronics-kit";
import { BitSwitches } from "@splatlabsgames/electronics-kit/bits";
import {
  CircuitBuilder,
  circuitBoard,
} from "@splatlabsgames/electronics-kit/circuit";
import { TinyCpu, cpuProgram } from "@splatlabsgames/electronics-kit/cpu";
import { LogicGates, gateCircuit } from "@splatlabsgames/electronics-kit/gates";
import { OnePixel } from "@splatlabsgames/electronics-kit/pixel";
import "@splatlabsgames/ui/styles.css";
import "@splatlabsgames/electronics-kit/styles.css";
import "./page.css";

type Shown = { id: string; name: string; draw: () => ReactNode };

const GROUPS: { name: string; items: Shown[] }[] = [
  {
    name: "Build anything",
    items: KIT_BOARDS.map((board) => ({
      id: board.id,
      name: `${board.name} board`,
      draw: () => (
        <ElectronicsKit
          game={freeGame(board.id)}
          about={board.about}
          // The board is still there on the next visit.
          keepAs={`example:${board.id}`}
        />
      ),
    })),
  },
  {
    name: "Projects",
    items: KIT_EXAMPLES.map((project) => ({
      id: project.id,
      name: project.name,
      draw: () => (
        <ElectronicsKit game={projectGame(project)} about={project.about} />
      ),
    })),
  },
  {
    name: "Toys",
    items: [
      {
        id: "bits",
        name: "Bit switches",
        draw: () => <BitSwitches targets={[5, 12, 200]} />,
      },
      {
        id: "gates",
        name: "Logic gates",
        draw: () => <LogicGates circuit={gateCircuit("adder")!} />,
      },
      {
        id: "pixel",
        name: "One pixel",
        draw: () => <OnePixel />,
      },
      {
        id: "cpu",
        name: "Tiny CPU",
        draw: () => <TinyCpu program={cpuProgram("count-down")!} />,
      },
      {
        id: "circuit",
        name: "Circuit builder",
        draw: () => <CircuitBuilder board={circuitBoard("build-the-loop")!} />,
      },
    ],
  },
];

/** What the address names after its "#", or the medium board. */
function useShown(): Shown {
  const hash = useSyncExternalStore(
    (changed) => {
      window.addEventListener("hashchange", changed);
      return () => window.removeEventListener("hashchange", changed);
    },
    () => window.location.hash.slice(1),
  );
  const all = GROUPS.flatMap((group) => group.items);
  return all.find((item) => item.id === hash) ?? all[1]!;
}

function Example() {
  const shown = useShown();
  return (
    <main>
      <h1>Electronics kit</h1>
      <nav aria-label="What to try">
        {GROUPS.map((group) => (
          // Each row is a name, and what is in it.
          <Row key={group.name} group={group} shown={shown} />
        ))}
      </nav>
      {/* A new key for each one, so that it opens afresh. */}
      <div key={shown.id}>{shown.draw()}</div>
    </main>
  );
}

function Row({
  group,
  shown,
}: {
  group: (typeof GROUPS)[number];
  shown: Shown;
}) {
  return (
    <>
      <h2>{group.name}</h2>
      <ul>
        {group.items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={item === shown ? "page" : undefined}
            >
              {item.name}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

createRoot(document.getElementById("page")!).render(<Example />);
