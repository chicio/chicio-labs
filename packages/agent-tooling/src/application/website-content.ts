import type { Artifact } from "./shared-guidance.ts";
const names = ["write-post", "write-new-manga", "write-new-videogame"] as const;
type Name = (typeof names)[number];
export type WebsiteRenderer = (name: Name, template: string) => Artifact;
export function websiteContent(read: (name: Name) => string, renderers: readonly WebsiteRenderer[]): Artifact[] {
    return names.flatMap((name) => {
        const template = read(name);
        return renderers.map((render) => render(name, template));
    });
}
