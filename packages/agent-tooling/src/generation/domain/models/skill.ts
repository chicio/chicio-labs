export interface Skill {
    name: string;
    targets?: readonly string[];
    files: readonly { path: string; content: Uint8Array; executable: boolean }[];
}
