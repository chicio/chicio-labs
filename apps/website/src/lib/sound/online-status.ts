export const subscribeToOnlineStatus = (callback: () => void): (() => void) => {
    window.addEventListener("online", callback);
    window.addEventListener("offline", callback);

    return () => {
        window.removeEventListener("online", callback);
        window.removeEventListener("offline", callback);
    };
};

export const getOnlineStatus = (): boolean => navigator.onLine;

/**
 * The server cannot know, and sound is something the page must never promise ahead of the browser: it reads as offline,
 * so nothing sound-related is rendered until the client has the real answer.
 */
export const getServerOnlineStatus = (): boolean => false;
