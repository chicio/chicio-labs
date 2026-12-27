export function isExecutable(mode: number): boolean {
    return (mode & 0o111) !== 0;
}
