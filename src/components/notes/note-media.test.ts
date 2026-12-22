// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { serverFetch } from "@/lib/relay-server";
import { importMarkdown, noteImageUrl, portableMarkdown } from "./note-media";
import { notesApi } from "./notes-api";

vi.mock("@/lib/relay-server", () => ({ serverFetch: vi.fn() }));
vi.mock("./notes-api", () => ({ notesApi: { image: vi.fn() } }));

const src = "/api/notes/images/c837d020-f49d-46cf-a3bc-ad28a32784fa";
const data = "data:image/png;base64,YWJj";

it("converts image destinations once while preserving Markdown examples, titles and line breaks", async () => {
  const examples = [
    "`![](" + src + ")`", "```md", "![](" + data + ")", "```",
    "[link](" + src + ")", "![remote](https://example.invalid" + src + ")",
  ].join("\r\n");
  function document(url: string) {
    return [examples, '![A](' + url + ' "A")', "![B][pic]", "", "[pic]: <" + url + ">"].join("\r\n");
  }
  vi.mocked(serverFetch).mockResolvedValue(new Response(new Blob(["abc"], { type: "image/png" })));
  const markdown = await portableMarkdown(document(src));
  expect(markdown).toBe(document(data));
  expect(serverFetch).toHaveBeenCalledExactlyOnceWith(src);

  vi.mocked(notesApi.image).mockResolvedValue({ url: src });
  expect(await importMarkdown(new File([markdown], "example.md"))).toBe(document(src));
  expect(notesApi.image).toHaveBeenCalledExactlyOnceWith("YWJj");
});

it("accepts supported images without exposing arbitrary local paths", () => {
  expect(noteImageUrl(src)).toBe(src);
  expect(noteImageUrl(data)).toBe(data);
  expect(noteImageUrl("file:///example.png")).toBe("");
  expect(noteImageUrl("/api/notes/images/other")).toBe("");
  expect(noteImageUrl("data:image/svg+xml;base64,YWJj")).toBe("");
});
