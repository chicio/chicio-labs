import { incrementValueByOneFor, setExpirationIfNoneFor } from "../upstash/upstash-redis";

const WINDOW_SECONDS = 10 * 60;
const PAGE_VIEW_LIMIT = 30;
const KEY_PREFIX = "page_view_limit";

/**
 * Counts one Anonymous Page View for this IP and says whether it is still within the limit: 30 per IP per
 * 10 minutes, a fixed window opened by the first view. The expiry is asked for on every view, with NX so it
 * is never pushed forward: a key whose first EXPIRE failed gets its window on the next view instead of living
 * forever. The writes are awaited so they finish before a serverless function is frozen. Fails open on any
 * Redis error, because losing a count is better than refusing real readers when Upstash is down.
 */
export const isWithinPageViewLimit = async (identifier: string): Promise<boolean> => {
    try {
        const key = `${KEY_PREFIX}:${identifier}`;
        const count = await incrementValueByOneFor(key);

        await setExpirationIfNoneFor(key, WINDOW_SECONDS);

        return count <= PAGE_VIEW_LIMIT;
    } catch (error) {
        console.log("Page view limit check failed:", error);
        return true;
    }
};
