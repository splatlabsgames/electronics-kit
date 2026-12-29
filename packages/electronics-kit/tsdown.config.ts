import { defineConfig } from "tsdown";

/**
 * Builds what npm gets: each source file on its own, so its "use client"
 * line stays with it, their types, and the stylesheets.
 */
export default defineConfig({
  entry: [
    "src/index.ts",
    "src/{engine,bits,gates,pixel,cpu,circuit,picture}/index.ts",
  ],
  unbundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  dts: true,
  sourcemap: true,
  clean: true,
  copy: [{ from: ["src/styles.css", "src/toys.css"], to: "dist" }],
});
