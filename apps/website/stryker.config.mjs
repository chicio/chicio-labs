import { createStrykerConfig } from "mutation-testing";

const config = createStrykerConfig({
    ignorePatterns: ["brand", "e2e", "docs/adr", "docs/analytics/*.jpeg", "src/content/**/media"],
    timeoutMS: 180000,
});

export default config;
