/**
 * Gives jsdom (which has no `navigator.userActivation`) a sticky user activation flag, the way a browser has one:
 * `activate()` is the visitor's first gesture. `restore()` takes it away again.
 */
export const stubUserActivation = (hasBeenActive = false) => {
    const activation = { hasBeenActive, isActive: false };

    Object.defineProperty(navigator, "userActivation", { configurable: true, value: activation });

    return {
        activate: () => {
            activation.hasBeenActive = true;
            activation.isActive = true;
        },
        restore: () => {
            Reflect.deleteProperty(navigator, "userActivation");
        },
    };
};
