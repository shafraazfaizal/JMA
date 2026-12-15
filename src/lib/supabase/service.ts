import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Pure service-role client (bypasses RLS). Server-only.
 *
 * Unlike createServiceClient() in ./server.ts, this one does NOT read the
 * visitor's auth cookies — so it always acts as the service role, even when an
 * admin happens to be logged in while using the public site.
 *
 * Use ONLY for trusted server-side work: loading quiz questions (correct
 * answers stay on the server), inserting public submissions, private uploads
 * and signed URLs.
 */
export function createServiceRoleClient() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } }
    );
}
