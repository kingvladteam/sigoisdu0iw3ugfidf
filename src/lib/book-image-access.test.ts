import { describe, expect, it, vi } from "vitest";
import { BOOK_IMAGE_RELAY_HEADER, bookImagePath, downloadHostedBookImage, serveBookImage } from "./book-image-access";

const path = "simeinyi-kod/cover.png";
const url = `/api/public/book-image/${path}`;
const book = { hidden: false, cover: url, gallery: [] };

describe("book photo access", () => {
  it("loads external-deployment photos only through the trusted catalog-checked endpoint", async () => {
    const fetchImage = vi.fn<typeof fetch>().mockResolvedValue(new Response(new Blob(["photo"], { type: "image/png" })));
    const image = await downloadHostedBookImage(path, fetchImage);
    expect(await image?.text()).toBe("photo");
    expect(fetchImage).toHaveBeenCalledWith(`https://ingigerdapreview.lovable.app${url}`, {
      headers: { [BOOK_IMAGE_RELAY_HEADER]: "1" }, redirect: "manual",
    });
  });
  it("does not forward unsafe paths to hosted storage", async () => {
    const fetchImage = vi.fn<typeof fetch>();
    expect(await downloadHostedBookImage("../private.png", fetchImage)).toBeNull();
    expect(fetchImage).not.toHaveBeenCalled();
  });
  it.each([404, 302])("rejects failed or redirected hosted responses (%s)", async (status) => {
    const fetchImage = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status }));
    expect(await downloadHostedBookImage(path, fetchImage)).toBeNull();
  });
  it("rejects non-image hosted responses", async () => {
    const fetchImage = vi.fn<typeof fetch>().mockResolvedValue(new Response("page", { headers: { "content-type": "text/html" } }));
    expect(await downloadHostedBookImage(path, fetchImage)).toBeNull();
  });
  it("serves a published book cover", async () => {
    const response = await serveBookImage(path, {
      publishedBooks: async () => [book],
      download: async () => new Blob(["photo"], { type: "image/png" }),
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("photo");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("serves a published gallery photo", async () => {
    const response = await serveBookImage(path, {
      publishedBooks: async () => [{ ...book, cover: null, gallery: [url] }],
      download: async () => new Blob(["photo"], { type: "image/png" }),
    });
    expect(response.status).toBe(200);
  });
  it("never downloads hidden book photos", async () => {
    const download = vi.fn();
    const response = await serveBookImage(path, { publishedBooks: async () => [{ ...book, hidden: true }], download });
    expect(response.status).toBe(404);
    expect(download).not.toHaveBeenCalled();
  });
  it("never downloads unreferenced files", async () => {
    const download = vi.fn();
    const response = await serveBookImage("private/document.png", { publishedBooks: async () => [book], download });
    expect(response.status).toBe(404);
    expect(download).not.toHaveBeenCalled();
  });
  it.each(["../secret.png", "folder//photo.png", "folder/%2e%2e/secret.png", "folder\\secret.png", "folder/./photo.png"])("rejects unsafe path %s", (unsafe) => {
    expect(bookImagePath(`/api/public/book-image/${unsafe}`)).toBeUndefined();
  });
  it("fails closed when catalog verification fails", async () => {
    const download = vi.fn();
    const response = await serveBookImage(path, { publishedBooks: async () => { throw new Error("unavailable"); }, download });
    expect(response.status).toBe(404);
    expect(download).not.toHaveBeenCalled();
  });
  it("does not serve executable content", async () => {
    const response = await serveBookImage(path, {
      publishedBooks: async () => [book],
      download: async () => new Blob(["<script>"], { type: "text/html" }),
    });
    expect(response.status).toBe(404);
  });
});