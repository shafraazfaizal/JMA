// src/app/community/showcase/page.tsx
import { getPublishedShowcaseSubmissions } from "@/lib/admin/showcase";
import { safe } from "@/lib/safe-data";
import ShowcaseClient from "@/components/community/ShowcaseClient";

export const revalidate = 60;

export default async function ShowcasePage() {
    const submissions = await safe(getPublishedShowcaseSubmissions(), [], "showcase");
    return <ShowcaseClient submissions={submissions} />;
}