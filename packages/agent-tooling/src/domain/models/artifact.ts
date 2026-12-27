export interface Artifact {
    path: string;
    content: string | Uint8Array;
    executable?: boolean;
}
