import { siteMetadata } from "./site-metadata";

const siteHostName = new URL(siteMetadata.siteUrl).hostname;

/**
 * The only host names whose visits count as the site's traffic: the site and its apex. Everything else
 * (localhost, LAN addresses, every `*.vercel.app` deployment, translation proxies) is Test Traffic or ignored.
 */
export const productionHosts: string[] = [siteHostName, siteHostName.replace(/^www\./, "")];
