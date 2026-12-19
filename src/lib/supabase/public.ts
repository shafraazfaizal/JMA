import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Public (anon) Supabase client WITHOUT cookies — for reading public content
 * (events, news, campaigns, gallery…) on public pages.
 *
 * Why: the cookie-based client in ./server.ts reads cookies, and reading
 * cookies forces Next.js to render the page on EVERY request (slow, and it
 * ignored our `revalidate = 60`). With this client, public pages are cached at
 * Vercel's edge and refreshed every 60s or right after an admin edit.
 *
 * Only use it for tables whose RLS lets `anon` SELECT (all the public ones do).
 * Admin reads that need a logged-in user, and ALL writes, keep using ./server.ts.
 */
let client: SupabaseClient | null = null;

export function createPublicClient(): SupabaseClient {
    if (!client) {
        client = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
        );
    }
    return client;
}
