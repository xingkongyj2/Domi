import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { noteForExport, noteMarkdown, splitNote } from "../../shared/notes.ts";
import { createNotesStore } from "./store.ts";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "domi-notes-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it("reopens the Markdown file from a fresh store and derives the list title", () => {
  const store = createNotesStore(dir);
  expect(store.list()).toEqual({ folders: [], notes: [] });
  const created = store.create("")!;
  const markdown = "# 我的笔记\n\n- [ ] 第一项\n";
  const saved = store.save(created.id, markdown, created.revision);
  expect(readFileSync(join(dir, "notes", `${created.id}.md`), "utf8")).toBe(markdown);
  const reopened = createNotesStore(dir);
  expect(reopened.read(created.id)).toEqual(saved);
  expect(reopened.list()?.notes).toEqual([{ id: created.id, title: "我的笔记", updatedAt: reopened.read(created.id)?.updatedAt,
    createdAt: created.createdAt, sizeBytes: Buffer.byteLength(markdown) }]);
});

it.each(["第一段\n\n第二段", "# 正文中的一级标题\n\n内容", "- [ ] 记录\n- [x] 整理"])(
  "keeps a cleared title empty through save, reopen and rename with body %s", (body) => {
    const store = createNotesStore(dir);
    const note = store.create("# 标题\n\n" + body)!;
    const fields = splitNote(note.markdown);
    const edited = noteMarkdown(fields, "", fields.body);
    expect(store.save(note.id, edited, note.revision)).toMatchObject({ title: "" });
    const reopened = createNotesStore(dir);
    expect(reopened.list([], true)?.notes[0]).toMatchObject({ title: "", preview: body });
    const saved = reopened.read(note.id)!;
    expect(splitNote(saved.markdown)).toMatchObject({ title: "", body });
    expect(noteForExport(saved.markdown)).toBe(body);
    expect(reopened.rename(note.id, [], "新标题")).toMatchObject({ markdown: "# 新标题\n\n" + body });
  },
);

it("keeps the original Markdown heading and metadata when only the body is deleted", () => {
  const header = '---\r\ntags: [work]\r\n---\r\n<div align="center">\r\n\r\n# **周记**\r\n\r\n</div>';
  const fields = splitNote(header + "\r\n\r\n正文");
  expect(fields).toMatchObject({ title: "周记", body: "正文", alignment: "center" });
  expect(noteMarkdown(fields, fields.title, "")).toBe(header);
  expect(noteMarkdown(fields, "新标题", fields.body)).toBe(header.replace("**周记**", "新标题") + "\r\n\r\n正文");
});

it("does not promote body text to a title when creating an untitled note", () => {
  const fields = splitNote("");
  const body = "# 章节\n\n**保留格式**";
  const markdown = noteMarkdown(fields, "", body);
  expect(splitNote(markdown)).toMatchObject({ title: "", body });
  expect(noteMarkdown(splitNote(markdown), "", "")).toBe("");
  expect(splitNote("第一行\n\n第二行")).toMatchObject({ title: "", body: "第一行\n\n第二行" });
});

it.each(["1. 第一天", "- 旅行", "> 标记", "标题 **原样**", "C#"])("keeps literal title text %s on reopen", (title) => {
  const markdown = noteMarkdown(splitNote(""), title, "第一段");
  expect(splitNote(markdown)).toMatchObject({ title, body: "第一段" });
});

it("reports the entire UTF-8 file size and keeps creation dates across edits, moves and restore", () => {
  const store = createNotesStore(dir);
  const note = store.create("")!;
  expect(note.sizeBytes).toBe(0);
  expect(note.createdAt).toBeGreaterThan(0);
  const body = "海浪🌊".repeat(1200);
  store.save(note.id, "# 观察\n\n" + body, note.revision);
  const renamed = store.rename(note.id, [], "岸边观察");
  const metadata = { createdAt: note.createdAt, sizeBytes: Buffer.byteLength("# 岸边观察\n\n" + body) };
  expect(renamed).toMatchObject(metadata);
  store.createFolder([], "手记");
  const folderCreated = store.list([], true)?.covers?.[0].createdAt;
  expect(folderCreated).toBeGreaterThan(0);
  store.move(note.id, [], ["手记"]);
  const { token } = store.deleteNote(note.id, ["手记"])!;
  store.restore(["手记"], token);
  store.renameFolder(["手记"], "归档");
  const reopened = createNotesStore(dir);
  expect(reopened.list([], true)?.covers?.[0]).toMatchObject({ count: 1, createdAt: folderCreated });
  expect(reopened.list(["归档"], true)?.notes[0]).toMatchObject(metadata);
  expect(reopened.read(note.id, ["归档"])).toMatchObject(metadata);
});

