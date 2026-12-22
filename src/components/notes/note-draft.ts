import { ApiError } from "@/state/api";
import type { NoteDocument, NoteFolderPath, NoteSummary } from "../../../shared/notes";
import { notesApi } from "./notes-api";

const SAVE_DELAY_MS = 400;
type SaveStatus = "saved" | "pending" | "error" | "conflict" | "too-large";

export class NoteDraft {
  readonly id: string;
  text: string;
  private persisted: string;
  private revision: string;
  private status: SaveStatus = "saved";
  private inFlight?: Promise<void>;
  private uncertain = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(note: NoteDocument, private readonly onSaved: (summary: NoteSummary, markdown: string) => void, readonly folder: NoteFolderPath) {
    this.id = note.id;
    this.text = this.persisted = note.markdown;
    this.revision = note.revision;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getStatus = () => this.status;

  private setStatus(status: SaveStatus) {
    if (this.status === status) return;
    this.status = status;
    for (const listener of this.listeners) listener();
  }

  edit = (text: string) => {
    if (text === this.text) return;
    this.text = text;
    if (this.status === "conflict") return;
    this.setStatus("pending");
    clearTimeout(this.timer);
    this.timer = setTimeout(this.flush, SAVE_DELAY_MS);
  };

  flush = () => {
    clearTimeout(this.timer);
    if (this.inFlight || this.status === "conflict") return;
    if (this.text === this.persisted && !this.uncertain) {
      this.setStatus("saved");
      return;
    }
    const text = this.text;
    this.inFlight = this.save(text).finally(() => {
      this.inFlight = undefined;
      if (this.text !== text && this.status !== "conflict") this.flush();
    });
  };

  async finishSaving() {
    this.flush();
    while (this.inFlight) await this.inFlight;
    return this.status === "saved";
  }

  private async save(text: string) {
    this.setStatus("pending");
    try {
      const { revision, ...summary } = await notesApi.save(this.id, text, this.revision, this.folder);
      this.persisted = text;
      this.revision = revision;
      this.uncertain = false;
      this.onSaved(summary, text);
      if (this.text === text) this.setStatus("saved");
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      this.uncertain ||= status === undefined || status >= 500;
      this.setStatus(status === 404 || status === 409 ? "conflict" : status === 413 ? "too-large" : "error");
    }
  }
}
