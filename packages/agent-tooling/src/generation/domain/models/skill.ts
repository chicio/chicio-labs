export interface Skill {
    name: string;
    files: readonly { path: string; content: Uint8Array; executable: boolean }[];
}
