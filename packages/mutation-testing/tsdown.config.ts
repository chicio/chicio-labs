import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/index.ts", "src/class-name-ignorer.ts", "src/cli.ts"],
    format: "esm",
    dts: true,
    clean: true,
});
