export interface RevealGeometry {
    /** The top of the item, in the scroller's own pixels, from the top edge of its visible box. */
    itemTop: number;
    itemBottom: number;
    /** The height of the scroller's visible box. */
    viewHeight: number;
    scrollTop: number;
    scrollHeight: number;
    /** The scroller's scroll padding: the part of the visible box a revealed item stays out of. */
    paddingTop: number;
    paddingBottom: number;
}

/**
 * Where a scroller scrolls to for an item to be seen: the least movement that shows the whole item (the nearest edge,
 * like `block: "nearest"`), inside the scroll padding, never past either end of the content. An item taller than the
 * visible box shows its top.
 */
export const revealedScrollTop = ({
    itemTop,
    itemBottom,
    viewHeight,
    scrollTop,
    scrollHeight,
    paddingTop,
    paddingBottom,
}: RevealGeometry): number => {
    const visibleTop = paddingTop;
    const visibleBottom = viewHeight - paddingBottom;
    const maxScrollTop = Math.max(0, scrollHeight - viewHeight);
    let delta = 0;

    if (itemBottom - itemTop >= visibleBottom - visibleTop || itemTop < visibleTop) {
        delta = itemTop - visibleTop;
    } else if (itemBottom > visibleBottom) {
        delta = itemBottom - visibleBottom;
    }

    return Math.min(maxScrollTop, Math.max(0, scrollTop + delta));
};
