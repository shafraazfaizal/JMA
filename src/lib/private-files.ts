// Helpers for files kept in the PRIVATE "private-uploads" bucket
// (donation receipts, project request documents).
//
// Stored value format in the DB:  "private://<path inside bucket>"
// Older rows still hold full public URLs from the "media" bucket — those keep
// working as-is (see privateFileHref).
//
// This file has no server-only imports, so client components can use
// privateFileHref() to build links.

export const PRIVATE_BUCKET = "private-uploads";
export const PRIVATE_SCHEME = "private://";
const SITE_URL = "https://jaffnamuslimuk.org";

/** Folders the admin file viewer is allowed to open. */
export const PRIVATE_ALLOWED_FOLDERS = ["donations/", "project-requests/"];

export function isPrivateRef(value: string | null | undefined): value is string {
    return !!value && value.startsWith(PRIVATE_SCHEME);
}

/**
 * Link for viewing a stored file.
 * - "private://..." → /admin/files?path=... (login required, short-lived signed URL)
 * - legacy public URL → returned unchanged
 */
export function privateFileHref(value: string, absolute = false): string {
    if (!isPrivateRef(value)) return value;
    const path = value.slice(PRIVATE_SCHEME.length);
    const rel = `/admin/files?path=${encodeURIComponent(path)}`;
    return absolute ? `${SITE_URL}${rel}` : rel;
}
