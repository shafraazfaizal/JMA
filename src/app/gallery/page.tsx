import { getAllAlbums } from "@/lib/admin/gallery";
import { safe } from "@/lib/safe-data";
import GalleryPageClient from "@/components/gallery/GalleryPageClient";

export const revalidate = 60;

export default async function GalleryPage() {
    const albums = await safe(getAllAlbums(), [], "gallery");

    return <GalleryPageClient albums={albums} />;
}