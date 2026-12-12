/**
 * Whether an href points inside the site, so the router can navigate to it without loading a
 * document. Only a path that starts with a single slash is internal: `#...` anchors, `mailto:`,
 * `tel:`, `http(s)://` and protocol-relative `//host` are not. `/\host` is not either, because
 * browsers read a backslash after the first slash as a second slash.
 */
export const isInternalHref = (href: string | undefined): href is string =>
    href !== undefined && href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\");
