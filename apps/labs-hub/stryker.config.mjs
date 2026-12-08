import { createStrykerConfig } from "mutation-testing";

const config = createStrykerConfig({ ignorePatterns: ["brand"] });

export default config;