it("accepts an identical retry and preserves a newer disk edit against a stale save", () => {
  const store = createNotesStore(dir);
  const first = store.create("First")!;
  const saved = store.save(first.id, "Second", first.revision);
  expect(store.save(first.id, "Second", first.revision)).toEqual(saved);
  writeFileSync(join(dir, "notes", `${first.id}.md`), "External edit");
  expect(store.save(first.id, "Stale text", first.revision)).toBe("conflict");
  expect(store.read(first.id)?.markdown).toBe("External edit");
  expect(store.read("../config")).toBeNull();
});

it("uses the text of a formatted heading after a callout marker as the title", () => {
  const store = createNotesStore(dir);
  const note = store.create(":::note\n### **==[阅读](https://example.invalid)==**\n:::")!;
  expect(store.list()?.notes[0]?.title).toBe("阅读");
  expect(store.read(note.id)?.title).toBe("阅读");
});

it("leaves an empty table untitled", () => {
  const store = createNotesStore(dir);
  store.create("|   |   |\n| - | - |\n|   |   |");
  expect(store.list()?.notes[0]?.title).toBe("");
});

it("keeps alignment markup out of gallery text and preserves it when renaming", () => {
  const store = createNotesStore(dir);
  const markdown = '<div align="center">\n\n# 标题\n\n</div>\n\n<div align="right">\n\n正文\n\n</div>';
  const note = store.create(markdown)!;
  expect(store.list([], true)?.notes[0]).toMatchObject({ title: "标题", preview: "正文" });
  expect(store.rename(note.id, [], "新标题")).toMatchObject({
    title: "新标题", markdown: markdown.replace("# 标题", "# 新标题"),
  });
});

it("keeps root notes readable while storing nested notes in their directories", () => {
  const store = createNotesStore(dir);
  const rootNote = store.create("根笔记")!;
  expect(store.createFolder([], "工作")).toBe("created");
  expect(store.createFolder(["工作"], "计划")).toBe("created");
  expect(store.createFolder(["工作"], "计划")).toBe("exists");
  const folder = ["工作", "计划"];
  const nested = store.create("初稿", folder)!;
  expect(store.save(nested.id, "# 定稿", nested.revision, folder)).toMatchObject({ title: "定稿" });
  expect(readFileSync(join(dir, "notes", ...folder, `${nested.id}.md`), "utf8")).toBe("# 定稿");

  const reopened = createNotesStore(dir);
  expect(reopened.list()?.folders).toEqual(["工作"]);
  expect(reopened.list(["工作"])).toEqual({ folders: ["计划"], notes: [] });
  expect(reopened.list(folder)?.notes.map((note) => note.title)).toEqual(["定稿"]);
  expect(reopened.read(rootNote.id)?.markdown).toBe("根笔记");
  expect(reopened.read(nested.id)).toBeNull();
  expect(reopened.list(["不存在"])).toBeNull();
  expect(reopened.createFolder([], "新建/子目录")).toBeNull();
});

