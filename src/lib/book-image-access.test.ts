import { describe, expect, it, vi } from "vitest";
import { bookImagePath, serveBookImage } from "./book-image-access";

const path = "simeinyi-kod/cover.png";
const url = `/api/public/book-image/${path}`;
const book = { hidden: false, cover: url, gallery: [] };

describe("book photo access", () => {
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