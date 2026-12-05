import { slugs } from "@/types/configuration/slug";

export const tagSlugText = (tag: string) => tag.split(" ").join("-");

export const generateTagSlug = (tag: string) => `${slugs.blog.tag}/${tagSlugText(tag)}`;
