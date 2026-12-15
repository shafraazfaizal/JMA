import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { PRIVATE_BUCKET, PRIVATE_SCHEME } from "@/lib/private-files";

/**
 * Upload a visitor's file to the PRIVATE bucket (server-side, service role).
 * Returns the value to store in the DB ("private://<path>"), or throws.
 */
export async function uploadPrivateFile(file: File, folder: string, baseName?: string): Promise<string> {
    const supabase = createServiceRoleClient();

    const rawExt = (file.name.split(".").pop() || "bin").toLowerCase();
    const ext = rawExt.replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
    const safeBase = (baseName || "file")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "file";
    const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeBase}.${ext}`;

    const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, file, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
    });
    if (error) throw new Error(error.message);

    return `${PRIVATE_SCHEME}${path}`;
}
