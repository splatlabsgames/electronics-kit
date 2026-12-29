/** Uses the kit and the toys as npm would give them (see packed.mjs). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { smokePacked } from "./packed.mjs";

const packageDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
// Where the shared parts are edited beside the kit, theirs may be newer than
// npm's.
const ui = path.join(packageDir, "../ui");

smokePacked({
  packageDir,
  beside: fs.existsSync(ui) ? [ui] : [],
  documents: ["README.md", "docs/making-a-project.md"],
  check: `
const engine = await import("@splatlabsgames/electronics-kit/engine");
const { KitPicture } = await import("@splatlabsgames/electronics-kit/picture");
const game = engine.projectGame(engine.KIT_EXAMPLES[0]);
const kit = engine.kitKeeps(
  engine.kitMove(game, engine.kitStart(game), {
    place: "wire",
    at: ["row5", "row7"],
  }),
);
assert.equal(engine.kitProves(game, kit), true);
const picture = renderToString(
  createElement(KitPicture, { game, board: kit, label: "A kit" }),
);
assert.match(picture, /aria-label="A kit"/);
`,
});
