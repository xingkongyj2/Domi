export const TODO_LIMITS = { title: 240, notes: 8000, list: 60, steps: 100 } as const;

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
  steps: TodoStep[];
}

export interface Todo extends TodoDraft {
  id: string;
  revision: string;
  createdAt: number;
  completedAt: number | null;
}

/** Applied atomically. A null revision creates a missing item, including when undoing a deletion. */
export type TodoChange =
  | { type: "save"; item: Omit<Todo, "revision"> & { revision: string | null } }
  | { type: "delete"; id: string; revision: string };
