import { revealedScrollTop } from "@/lib/simulation/reveal";

const scrollingOverflow = /^(auto|scroll)$/;

/** The nearest ancestor of an option, inside the Simulation's dialog, that scrolls: the window around its list. */
const scrollerOf = (option: Element): HTMLElement | null => {
    const dialog = option.closest('[role="dialog"]');

    for (let el = option.parentElement; el && el !== dialog; el = el.parentElement) {
        if (scrollingOverflow.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) {
            return el;
        }
    }

    return null;
};

const pixelsOf = (value: string): number => (value.endsWith("px") ? Number.parseFloat(value) : 0);

/**
 * Scrolls the nearest scroller of a focused option by the least amount that shows the whole option, and says whether
 * it scrolled. The option's listbox only reveals it in itself, and the Simulation's scroller is the window around that.
 */
export const revealFocusedOption = (target: EventTarget | null): boolean => {
    const option = target instanceof Element ? target.closest('[role="option"]') : null;
    const scroller = option ? scrollerOf(option) : null;

    if (!option || !scroller || scroller.offsetHeight === 0) {
        return false;
    }

    const box = scroller.getBoundingClientRect();
    const scale = box.height / scroller.offsetHeight;

    if (scale === 0) {
        return false;
    }

    const item = option.getBoundingClientRect();
    const style = getComputedStyle(scroller);
    const boxTop = box.top / scale + scroller.clientTop;

    const before = scroller.scrollTop;

    scroller.scrollTop = revealedScrollTop({
        itemTop: item.top / scale - boxTop,
        itemBottom: item.bottom / scale - boxTop,
        viewHeight: scroller.clientHeight,
        scrollTop: scroller.scrollTop,
        scrollHeight: scroller.scrollHeight,
        paddingTop: pixelsOf(style.getPropertyValue("scroll-padding-top")),
        paddingBottom: pixelsOf(style.getPropertyValue("scroll-padding-bottom")),
    });

    return scroller.scrollTop !== before;
};
