import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { focusedOptionIndexOf } from "./focused-option-index";

describe("focusedOptionIndexOf", () => {
    const renderList = () =>
        render(
            <div>
                <button type="button">outside</button>
                <div role="listbox" aria-label="List">
                    <div role="option" aria-selected="false">
                        <span>First</span>
                    </div>
                    <div role="option" aria-selected="false">
                        <span>Second</span>
                    </div>
                    <div role="option" aria-selected="false">
                        <span>Third</span>
                    </div>
                </div>
            </div>,
        );

    it("is the position of the option itself", () => {
        const { getAllByRole } = renderList();

        expect(getAllByRole("option").map(focusedOptionIndexOf)).toEqual([0, 1, 2]);
    });

    it("is the position of the option an element inside it belongs to", () => {
        const { getByText } = renderList();

        expect(focusedOptionIndexOf(getByText("Third"))).toBe(2);
    });

    it("is -1 for an element in no option, the list itself included", () => {
        const { getByRole } = renderList();

        expect(focusedOptionIndexOf(getByRole("button", { name: "outside" }))).toBe(-1);
        expect(focusedOptionIndexOf(getByRole("listbox"))).toBe(-1);
    });

    it("is -1 for a target that is not an element, or none", () => {
        expect(focusedOptionIndexOf(null)).toBe(-1);
        expect(focusedOptionIndexOf(window)).toBe(-1);
    });

    it("is -1 for an option outside any list", () => {
        const { getByRole } = render(<div role="option" aria-selected="false" />);

        expect(focusedOptionIndexOf(getByRole("option"))).toBe(-1);
    });
});
