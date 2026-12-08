import { createStrykerConfig } from "mutation-testing";

const config = createStrykerConfig({
    ignorePatterns: ["brand", "e2e", "docs/adr", "docs/analytics/*.jpeg", "src/content/**/media"],
});

export default config;