it("moves existing Markdown intact and renames the heading without losing a body-only first paragraph", () => {
  const store = createNotesStore(dir);
  store.createFolder([], "工作");
  const original = "第一段\r\n\r\n- [ ] 第二段\r\n";
  const note = store.create(original)!;
  expect(store.move(note.id, [], ["工作"])).toEqual(note);
  expect(store.read(note.id)).toBeNull();
  expect(store.rename(note.id, ["工作"], "标题")).toMatchObject({ title: "标题", markdown: "# 标题\r\n\r\n" + original });
  expect(store.rename(note.id, ["工作"], "第一版 $1")).toMatchObject({ title: "第一版 $1", markdown: "# 第一版 $1\r\n\r\n" + original });
  expect(store.move(note.id, ["工作"], [])).toMatchObject({ title: "第一版 $1" });
  expect(store.save(note.id, "Stale", note.revision)).toBe("conflict");
  expect(store.read(note.id)?.markdown).toBe("# 第一版 $1\r\n\r\n" + original);
});

it("keeps the whole folder together across rename, deletion and undo, including nested notes", () => {
  const store = createNotesStore(dir);
  store.createFolder([], "项目");
  store.createFolder(["项目"], "本周");
  const note = store.create("# 进度", ["项目", "本周"])!;
  expect(store.renameFolder(["项目"], "工作")).toBe("ok");
  expect(store.list(["项目"])).toBeNull();
  const deleted = store.deleteFolder(["工作"])!;
  expect(store.list()).toEqual({ folders: [], notes: [] });
  expect(store.read(note.id, ["工作", "本周"])).toBeNull();
  const reopened = createNotesStore(dir);
  expect(reopened.restore([], deleted.token)).toBe("ok");
  expect(reopened.restore([], deleted.token)).toBeNull();
  expect(reopened.read(note.id, ["工作", "本周"])).toEqual(note);
  const file = reopened.deleteNote(note.id, ["工作", "本周"])!;
  expect(reopened.list(["工作", "本周"])).toEqual({ folders: [], notes: [] });
  expect(reopened.restore(["工作", "本周"], file.token)).toBe("ok");
  expect(reopened.read(note.id, ["工作", "本周"])).toEqual(note);
});

it("keeps both originals on a name collision during move, rename or undo", () => {
  const store = createNotesStore(dir);
  store.createFolder([], "一");
  store.createFolder([], "二");
  const note = store.create("原文", ["一"])!;
  writeFileSync(join(dir, "notes", "二", `${note.id}.md`), "另一篇");
  expect(store.move(note.id, ["一"], ["二"])).toBe("exists");
  expect(store.renameFolder(["一"], "二")).toBe("exists");
  const deletion = store.deleteFolder(["一"])!;
  store.createFolder([], "一");
  expect(store.restore([], deletion.token)).toBe("exists");
  expect(store.renameFolder(["一"], "三")).toBe("ok");
  expect(store.restore([], deletion.token)).toBe("ok");
  expect(store.read(note.id, ["一"])).toEqual(note);
  expect(store.read(note.id, ["二"])?.markdown).toBe("另一篇");
  expect(store.deleteFolder([])).toBeNull();
  expect(store.renameFolder([], "三")).toBeNull();
  expect(store.move(note.id, ["一"], [".."])).toBeNull();
});

it("persists a mixed order per directory through edits, renames, moves, creation and undo", () => {
  const store = createNotesStore(dir);
  store.createFolder([], "Work");
  store.createFolder([], "Other");
  const first = store.create("# First")!;
  const second = store.create("# Second")!;
  const order = [second.id, "folder:Work", first.id, "folder:Other"];
  expect(store.reorder([], order)).toBe("ok");
  expect(createNotesStore(dir).list()?.order).toEqual(order);
  store.save(first.id, "# Edited", first.revision);
  store.rename(second.id, [], "Renamed");
  expect(store.list()?.order).toEqual(order);

  store.createFolder(["Work"], "A");
  const child = store.create("Child", ["Work"])!;
  expect(store.reorder(["Work"], [child.id, "folder:A"])).toBe("ok");
  expect(store.renameFolder(["Work"], "Projects")).toBe("ok");
  expect(store.move(first.id, [], ["Projects"])).toMatchObject({ id: first.id });
  expect(store.list(["Projects"])?.order).toEqual([child.id, "folder:A", first.id]);
  const next = store.create("New")!;
  expect(store.list()?.order).toEqual([second.id, "folder:Projects", "folder:Other", next.id]);
  const deleted = store.deleteFolder(["Projects"])!;
  expect(store.list()?.order).toEqual([second.id, "folder:Other", next.id]);
  expect(store.restore([], deleted.token)).toBe("ok");
  expect(store.list()?.order).toEqual([second.id, "folder:Projects", "folder:Other", next.id]);
  expect(store.list(["Projects"])?.order).toEqual([child.id, "folder:A", first.id]);
});

