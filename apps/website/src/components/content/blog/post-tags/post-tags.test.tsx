import { describe, it, expect, vi } from "vitest";
import { render, screen, nextLinkMock } from "@/test-utils";
import { PostTags } from "./index";

vi.mock("next/link", () => nextLinkMock());

describe("PostTags", () => {
    it("links every tag to its Tag URL, without a trailing slash", () => {
        render(<PostTags tags={["react native", "objective-c", "swift"]} />);

        expect(screen.getByRole("link", { name: /react native/ })).toHaveAttribute("href", "/blog/tag/react-native");
        expect(screen.getByRole("link", { name: /objective-c/ })).toHaveAttribute("href", "/blog/tag/objective-c");
        expect(screen.getByRole("link", { name: /swift/ })).toHaveAttribute("href", "/blog/tag/swift");
    });
});
