import { createFileRoute } from "@tanstack/react-router";
import { serveBookImage } from "@/lib/book-image-access";

/**
 * Public read-only proxy for images stored in the private `book-images` bucket.
 * Only exact cover/gallery references on visible books authorize a download.
 */
export const Route = createFileRoute("/api/public/book-image/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const path = (params as { _splat?: string })._splat ?? "";
        const { publishedImageBooks, downloadAuthorizedBookImage } = await import("@/lib/book-images.server");
        return serveBookImage(path, {
          publishedBooks: publishedImageBooks,
          download: downloadAuthorizedBookImage,
        });
      },
    },
  },
});
