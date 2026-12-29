import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { CursorAvatarHandle, CursorState } from "@/lib/mascot";
import { usePrefersReducedMotion } from "../mascot-clock";
import { mascotStyle, tuanziStyleForColor } from "./mascots";
import type { TuanziColor, TuanziShape } from "../../../shared/tuanzi-bodies";
import { furTones } from "./artwork";
import { Expression, Ornament, placement } from "./TuanziDetails";
import { useGlobalPointer } from "./useGlobalPointer";
import type { MausColor } from "../../../shared/wire";
import type { MascotFaceColor } from "../../../shared/bot-avatar";
import mochi from "../onboarding/art/mochi.webp";
import spark from "../onboarding/art/star.webp";
import square from "../onboarding/art/square.webp";
import bloom from "../onboarding/art/bloom.webp";

export type TuanziMood = "idle" | "thinking" | "happy" | "working" | "sleep";

export interface TuanziMascotProps {
  variant?: string | null;
  legacyBody?: string;
  /** Fallback Domi colour when no explicit preset variant is chosen. */
  color?: MausColor;
  /** Optional custom hex body colour override. */
  bodyColor?: string | null;
  /** Optional face ink override (`white` | `black`). */
  faceColor?: MascotFaceColor | null;
  /** Runtime bot state from Domi (`idle`, `working`, `thinking`, `happy`, etc.). */
  state?: CursorState;
  /** Direct mood override (`idle` | `thinking` | `happy` | `working` | `sleep`). */
  mood?: TuanziMood;
  size?: number;
  trackPointer?: boolean;
  animated?: boolean;
  shadow?: boolean;
  label?: string | null;
  className?: string;
}

function moodFromState(state: CursorState | undefined): TuanziMood {
  if (!state) return "idle";
  switch (state) {
    case "sleeping":
    case "drowsy":
    case "powering-down":
      return "sleep";
    case "thinking":
    case "searching":
    case "loading":
    case "orbit":
    case "radar":
    case "progress":
      return "thinking";
    case "working":
    case "writing":
    case "uploading":
    case "sending":
    case "receiving":
    case "spawning":
    case "humming":
    case "bouncing":
    case "dragging":
      return "working";
    case "happy":
    case "celebrate":
    case "excited":
    case "laughing":
    case "proud":
    case "playful":
      return "happy";
    default:
      return "idle";
  }
}

function darkFill(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return red * 0.3 + green * 0.59 + blue * 0.11 < 104;
}

const skins = import.meta.glob<string>("./skins/*-{fur,scene}.webp", { eager: true, import: "default" });
const originalFur: Partial<Record<TuanziShape, [TuanziColor, string]>> = {
  mochi: ["yellow", mochi],
  spark: ["blue", spark],
  square: ["green", square],
  bloom: ["pink", bloom],
};

function PlushBody({ id, color, shape, fill, size }: {
  id: string;
  color: TuanziColor;
  shape: TuanziShape;
  size: number;
  fill?: string;
}) {
  const original = originalFur[shape];
  if (!fill && size >= 64 && original?.[0] === color) {
    return <image href={original[1]} x="-132" y="-132" width="264" height="264" />;
  }
  const texture = size > 112 ? "scene" : "fur";
  function channel(offset: number) {
    const read = (hex: string) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    if (fill) {
      const value = read(fill.slice(1));
      return [value * .35, value * .72, value, value + (1 - value) * .5, 1].join(" ");
    }
    return furTones[color].map(read).join(" ");
  }
  return (
    <>
      <filter id={id} colorInterpolationFilters="sRGB">
        <feComponentTransfer>
          <feFuncR type="table" tableValues={channel(0)} />
          <feFuncG type="table" tableValues={channel(2)} />
          <feFuncB type="table" tableValues={channel(4)} />
        </feComponentTransfer>
      </filter>
      <image href={skins[`./skins/${shape}-${texture}.webp`]} x="-128" y="-128" width="256" height="256" filter={`url(#${id})`} />
    </>
  );
}

