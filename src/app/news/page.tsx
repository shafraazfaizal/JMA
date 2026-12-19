import { getAllNewsArticles } from "@/lib/admin/news";
import { safe } from "@/lib/safe-data";
import NewsPageClient from "@/components/news/NewsPageClient";

export const revalidate = 60;

export default async function NewsPage() {
    const articles = await safe(getAllNewsArticles(), [], "news");

    return <NewsPageClient articles={articles} />;
}