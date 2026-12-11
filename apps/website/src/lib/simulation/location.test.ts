import { describe, it, expect } from "vitest";
import { locationTitleOf } from "./location";

describe("location", () => {
    describe("locationTitleOf", () => {
        it("is Videogames on the Main menu", () => {
            expect(locationTitleOf({ kind: "main" })).toBe("Videogames");
        });

        it("is Games on all the Games and on a Console's Games, never the Console's name", () => {
            expect(locationTitleOf({ kind: "games" })).toBe("Games");
            expect(locationTitleOf({ kind: "games", consoleName: "PlayStation 1" })).toBe("Games");
        });

        it("is Status on a Game's Status, never the Game's title", () => {
            expect(locationTitleOf({ kind: "status", gamePath: "/g/ff7" })).toBe("Status");
        });

        it("is Materia and Config on their screens", () => {
            expect(locationTitleOf({ kind: "materia" })).toBe("Materia");
            expect(locationTitleOf({ kind: "config" })).toBe("Config");
        });
    });
});