it("rejects incomplete, duplicate and stale order changes and accepts identical retries", () => {
  const store = createNotesStore(dir);
  const a = store.create("A")!;
  const b = store.create("B")!;
  const first = [a.id, b.id];
  const next = [b.id, a.id];
  expect(store.reorder([], first)).toBe("ok");
  expect(store.reorder([], [a.id], first)).toBe("conflict");
  expect(store.reorder([], [a.id, a.id], first)).toBe("conflict");
  expect(store.reorder([], ["folder:missing", b.id], first)).toBe("conflict");
  expect(store.reorder([], next, first)).toBe("ok");
  expect(store.reorder([], next, first)).toBe("ok");
  expect(store.reorder([], first, first)).toBe("conflict");
  expect(store.list()?.order).toEqual(next);
});

it("uses the folder order for the cover and keeps ordinary listings lightweight", () => {
  const store = createNotesStore(dir);
  store.createFolder([], "阅读");
  const folder = ["阅读"];
  store.createFolder(folder, "收藏");
  const one = store.create("# 首页\r\n\r\n**正文**", folder)!;
  const two = store.create("# 次页\n\n补充", folder)!;
  store.reorder(folder, ["folder:收藏", one.id, two.id]);
  expect(store.list([], true)?.covers).toMatchObject([
    { name: "阅读", count: 3, first: { id: one.id, title: "首页", preview: "**正文**" } },
  ]);
  expect(store.list(folder)?.notes[0]).not.toHaveProperty("preview");
  expect(store.list(folder, true)?.notes.find((note) => note.id === two.id)?.preview).toBe("补充");
});

it("searches the full body in nested folders, respects title scope and excludes deleted notes", async () => {
  const store = createNotesStore(dir);
  store.createFolder([], "工作");
  store.createFolder(["工作"], "本月");
  const folder = ["工作", "本月"];
  const note = store.create("# 工作计划\n\n" + "数据".repeat(3100) + "Alpha测试", folder)!;
  const search = (query: string, titles = false) => store.search(query, () => false, titles);
  expect(await search("alpha")).toMatchObject([{ folder, id: note.id, excerpt: expect.stringContaining("Alpha测试") }]);
  expect(await search("Alpha", true)).toEqual([]);
  expect(await search("计划", true)).toMatchObject([{ folder, id: note.id }]);
  expect(await store.search("Alpha", () => true)).toEqual([]);
  store.deleteNote(note.id, folder);
  expect(await search("Alpha")).toEqual([]);
});

it("stores raster images separately and checks their type again on read", () => {
  const store = createNotesStore(dir);
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  expect(store.addImage(Buffer.from("not a picture"))).toBeNull();
  const id = store.addImage(bytes)!;
  const reopened = createNotesStore(dir);
  expect(reopened.image(id)).toEqual({ bytes, mime: "image/png" });
  expect(reopened.list()).toEqual({ folders: [], notes: [] });
  expect(reopened.image("../" + id)).toBeNull();
  writeFileSync(join(dir, "notes", ".images", id), "not a picture");
  expect(reopened.image(id)).toBeNull();
});

it("keeps YAML metadata above a renamed title and out of the card preview", () => {
  const store = createNotesStore(dir);
  const properties = "---\r\ntags: [books]\r\n---\r\n";
  const note = store.create(properties + "# 标题\r\n\r\n阅读笔记")!;
  expect(store.list([], true)?.notes[0]).toMatchObject({ title: "标题", preview: "阅读笔记" });
  expect(store.rename(note.id, [], "读书")).toMatchObject({ markdown: properties + "# 读书\r\n\r\n阅读笔记" });
});
