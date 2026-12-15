// /quiz — short link printed under the newsletter QR code.
// Redirects to the newsletter quiz that is open right now, otherwise the most
// recent one, otherwise the quiz hub.

import { NextRequest, NextResponse } from "next/server";
import { getShortLinkSlug } from "@/lib/newsletter-quiz/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const slug = await getShortLinkSlug();
    const target = slug
        ? `/community/quiz/newsletter/${encodeURIComponent(slug)}`
        : "/community/quiz#newsletter";

    // 307 (temporary) so browsers never cache it — next month it points elsewhere.
    const response = NextResponse.redirect(new URL(target, request.url), 307);
    response.headers.set("Cache-Control", "no-store");
    return response;
}
