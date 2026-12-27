import { names, type WebsiteRenderer, type Name } from "../../domain/ports/website-renderer.ts";
import type { Artifact } from "../../domain/models/artifact.ts";

export function websiteContent(read: (name: Name) => string, renderers: readonly WebsiteRenderer[]): Artifact[] {
    return names.flatMap((name) => {
        const template = read(name);
        return renderers.map((render) => render(name, template));
    });
}
