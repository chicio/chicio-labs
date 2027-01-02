import { defineConfig } from "@playwright/test";
export default defineConfig({
    testMatch: "src/**/*.spec.ts",
    use: { baseURL: "http://127.0.0.1:4173" },
    webServer: { command: "npm run start -- --host 127.0.0.1 --port 4173 --strictPort", url: "http://127.0.0.1:4173" },
});
