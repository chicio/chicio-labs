import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@/test-utils";
import { fireEvent } from "@testing-library/react";

const mockWriteConsent = vi.hoisted(() => vi.fn());

vi.mock("@/lib/consents/consents", () => ({
    hasConsented: vi.fn().mockReturnValue(false),
    writeConsent: mockWriteConsent,
    consentChangeEvent: "consent-change",
}));

vi.mock("@/components/features/consent/use-has-consent-decision", () => ({
    useHasConsentDecision: vi.fn().mockReturnValue(false),
}));

vi.mock("@/lib/background-sync/contact-queue", () => ({
    contactQueue: { isEmpty: () => true, dequeue: () => null },
}));

vi.mock("@/lib/tracking/tracking", () => ({ trackWith: vi.fn() }));
vi.mock("@/lib/content/search-filename", () => ({ searchIndexFileName: "search.json" }));

vi.mock("./use-layout-additional-content-store", () => ({
    useLayoutAdditionalContentStore: () => ({
        state: { consented: false, decided: false },
        effects: {
            acceptConsent: () => mockWriteConsent("accepted"),
            rejectConsent: () => mockWriteConsent("rejected"),
            trackCommandPaletteOpen: vi.fn(),
            trackCommandPaletteOpenChat: vi.fn(),
            trackCommandPaletteSearchResultSelect: vi.fn(),
            trackCommandPaletteToggleMotion: vi.fn(),
            trackCommandPaletteCustomizeMatrixRain: vi.fn(),
            trackCommandPaletteOpenEasterEggHunt: vi.fn(),
            trackCommandPaletteOpenTerminal: vi.fn(),
            matchesEasterEggQuery: vi.fn().mockReturnValue(false),
            handleEasterEggQueryMatch: vi.fn(),
        },
    }),
}));

const MOCK_MODULES: Record<string, React.ComponentType<Record<string, unknown>>> = {};

vi.mock("next/dynamic", () => ({
    default: (loader: () => Promise<{ [key: string]: React.ComponentType }>) => {
        let key = "";
        const loaderString = loader.toString();
        // matched on the exported name: the loader now imports the package barrel, so the
        // old kebab-case path fragment is no longer in the loader source
        if (loaderString.includes("CookieConsentBanner")) {
            key = "cookie-consent-banner";
        } else if (loaderString.includes("VercelTelemetry")) {
            key = "vercel-telemetry";
        } else if (loaderString.includes("TrackingOptIn")) {
            key = "tracking-optin";
        } else if (loaderString.includes("AnonymousPageViews")) {
            key = "anonymous-page-views";
        } else {
            return () => null;
        }
        const getComp = () => MOCK_MODULES[key];
        return (props: Record<string, unknown>) => {
            const C = getComp();
            return C ? <C {...props} /> : null;
        };
    },
}));

MOCK_MODULES["cookie-consent-banner"] = (props: Record<string, unknown>) => {
    const decided = props.decided as boolean;
    const onAccept = props.onAccept as () => void;
    const onReject = props.onReject as () => void;
    return (
        <div data-testid="cookie-consent-banner" data-decided={String(decided)}>
            <button onClick={onAccept}>Accept</button>
            <button onClick={onReject}>Reject</button>
        </div>
    );
};

MOCK_MODULES["vercel-telemetry"] = () => <div data-testid="vercel-telemetry" />;

MOCK_MODULES["tracking-optin"] = (props: Record<string, unknown>) => (
    <div data-testid="tracking-optin" data-enabled={String(props.enabled)} />
);

MOCK_MODULES["anonymous-page-views"] = () => <div data-testid="anonymous-page-views" />;

import { LayoutAdditionalContent } from "./layout-additional-content";

describe("LayoutAdditionalContent", () => {
    describe("render", () => {
        it("renders the cookie consent banner", () => {
            render(<LayoutAdditionalContent />);
            expect(screen.getByTestId("cookie-consent-banner")).toBeInTheDocument();
        });

        it("renders the Vercel telemetry before any consent decision", () => {
            render(<LayoutAdditionalContent />);
            expect(screen.getByTestId("vercel-telemetry")).toBeInTheDocument();
        });

        it("mounts the Anonymous Page Views reporter whatever the consent state", () => {
            render(<LayoutAdditionalContent />);
            expect(screen.getByTestId("anonymous-page-views")).toBeInTheDocument();
        });

        it("keeps Google Analytics disabled until consent is accepted", () => {
            render(<LayoutAdditionalContent />);
            expect(screen.getByTestId("tracking-optin")).toHaveAttribute("data-enabled", "false");
        });

        it("passes decided=false when no consent decision has been made", () => {
            render(<LayoutAdditionalContent />);
            expect(screen.getByTestId("cookie-consent-banner")).toHaveAttribute("data-decided", "false");
        });

        it("calls writeConsent with accepted when Accept is clicked", () => {
            render(<LayoutAdditionalContent />);
            fireEvent.click(screen.getByRole("button", { name: "Accept" }));
            expect(mockWriteConsent).toHaveBeenCalledWith("accepted");
        });

        it("calls writeConsent with rejected when Reject is clicked", () => {
            render(<LayoutAdditionalContent />);
            fireEvent.click(screen.getByRole("button", { name: "Reject" }));
            expect(mockWriteConsent).toHaveBeenCalledWith("rejected");
        });
    });
});
