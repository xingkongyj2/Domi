// How a meeting is run on a cloud computer. The tools, cards and routine only see MeetingEngine, so another engine (a
// hosted meeting-bot service, say) can stand in for this one without changing them.
import type { MeetingEndReason, MeetingPlatform } from "../../shared/meetings.ts";

/** How the computer does speech-to-text: with a short-lived token, by sending audio back here (`chunks`), or by itself.
 * Never a provider key. */
export type SpeechGrant = { kind: "eleven"; token: string; rotateMs?: number } | { kind: "chunks" } | { kind: "whisper" };

export interface MeetingStart {
  id: string;
  url: string;
  platform: MeetingPlatform;
  name: string;
  consent: string;
  speech: SpeechGrant;
  maxMs: number;
  lobbyMs: number;
  aloneMs: number;
}

export type MeetingEvent = { seq: number; at: number } & (
  | { type: "phase"; phase: "joining" | "lobby" | "in_meeting" }
  | { type: "consent"; text: string }
  | { type: "participants"; others: number; names: string[] }
  | { type: "segment"; speaker: string | null; text: string; start: number; end: number }
  | { type: "chat"; from: string; text: string }
  | { type: "question"; from: string; text: string }
  | { type: "sent"; id: string; ok: boolean; error?: string }
  | { type: "need_token" }
  | { type: "audio"; n: number; start: number; ms: number; b64: string }
  | { type: "stt"; status: string; detail?: string }
  | { type: "ended"; reason: MeetingEndReason; detail?: string }
);

/** The computer a meeting runs on: shell commands that answer, and one that is started and left running. */
export interface MeetingComputer {
  run(command: string, timeoutMs: number): Promise<{ ok: boolean; stdout: string; stderr: string }>;
  start(command: string): Promise<{ ok: true } | { ok: false; error: string }>;
}

export interface MeetingEngine {
  join(computer: MeetingComputer, start: MeetingStart): Promise<void>;
  /** Events after `after`, waiting up to `waitSeconds` for the first; `alive` is false once the bot process is gone. */
  events(computer: MeetingComputer, id: string, after: number, waitSeconds: number): Promise<{ events: MeetingEvent[]; alive: boolean }>;
  chatSend(computer: MeetingComputer, id: string, message: { id: string; text: string }): Promise<void>;
  leave(computer: MeetingComputer, id: string): Promise<void>;
  /** Answers a need_token event. */
  supply(computer: MeetingComputer, id: string, grant: SpeechGrant): Promise<void>;
  /** Answers an audio event with its words, in milliseconds from `start`. */
  heard(computer: MeetingComputer, id: string, chunk: { start: number; words: Array<{ w: string; s: number; e: number }> }): Promise<void>;
}

const unavailable = async (): Promise<never> => {
  throw new Error("Meeting notes are unavailable in this build.");
};

export const unavailableMeetingEngine: MeetingEngine = {
  join: unavailable,
  events: unavailable,
  chatSend: unavailable,
  leave: unavailable,
  supply: unavailable,
  heard: unavailable,
};
