import { siteMetadata } from "@/types/configuration/site-metadata";

export const titleFor = (specific: string): string => `${specific} | ${siteMetadata.siteName}`;
