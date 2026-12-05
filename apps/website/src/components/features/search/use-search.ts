"use client";

import type { SearchablePostFields, SearchResult } from "@/types/search/search";
import elasticlunr from "elasticlunr";
import { ChangeEvent, useCallback, useEffect, useRef, useState, useMemo, useTransition } from "react";

const hasMinimumCharsToSearch = (query: string): boolean => query.length >= 3;

const searchFor = (query: string, searchIndex: elasticlunr.Index<SearchablePostFields>): SearchResult => {
    if (query && hasMinimumCharsToSearch(query) && searchIndex) {
        return {
            type: "search",
            results: searchIndex
                .search(query, { expand: true })
                .map((result) => searchIndex.documentStore.getDoc(result.ref)),
        };
    }
    return { type: "search", results: [] };
};

export const useSearch = (startSearch: boolean, searchIndexFileName: string) => {
    const [search, setSearch] = useState<SearchResult>({
        type: "search",
        results: [],
    });
    const [searchIndex, setSearchIndex] = useState<elasticlunr.Index<SearchablePostFields>>();
    const [isPending, startTransition] = useTransition();
    const latestQueryRef = useRef("");

    useEffect(() => {
        if (startSearch && !searchIndex) {
            fetch(`/${searchIndexFileName}`)
                .then((res) => res.json())
                .then((data) => {
                    const loadedIndex = elasticlunr.Index.load<SearchablePostFields>(data);

                    // The index is large, so a fast typist is done before it parses: run the latest
                    // query now, or the palette stays on "no results" until the next keystroke.
                    startTransition(() => {
                        setSearchIndex(loadedIndex);
                        setSearch(searchFor(latestQueryRef.current, loadedIndex));
                    });
                })
                // A missing or malformed index would otherwise surface only as an unhandled
                // rejection. Leaving searchIndex unset means the next time search starts — reopening
                // the palette, say — this effect runs again and retries.
                .catch(() => undefined);
        }
    }, [startSearch, searchIndex, searchIndexFileName]);

    const searchUsing = useMemo(
        () => (value: string) => {
            if (searchIndex) {
                startTransition(() => setSearch(searchFor(value, searchIndex)));
            } else {
                setSearch({ type: "search", results: [] });
            }
        },
        [searchIndex],
    );

    const handleSearch = (e: ChangeEvent<HTMLInputElement>) => {
        if (!startSearch) {
            return;
        }

        const value = e.target.value.trim();

        latestQueryRef.current = value;
        searchUsing(value);
    };

    const resetSearch = useCallback(() => {
        latestQueryRef.current = "";
        setSearch({ type: "search", results: [] });
    }, []);

    return {
        handleSearch,
        resetSearch,
        search,
        isPending,
    };
};
