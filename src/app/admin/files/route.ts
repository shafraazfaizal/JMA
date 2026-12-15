// GET /admin/files?path=<path in private bucket>
// Opens a private file (donation receipt / project document) for a logged-in
// admin by redirecting to a signed URL that expires after 2 minutes.
// proxy.ts already blocks /admin/* for logged-out visitors; we check again here.

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { PRIVATE_BUCKET, PRIVATE_ALLOWED_FOLDERS } from "@/lib/private-files";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        return NextResponse.redirect(new URL("/admin/login", request.url));
    }

    const path = request.nextUrl.searchParams.get("path") ?? "";
    const allowed =
        path.length > 0 &&
        !path.includes("..") &&
        PRIVATE_ALLOWED_FOLDERS.some((folder) => path.startsWith(folder));

    if (!allowed) {
        return new NextResponse("File not found.", { status: 404 });
    }

    const service = createServiceRoleClient();
    const { data, error } = await service.storage.from(PRIVATE_BUCKET).createSignedUrl(path, 120);

    if (error || !data?.signedUrl) {
        return new NextResponse("File not found.", { status: 404 });
    }

    return NextResponse.redirect(data.signedUrl);
}
