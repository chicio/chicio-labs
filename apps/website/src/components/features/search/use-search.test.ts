import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, RenderHookResult } from "@testing-library/react";
import { ChangeEvent } from "react";
import type { SearchResult } from "@/types/search/search";

const mockSearch = vi.fn(() => [{ ref: "post-1" }]);
const mockGetDoc = vi.fn(() => ({
    title: "Test Post",
    slug: "post-1",
    description: "desc",
    tags: [],
    authors: [],
}));

vi.mock("elasticlunr", () => ({
    default: {
        Index: {
            load: vi.fn(() => ({
                search: mockSearch,
                documentStore: { getDoc: mockGetDoc },
            })),
        },
    },
}));

import { useSearch } from "./use-search";

function getResultsFromSearchResult(result: SearchResult) {
    return result.results;
}

type UseSearchReturn = ReturnType<typeof useSearch>;

const renderLoadedSearch = async (
    searchIndexFileName = "search-index.json",
): Promise<RenderHookResult<UseSearchReturn, unknown>> => {
    let rendered!: RenderHookResult<UseSearchReturn, unknown>;
    await act(async () => {
        rendered = renderHook(() => useSearch(true, searchIndexFileName));
    });
    return rendered;
};

describe("useSearch", () => {
    beforeEach(() => {
        mockSearch.mockClear();
        mockGetDoc.mockClear();
        vi.spyOn(globalThis, "fetch").mockResolvedValue({
            json: () => Promise.resolve({ index: "data" }),
        } as Response);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("initial state", () => {
        it("returns empty search results initially", () => {
            const { result } = renderHook(() => useSearch(false, "search-index.json"));
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });

        it("returns isPending false initially", () => {
            const { result } = renderHook(() => useSearch(false, "search-index.json"));
            expect(result.current.isPending).toBe(false);
        });
    });

    describe("when startSearch becomes true", () => {
        it("fetches the search index file", async () => {
            await act(async () => {
                renderHook(() => useSearch(true, "my-search-index.json"));
            });
            expect(fetch).toHaveBeenCalledWith("/my-search-index.json");
        });
    });

    describe("handleSearch", () => {
        it("does nothing when startSearch is false", async () => {
            const { result } = renderHook(() => useSearch(false, "search-index.json"));
            const event = { target: { value: "test query" } } as ChangeEvent<HTMLInputElement>;
            await act(async () => {
                result.current.handleSearch(event);
            });
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });

        it("returns empty results when the query is below the 3-char minimum", async () => {
            const { result } = await renderLoadedSearch();

            const event = { target: { value: "ab" } } as ChangeEvent<HTMLInputElement>;
            await act(async () => {
                result.current.handleSearch(event);
            });

            expect(mockSearch).not.toHaveBeenCalled();
            expect(result.current.search.type).toBe("search");
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });

        it("returns docs mapped from the search index when the query meets the minimum length", async () => {
            const { result } = await renderLoadedSearch();

            const event = { target: { value: "matrix" } } as ChangeEvent<HTMLInputElement>;
            await act(async () => {
                result.current.handleSearch(event);
            });

            expect(mockSearch).toHaveBeenCalledWith("matrix", { expand: true });
            expect(mockGetDoc).toHaveBeenCalledWith("post-1");
            expect(getResultsFromSearchResult(result.current.search)).toEqual([
                {
                    title: "Test Post",
                    slug: "post-1",
                    description: "desc",
                    tags: [],
                    authors: [],
                },
            ]);
        });
    });

    describe("resetSearch", () => {
        it("resets search results to type search with empty results", async () => {
            const { result } = renderHook(() => useSearch(false, "search-index.json"));
            await act(async () => {
                result.current.resetSearch();
            });
            expect(result.current.search.type).toBe("search");
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });

        it("clears previously found results", async () => {
            const { result } = await renderLoadedSearch();

            const event = { target: { value: "matrix" } } as ChangeEvent<HTMLInputElement>;
            await act(async () => {
                result.current.handleSearch(event);
            });
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(1);

            await act(async () => {
                result.current.resetSearch();
            });

            expect(result.current.search.type).toBe("search");
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });
    });
    describe("when a query is typed before the index has finished loading", () => {
        const deferredIndexFetch = () => {
            let resolveJson!: (data: unknown) => void;
            const json = new Promise<unknown>((resolve) => {
                resolveJson = resolve;
            });
            vi.spyOn(globalThis, "fetch").mockResolvedValue({ json: () => json } as Response);
            return resolveJson;
        };

        it("runs that query once the index arrives instead of leaving the results empty", async () => {
            const resolveJson = deferredIndexFetch();
            const { result } = await renderLoadedSearch();

            await act(async () => {
                result.current.handleSearch({ target: { value: "matrix" } } as ChangeEvent<HTMLInputElement>);
            });
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);

            await act(async () => {
                resolveJson({ index: "data" });
            });

            expect(mockSearch).toHaveBeenCalledWith("matrix", { expand: true });
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(1);
        });

        it("searches only for the latest query when several were typed before the index arrived", async () => {
            const resolveJson = deferredIndexFetch();
            const { result } = await renderLoadedSearch();

            await act(async () => {
                result.current.handleSearch({ target: { value: "rea" } } as ChangeEvent<HTMLInputElement>);
                result.current.handleSearch({ target: { value: "react" } } as ChangeEvent<HTMLInputElement>);
            });
            await act(async () => {
                resolveJson({ index: "data" });
            });

            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith("react", { expand: true });
        });

        it("does not search for a query that was reset before the index arrived", async () => {
            const resolveJson = deferredIndexFetch();
            const { result } = await renderLoadedSearch();

            await act(async () => {
                result.current.handleSearch({ target: { value: "matrix" } } as ChangeEvent<HTMLInputElement>);
                result.current.resetSearch();
            });
            await act(async () => {
                resolveJson({ index: "data" });
            });

            expect(mockSearch).not.toHaveBeenCalled();
            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });
    });

    describe("when the index cannot be loaded", () => {
        it("does not reject, and reports no results rather than throwing", async () => {
            const unhandled = vi.fn();
            process.on("unhandledRejection", unhandled);
            vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("404"));

            const { result } = await renderLoadedSearch();
            await act(async () => {
                result.current.handleSearch({ target: { value: "matrix" } } as ChangeEvent<HTMLInputElement>);
            });

            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
            expect(unhandled).not.toHaveBeenCalled();
            process.off("unhandledRejection", unhandled);
        });

        it("survives an index that is not valid json", async () => {
            vi.spyOn(globalThis, "fetch").mockResolvedValue({
                json: () => Promise.reject(new SyntaxError("Unexpected token")),
            } as unknown as Response);

            const { result } = await renderLoadedSearch();

            expect(getResultsFromSearchResult(result.current.search)).toHaveLength(0);
        });
    });
});
