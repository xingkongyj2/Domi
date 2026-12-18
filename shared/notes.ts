/** A personal note as shown in the list, with its title taken from the Markdown. */
export interface NoteSummary {
  id: string;
  title: string;
  updatedAt: number;
}

/** A note and the revision an editor must send back when saving it. */
export interface NoteDocument extends NoteSummary {
  markdown: string;
  revision: string;
}

export const MAX_NOTE_BYTES = 512 * 1024;