export const TuanziMascot = forwardRef<CursorAvatarHandle, TuanziMascotProps>(function TuanziMascot(
  {
    variant,
    legacyBody,
    color = "chrome",
    bodyColor,
    faceColor,
    state,
    mood: explicitMood,
    size = 44,
    trackPointer = true,
    animated = true,
    shadow = false,
    label,
    className,
  },
  ref,
) {
  const reactId = React.useId();
  const uid = useMemo(() => `tz-${reactId.replace(/[^a-zA-Z0-9]/g, "")}`, [reactId]);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const [manualBlink, setManualBlink] = useState(false);
  const [spinning, setSpinning] = useState(false);

  useImperativeHandle(ref, () => ({
    blink: () => {
      if (reduced) return;
      setManualBlink(true);
      window.setTimeout(() => setManualBlink(false), 220);
    },
    spin: (durationMs = 700) => {
      if (reduced) return;
      setSpinning(true);
      window.setTimeout(() => setSpinning(false), durationMs);
    },
    setExpression: () => {},
  }));

  const style = variant ? mascotStyle(variant) : tuanziStyleForColor(color, bodyColor, legacyBody);
  const { shape, charm } = style;
  const { transform, head, x, y } = placement(shape, charm);
  const custom = !variant && Boolean(bodyColor);
  const ink =
    faceColor === "white" || (!faceColor && custom && darkFill(style.body))
      ? "#ffffff"
      : faceColor === "black"
        ? "#111113"
        : "#251622";
  const effectiveMood: TuanziMood = explicitMood ?? moodFromState(state);
  const canAnimate = animated && !reduced;
  const pointer = useGlobalPointer(trackPointer && canAnimate);

  const look = useMemo(() => {
    if (effectiveMood === "thinking") return { x: 3, y: -4 };
    if (!trackPointer || !canAnimate || !pointer.active || !svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.52;
    const dx = pointer.x - cx;
    const dy = pointer.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return { x: 0, y: 0 };
    const reach = Math.min(1, dist / 160);
    return { x: (dx / dist) * 4 * reach, y: (dy / dist) * 4 * reach };
  }, [effectiveMood, trackPointer, canAnimate, pointer.active, pointer.x, pointer.y]);

  const blinkDelay = useMemo(() => {
    let h = 0;
    for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) % 300;
    return `${(h / 100).toFixed(2)}s`;
  }, [uid]);

  const behind = charm === "sprout" && !["bunny", "heart", "tulip", "cat"].includes(shape);
  const glasses = charm === "specs" || charm === "shades";
  const faceScale = glasses && ["spark", "drop", "heart"].includes(shape) ? 0.83 : 1;
  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="-114 -116 228 228"
      data-tuanzi-variant={variant ?? `color:${color}`}
      data-tuanzi-shape={shape}
      data-tuanzi-color={style.color}
      data-tuanzi-charm={charm}
      data-tuanzi-material="fur"
      className={[
        "shrink-0 overflow-visible select-none",
        canAnimate && effectiveMood === "working" && "tuanzi-bob",
        spinning && "tuanzi-spin",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      {label && <title>{label}</title>}
      {shadow && <ellipse cy="99" rx="62" ry="8" fill="currentColor" opacity=".1" />}
      <g transform={transform}>
        {behind && <Ornament {...{ charm, head, uid, shape }} />}
        <PlushBody id={uid + "fur"} color={style.color} shape={shape} size={size} fill={custom ? style.body : undefined} />
        <g
          className="tuanzi-expression"
          transform={`translate(${(glasses ? x * 0.65 : x) + look.x * 1.6} ${y + look.y * 1.35}) scale(${faceScale})`}
        >
          <Expression
            shape={shape}
            charm={charm}
            ink={ink}
            state={state}
            mood={effectiveMood}
            animated={canAnimate}
            blinking={manualBlink}
            delay={blinkDelay}
            uid={uid}
          />
        </g>
        {!behind && <Ornament {...{ charm, head, uid, shape }} />}
      </g>
    </svg>
  );
});
