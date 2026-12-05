"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useConsentStore } from "@/components/features/consent/use-consent-store";
import { useHasConsentDecision } from "@/components/features/consent/use-has-consent-decision";
import { ConsentChoice, createPageViewTracker } from "@/lib/tracking/page-view-tracker";
import { sendPageView } from "@/lib/tracking/send-page-view";

const consentChoiceOf = (consented: boolean, decided: boolean): ConsentChoice => {
    if (consented) {
        return "accepted";
    }

    return decided ? "rejected" : "undecided";
};

export const useAnonymousPageViewsStore = (): void => {
    const pathname = usePathname();
    const choice = consentChoiceOf(useConsentStore(), useHasConsentDecision());
    const [tracker] = useState(() => createPageViewTracker(sendPageView));

    useEffect(() => {
        tracker.choose(choice);
    }, [tracker, choice]);

    useEffect(() => {
        tracker.navigate(pathname);
    }, [tracker, pathname]);

    useEffect(() => {
        const leaveWhenHidden = () => {
            if (document.visibilityState === "hidden") {
                tracker.leave();
            }
        };

        document.addEventListener("visibilitychange", leaveWhenHidden);
        window.addEventListener("pagehide", tracker.leave);

        return () => {
            document.removeEventListener("visibilitychange", leaveWhenHidden);
            window.removeEventListener("pagehide", tracker.leave);
        };
    }, [tracker]);
};
