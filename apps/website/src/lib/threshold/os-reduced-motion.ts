const query = "(prefers-reduced-motion: reduce)";

/** Whether the operating system asks for reduced motion; false where it cannot be asked. */
export const getOsReducedMotion = (): boolean => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return false;
    }

    return window.matchMedia(query).matches;
};

export const subscribeOsReducedMotion = (callback: () => void): (() => void) => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => {};
    }

    const list = window.matchMedia(query);

    list.addEventListener("change", callback);

    return () => {
        list.removeEventListener("change", callback);
    };
};
