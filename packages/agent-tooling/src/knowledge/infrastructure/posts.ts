import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { checked } from "./workspaces.ts";

export function posts(root: string) {
    return globSync("apps/website/src/content/blog/post/**/content.mdx", { cwd: root })
        .sort()
        .map((path) => {
            const raw = readFileSync(checked(root, join(root, path)), "utf8");
            const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(raw);
            if (!front) {
                throw new Error("Missing Post metadata " + path);
            }
            const { title, date, tags, authors, description } = parse(front[1]);
            return { path, title, date, tags, authors, description };
        });
}
