import {
    getAllImpactStories,
    getAllAnnualHighlights,
    getAllProjectCategories,
} from "@/lib/admin/impact";
import ImpactPageClient from "@/components/impact/ImpactPageClient";

import { safe } from "@/lib/safe-data";
export const revalidate = 60;

export default async function ImpactPage() {
    const [stories, highlights, projectCategories] = await Promise.all([
        safe(getAllImpactStories(), [], "impact stories"),
        safe(getAllAnnualHighlights(), [], "annual highlights"),
        safe(getAllProjectCategories(), [], "project categories"),
    ]);

    return (
        <ImpactPageClient
            stories={stories}
            highlights={highlights}
            projectCategories={projectCategories}
        />
    );
}