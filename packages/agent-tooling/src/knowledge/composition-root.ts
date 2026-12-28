import { library } from "./application/library.ts";
import { markdownStore } from "./infrastructure/markdown.ts";

export function createKnowledge(root: string) {
    return library(markdownStore(root));
}
