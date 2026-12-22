import { fromMarkdown } from "mdast-util-from-markdown";
import { mathFromMarkdown } from "mdast-util-math";
import { math } from "micromark-extension-math";
import { relayLink, serverFetch } from "@/lib/relay-server";
import { NOTE_IMAGE_PATH } from "../../../shared/notes";
import { notesApi } from "./notes-api";

function localImage(src: string) {
  return src.startsWith(NOTE_IMAGE_PATH) && /^[a-f0-9-]{36}$/.test(src.slice(NOTE_IMAGE_PATH.length));
}

const dataImage = /^data:image\/(?:png|jpeg|gif|webp);base64,/i;
const fileData = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(reader.error);
  reader.onload = () => resolve(String(reader.result));
  reader.readAsDataURL(blob);
});

export async function uploadNoteImage(file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error("Image too large");
  const data = (await fileData(file)).split(",")[1];
  return (await notesApi.image(data)).url;
}

async function embedded(src: string) {
  const reply = await serverFetch(src);
  if (!reply.ok) throw new Error("Missing image");
  return fileData(await reply.blob());
}

export function noteImageUrl(src: string) {
  return localImage(src) || /^https?:\/\//i.test(src) || dataImage.test(src) ? src : "";
}

export async function previewImage(src: string) {
  const url = noteImageUrl(src);
  if (url.startsWith(NOTE_IMAGE_PATH) && relayLink()) return embedded(url);
  return url || "data:,";
}

async function rewriteImages(text: string, matches: (url: string) => boolean, convert: (url: string) => Promise<string>) {
  const tree = fromMarkdown(text, { extensions: [math()], mdastExtensions: [mathFromMarkdown()] });
  const images: { url: string; start: number; reference?: string }[] = [];
  const references = new Set<string>();
  function collect(node: typeof tree.children[number]) {
    if ("children" in node) node.children.forEach(collect);
    if (node.type === "imageReference") references.add(node.identifier);
    if ((node.type !== "image" && node.type !== "definition") || !matches(node.url)) return;
    const start = node.position?.start.offset;
    if (start == null) return;
    const raw = text.slice(start, node.position?.end.offset);
    const offset = raw.indexOf(node.url, (node.type === "image" ? raw.indexOf("](") : raw.indexOf("]:")) + 2);
    if (offset >= 0) images.push({ url: node.url, start: start + offset, reference: node.type === "definition" ? node.identifier : undefined });
  }
  tree.children.forEach(collect);
  const converted = new Map<string, string>();
  let result = "";
  let cursor = 0;
  for (const { url, start, reference } of images) {
    if (reference && !references.has(reference)) continue;
    const replacement = converted.get(url) ?? await convert(url);
    converted.set(url, replacement);
    result += text.slice(cursor, start) + replacement;
    cursor = start + url.length;
  }
  return result + text.slice(cursor);
}

export async function portableMarkdown(text: string) {
  return text.includes(NOTE_IMAGE_PATH) ? rewriteImages(text, localImage, embedded) : text;
}

export async function importMarkdown(file: File) {
  const text = (await file.text()).replace(/^\uFEFF/, "");
  if (!/data:image\//i.test(text)) return text;
  return rewriteImages(text, (url) => dataImage.test(url), async (url) => (await notesApi.image(url.split(",")[1])).url);
}
