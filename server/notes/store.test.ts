import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createNotesStore } from "./store.ts";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "domi-notes-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it("reopens the Markdown file from a fresh store and derives the list title", () => {
  const store = createNotesStore(dir);
  expect(store.list()).toEqual([]);
  const created = store.create("");
  const markdown = "# 我的笔记\n\n- [ ] 第一项\n";
  const saved = store.save(created.id, markdown, created.revision);
  expect(readFileSync(join(dir, "notes", `${created.id}.md`), "utf8")).toBe(markdown);
  const reopened = createNotesStore(dir);
  expect(reopened.read(created.id)).toEqual(saved);
  expect(reopened.list()).toEqual([{ id: created.id, title: "我的笔记", updatedAt: reopened.read(created.id)?.updatedAt }]);
});

it("accepts an identical retry and preserves a newer disk edit against a stale save", () => {
  const store = createNotesStore(dir);
  const first = store.create("First");
  const saved = store.save(first.id, "Second", first.revision);
  expect(store.save(first.id, "Second", first.revision)).toEqual(saved);
  writeFileSync(join(dir, "notes", `${first.id}.md`), "External edit");
  expect(store.save(first.id, "Stale text", first.revision)).toBe("conflict");
  expect(store.read(first.id)?.markdown).toBe("External edit");
  expect(store.read("../config")).toBeNull();
});

it("uses the text of a formatted heading after a callout marker as the title", () => {
  const store = createNotesStore(dir);
  const note = store.create(":::note\n### **==[阅读](https://example.invalid)==**\n:::");
  expect(store.list()[0]?.title).toBe("阅读");
  expect(store.read(note.id)?.title).toBe("阅读");
});

it("leaves an empty table untitled", () => {
  const store = createNotesStore(dir);
  store.create("|   |   |\n| - | - |\n|   |   |");
  expect(store.list()[0]?.title).toBe("");
});
