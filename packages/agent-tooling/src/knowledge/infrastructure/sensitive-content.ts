export function checkContent(text: string) {
    if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:ghp_|github_pat_|sk-)[\w-]{25,}/.test(text)) {
        throw new Error("Possible secret in note");
    }
}
