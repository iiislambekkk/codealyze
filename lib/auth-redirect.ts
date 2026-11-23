export function getRoleHome(role?: string | null) {
    return role === "STUDENT" ? "/student" : "/teacher";
}

export function safeRedirectPath(value: string | string[] | undefined) {
    if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\x00-\x1f]/.test(value)) return null;
    if (value.startsWith("/login") || value.startsWith("/register")) return null;
    return value;
}
