export const BOOK_IMAGE_PREFIX = "/api/public/book-image/";
export const BOOK_IMAGE_RELAY_HEADER = "x-book-image-relay";

// External deployments do not have Lovable Cloud's private storage credentials.
// The hosted endpoint independently verifies the live catalog before serving photos.
export async function downloadHostedBookImage(path: string, fetchImage: typeof fetch = fetch): Promise<Blob | null> {
  if (!bookImagePath(`${BOOK_IMAGE_PREFIX}${path}`)) return null;
  const response = await fetchImage(`https://ingigerdapreview.lovable.app${BOOK_IMAGE_PREFIX}${path}`, {
    headers: { [BOOK_IMAGE_RELAY_HEADER]: "1" },
    redirect: "manual",
  });
  if (!response.ok || !/^image\/(jpeg|png|webp|gif|avif)$/.test(response.headers.get("content-type") ?? "")) return null;
  return response.blob();
}

export function bookImagePath(url: string): string | undefined {
  if (!url.startsWith(BOOK_IMAGE_PREFIX)) return undefined;
  const path = url.slice(BOOK_IMAGE_PREFIX.length);
  if (!path || path.length > 1024 || /[%\\?#\u0000-\u001f]/.test(path)) return undefined;
  if (path.split("/").some((segment) => !segment || segment === "." || segment === "..")) return undefined;
  return path;
}

type ImageBook = { hidden: boolean; cover: string | null; gallery: string[] | null };

export function isPublishedBookImage(path: string, books: ImageBook[]): boolean {
  const url = `${BOOK_IMAGE_PREFIX}${path}`;
  return bookImagePath(url) === path && books.some((book) =>
    !book.hidden && (book.cover === url || book.gallery?.includes(url)),
  );
}

export async function serveBookImage(path: string, dependencies: {
  publishedBooks: () => Promise<ImageBook[]>;
  download: (path: string) => Promise<Blob | null>;
}): Promise<Response> {
  const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  if (!bookImagePath(`${BOOK_IMAGE_PREFIX}${path}`)) return notFound();
  try {
    if (!isPublishedBookImage(path, await dependencies.publishedBooks())) return notFound();
    const image = await dependencies.download(path);
    if (!image || !/^image\/(jpeg|png|webp|gif|avif)$/.test(image.type)) return notFound();
    return new Response(image, { headers: {
      "content-type": image.type,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    } });
  } catch {
    return notFound();
  }
}