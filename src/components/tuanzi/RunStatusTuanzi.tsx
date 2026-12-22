import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { TuanziMascot } from "./TuanziMascot";
export type RunTuanziMood = "success" | "failed" | "warning" | "running" | "idle";

const looks = { success: "habits", failed: "slides", warning: "sun", running: "travel", idle: "weather" } as const;
const PALETTE: Record<RunTuanziMood, { bg: string; border: string; badge: string }> = {
  success: { bg: "#EFFAF4", border: "#CBEAD7", badge: "#22B573" },
  failed: { bg: "#FEF3F3", border: "#F6CDCD", badge: "#EF4444" },
  warning: { bg: "#FFF9EC", border: "#F2DCAD", badge: "#F2A21B" },
  running: { bg: "#F2F7FF", border: "#D0E2FF", badge: "#2F7BFF" },
  idle: { bg: "#F5F4F2", border: "#E4E2DC", badge: "#A8A49E" },
};

function resolveMood(status: string): RunTuanziMood {
  if (["success", "pass", "repaired", "completed", "done"].includes(status)) return "success";
  if (["failed", "fail", "error", "escalated"].includes(status)) return "failed";
  if (["warning", "warn", "incomplete", "interrupted"].includes(status)) return "warning";
  if (["running", "active", "working"].includes(status)) return "running";
  return "idle";
}

export function RunStatusTuanzi({ status, size = 36 }: { status: string; size?: number }) {
  const mood = resolveMood(status);
  const theme = PALETTE[mood];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className="shrink-0 select-none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="38" height="38" rx="11" fill={theme.bg} stroke={theme.border} strokeWidth="1.2" />
      <g className={mood === "running" ? "tuanzi-run-bob" : undefined}>
        <g transform="translate(2.5 2.5)">
          <TuanziMascot
            size={33}
            variant={TUANZI_PRESETS[looks[mood]]}
            trackPointer={false}
            animated={false}
            state={
              mood === "failed" ? "sad" : mood === "warning" ? "alerting" : mood === "success" ? "happy" : "idle"
            }
          />
        </g>
      </g>

      <g>
        <circle cx="32.2" cy="32.2" r="6" fill={theme.badge} stroke={theme.bg} strokeWidth="2" />
        {mood === "success" && (
          <path
            d="M29.7 32.2 L31.4 33.9 L34.9 30.4"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {mood === "failed" && (
          <path
            d="M30.2 30.2 L34.2 34.2 M34.2 30.2 L30.2 34.2"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}
        {mood === "warning" && (
          <g>
            <path d="M32.2 29.6 L32.2 32.7" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="32.2" cy="34.8" r="0.95" fill="#FFFFFF" />
          </g>
        )}
        {mood === "running" && <circle cx="32.2" cy="32.2" r="2.1" fill="#FFFFFF" className="tuanzi-run-pulse" />}
        {mood === "idle" && (
          <path d="M30.1 32.2 L34.3 32.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}
