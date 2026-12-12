import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, nextLinkMock } from "@/test-utils";
import { LinkedAxisTick } from "./index";

vi.mock("next/link", () => nextLinkMock());

const renderInSvg = (ui: React.ReactNode) => render(<svg>{ui}</svg>);

describe("LinkedAxisTick", () => {
    describe("render", () => {
        it("wraps the label in a link when the value has an href", () => {
            const { container } = renderInSvg(
                <LinkedAxisTick
                    x={10}
                    y={20}
                    payload={{ value: "swift" }}
                    hrefByValue={new Map([["swift", "/blog/tag/swift"]])}
                />,
            );

            const link = container.querySelector("a");
            expect(link).toHaveAttribute("href", "/blog/tag/swift");
            expect(link).toHaveTextContent("swift");
        });

        it("links through next/link, held back until the pointer or focus arrives, and keeps the pointer cursor", async () => {
            const { container } = renderInSvg(
                <LinkedAxisTick
                    x={10}
                    y={20}
                    payload={{ value: "swift" }}
                    hrefByValue={new Map([["swift", "/blog/tag/swift"]])}
                />,
            );

            const link = container.querySelector("a");
            expect(link).toHaveAttribute("data-prefetch", "false");
            expect(link).toHaveAttribute("style", "cursor: pointer;");

            await userEvent.hover(link as Element);

            expect(link).toHaveAttribute("data-prefetch", "null");
        });

        it("renders a plain label when the value has no href", () => {
            const { container } = renderInSvg(
                <LinkedAxisTick x={10} y={20} payload={{ value: "unknown" }} hrefByValue={new Map()} />,
            );

            expect(container.querySelector("a")).toBeNull();
            expect(container.querySelector("text")).toHaveTextContent("unknown");
        });
    });
});
