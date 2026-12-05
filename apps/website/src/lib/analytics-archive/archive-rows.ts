import type { ArchiveRow } from "@/types/content/analytics-archive";

export const compareRows = (a: ArchiveRow, b: ArchiveRow): number => {
    const left = a[0].join("\u0000");
    const right = b[0].join("\u0000");

    if (left < right) {
        return -1;
    }

    return left > right ? 1 : 0;
};
