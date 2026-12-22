import { tags } from "@lezer/highlight";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorState, Prec } from "@codemirror/state";
import { t } from "@/lib/i18n";

export const noteHighlight = Prec.highest(syntaxHighlighting(HighlightStyle.define([
  { tag: tags.heading, fontWeight: "600", color: "var(--color-ink)" },
  { tag: tags.strong, fontWeight: "600" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.comment, tags.quote, tags.processingInstruction, tags.meta, tags.punctuation], color: "var(--color-ink-secondary)" },
  { tag: [tags.url, tags.link, tags.keyword, tags.tagName, tags.number, tags.bool], color: "var(--color-accent-text)" },
  { tag: [tags.string, tags.monospace, tags.attributeName], color: "var(--color-ink-secondary)" },
])));

export const notePhrases = EditorState.phrases.of({
  Find: t("notes.find"), Replace: t("notes.replace"), next: t("notes.next"), previous: t("notes.previous"),
  all: t("notes.all"), "match case": t("notes.case"), regexp: t("notes.regex"), "by word": t("notes.word"),
  replace: t("notes.replace"), "replace all": t("notes.replaceAll"), close: t("common.close"),
});
