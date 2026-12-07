import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DonutChart } from "./index";

describe("DonutChart", () => {
    describe("legend shares", () => {
        const sharesFor = (values: number[]) => {
            render(<DonutChart data={values.map((value, index) => ({ label: `Entry ${index}`, value }))} />);
            return screen.getAllByRole("listitem").map((item) => item.lastElementChild?.textContent);
        };

        it("shows exactly two decimals for every share", () => {
            expect(sharesFor([1, 1, 1])).toEqual(["33.33%", "33.33%", "33.33%"]);
        });

        it("shows a small but real share with its decimals", () => {
            expect(sharesFor([30, 159359])).toEqual(["0.02%", "99.98%"]);
        });

        it("shows a share that would round to zero as less than 0.01%", () => {
            expect(sharesFor([1, 999999])).toEqual(["<0.01%", "100.00%"]);
        });

        it("shows 0.00% for an entry whose value is zero", () => {
            expect(sharesFor([0, 10])).toEqual(["0.00%", "100.00%"]);
        });

        it("shows 0.00% for every entry when the total is zero", () => {
            expect(sharesFor([0, 0])).toEqual(["0.00%", "0.00%"]);
        });
    });

    describe("render", () => {
        it("renders the recharts responsive container for the given data", () => {
            const { container } = render(
                <DonutChart
                    data={[
                        { label: "Desktop", value: 60 },
                        { label: "Mobile", value: 30 },
                    ]}
                />,
            );

            expect(container.querySelector(".recharts-responsive-container")).toBeInTheDocument();
        });

        it("renders a side legend entry with a percentage for each datum", () => {
            render(
                <DonutChart
                    data={[
                        { label: "Desktop", value: 75 },
                        { label: "Mobile", value: 25 },
                    ]}
                />,
            );

            expect(screen.getByText("Desktop")).toBeInTheDocument();
            expect(screen.getByText("75.00%")).toBeInTheDocument();
            expect(screen.getByText("Mobile")).toBeInTheDocument();
            expect(screen.getByText("25.00%")).toBeInTheDocument();
        });

        it("renders the optional center label and sublabel", () => {
            render(
                <DonutChart data={[{ label: "Desktop", value: 10 }]} centerLabel="153,325" centerSublabel="users" />,
            );

            expect(screen.getByText("153,325")).toBeInTheDocument();
            expect(screen.getByText("users")).toBeInTheDocument();
        });

        it("renders without crashing when data is empty", () => {
            const { container } = render(<DonutChart data={[]} />);
            expect(container.firstChild).toBeInTheDocument();
        });
    });
});
