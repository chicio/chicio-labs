import type { Artifact } from "../models/artifact.ts";

export const names = ["write-new-console", "write-post", "write-new-manga", "write-new-videogame"] as const;

export type Name = (typeof names)[number];

export type WebsiteRenderer = (name: Name, template: string) => Artifact;
