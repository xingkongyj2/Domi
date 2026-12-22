export const TODO_LIMITS = { title: 240, notes: 8000, list: 60, steps: 100 } as const;

export const TODO_REPEATS = ["daily", "weekdays", "weekly"] as const;

export interface TodoStep {
  title: string;
  done: boolean;
}

export interface TodoDraft {
  title: string;
  notes: string;
  list: string;
  important: boolean;
  /** Local calendar day (YYYY-MM-DD), independent of the device's time zone. */
  due: string | null;
  /** Local wall clock (HH:mm). Without a time a dated item is all-day. */
  time?: string;
  remind?: boolean;
  repeat?: typeof TODO_REPEATS[number];
  /** Present for daily habits. Each local day occurs at most once, starting at due. */
  checkIns?: string[];
  /** A habit appears on scheduled days in the checklist unless explicitly hidden. */
  showInList?: boolean;
  order?: number;
  steps: TodoStep[];
}

export interface Todo extends TodoDraft {
  id: string;
  revision: string;
  createdAt: number;
  completedAt: number | null;
}

export interface TodoSnapshot {
  items: Todo[];
  groups: string[];
}

/** Applied atomically. A null revision creates a missing item, including when undoing a deletion. */
export type TodoChange =
  | { type: "groups"; before: string[]; after: string[] }
  | { type: "save"; item: Omit<Todo, "revision"> & { revision: string | null } }
  | { type: "delete"; id: string; revision: string };
