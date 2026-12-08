import { createStrykerConfig } from "mutation-testing";

const config = createStrykerConfig({
    ignorePatterns: [".design-sync", ".ds-sync", "brand", "docs", "dist"],
});

export default config;
