export type ConsentChoice = "accepted" | "rejected" | "undecided";

interface PageView {
    path: string;
    sent: boolean;
}

/**
 * Decides when the browser reports an Anonymous Page View. A page view is one pathname: a soft navigation
 * starts a new one. Google Analytics counts the people who accepted cookies, so nothing is sent for them;
 * for everyone else exactly one report goes out per page view:
 * - rejected: at once;
 * - undecided: when they reject, or when they leave the page still undecided. Accepting sends nothing,
 *   because Google Analytics loads then and counts the page.
 */
export const createPageViewTracker = (send: (path: string) => void) => {
    let choice: ConsentChoice = "undecided";
    let current: PageView | undefined;

    const sendOnce = (pageView: PageView) => {
        if (!pageView.sent) {
            pageView.sent = true;
            send(pageView.path);
        }
    };

    const leave = () => {
        if (current && choice === "undecided") {
            sendOnce(current);
        }
    };

    return {
        navigate: (path: string) => {
            if (current?.path === path) {
                return;
            }

            leave();
            current = { path, sent: false };

            if (choice === "rejected") {
                sendOnce(current);
            }
        },
        choose: (newChoice: ConsentChoice) => {
            choice = newChoice;

            if (!current) {
                return;
            }

            if (choice === "rejected") {
                sendOnce(current);
            }

            if (choice === "accepted") {
                current.sent = true;
            }
        },
        leave,
    };
};
