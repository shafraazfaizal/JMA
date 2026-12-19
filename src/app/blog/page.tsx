import { getAllBlogPosts } from "@/lib/admin/blog";
import { safe } from "@/lib/safe-data";
import BlogPageClient from "@/components/blog/BlogPageClient";

export const revalidate = 60;

export default async function BlogPage() {
    const posts = await safe(getAllBlogPosts(), [], "blog");

    return <BlogPageClient posts={posts} />;
}