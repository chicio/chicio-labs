/** The position in its list of the option an element is, or is inside; -1 for an element in no option. */
export const focusedOptionIndexOf = (target: EventTarget | null): number => {
    if (!(target instanceof Element)) {
        return -1;
    }

    const option = target.closest('[role="option"]');
    const list = option?.closest('[role="listbox"]');

    return option && list ? Array.from(list.querySelectorAll('[role="option"]')).indexOf(option) : -1;
};
