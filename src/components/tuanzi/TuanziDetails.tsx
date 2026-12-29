import type { TuanziCharm, TuanziShape } from "../../../shared/tuanzi-bodies";
import type { CursorState } from "@/lib/mascot";
import type { TuanziMood } from "./TuanziMascot";

const positions: Record<TuanziShape, [number, number, number, number]> = {
  mochi: [5, -82, 0, -4],
  spark: [-8, -96, 0, 1],
  tomato: [-8, -65, 17, 3],
  peak: [7, -87, -11, 5],
  square: [-7, -88, -6, -4],
  bloom: [7, -92, -8, 3],
  toast: [5, -70, 10, -4],
  book: [-6, -80, -7, -4],
  puff: [-7, -75, 6, 4],
  cat: [-7, -46, 9, 6],
  clover: [5, -77, 9, -4],
  cloud: [6, -72, -8, 6],
  pebble: [-7, -86, -7, -4],
  tulip: [6, -55, -9, 6],
  bunny: [-4, -52, 0, 11],
  heart: [7, -56, 0, -5],
  drop: [-6, -98, 0, 15],
  bell: [6, -81, -3, 3],
};

export function placement(shape: TuanziShape, charm: TuanziCharm) {
  const [tilt, top, x, y] = positions[shape];
  const tall = charm === "sprout" || charm === "crown" || charm === "beret";
  const height = tall ? Math.max(0, -top - 65) : 0;
  const hat = charm === "beret" ? 0.93 : 1;
  const scale = (1 - height * 0.0044) * hat;
  const notch = ["bunny", "heart", "tulip", "cat"].includes(shape);
  const head = charm === "sprout" ? top + 4 : notch ? -61 : top + 12;
  return { transform: `translate(0 ${height * 0.33}) rotate(${tilt}) scale(${scale})`, head, x, y };
}

export function Ornament({
  charm,
  head,
  uid,
  shape,
}: {
  charm: TuanziCharm;
  head: number;
  uid: string;
  shape: TuanziShape;
}) {
  const center = Math.max(-87, head);
  const end = shape === "spark" ? 39 : shape === "drop" || shape === "peak" ? 47 : 59;
  const y = shape === "spark" || shape === "drop" ? -43 : shape === "bunny" ? -67 : -51;
  switch (charm) {
    case "plain":
    case "specs":
    case "shades":
      return null;
    case "sprout":
      return (
        <g transform={`translate(-8 ${head}) rotate(8)`}>
          <linearGradient id={uid + "leaf"} x2="0" y2="1">
            <stop stopColor="#e1fb59" />
            <stop offset=".45" stopColor="#98e541" />
            <stop offset="1" stopColor="#36aa3b" />
          </linearGradient>
          <path
            d="M1 10C-32 6 -51 -19 -45 -32C-39 -42 -9 -32 0 -9C1 -41 31 -57 40 -43C53 -21 29 3 1 10Z"
            fill={`url(#${uid}leaf)`}
          />
        </g>
      );
    case "beret":
      return (
        <g transform={`translate(-15 ${center + 4}) rotate(-14)`}>
          <linearGradient id={uid + "cap"} x2=".3" y2="1">
            <stop stopColor="#829aff" />
            <stop offset=".46" stopColor="#4b51be" />
            <stop offset="1" stopColor="#211b65" />
          </linearGradient>
          <path d="M-3 -26Q-7 -41 3 -42" fill="none" stroke="#36338e" strokeWidth="10" strokeLinecap="round" />
          <path d="M-52 9Q-61 6 -65 -2C-76 -45 59 -46 67 -6Q70 5 55 10L51 19Q-7 6 -50 18Z" fill={`url(#${uid}cap)`} />
          <path
            d="M-46 -9Q-37 -20 -14 -21"
            fill="none"
            stroke="#dcdcff"
            opacity=".75"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      );
    case "crown":
      return (
        <g transform={`translate(3 ${center + 5}) rotate(9)`}>
          <linearGradient id={uid + "gold"} x2=".3" y2="1">
            <stop stopColor="#fff891" />
            <stop offset=".52" stopColor="#ffce33" />
            <stop offset="1" stopColor="#ff881c" />
          </linearGradient>
          <path
            d="M-34 2L-45 -40L-18 -24L0 -53L19 -24L44 -41L34 2Q0 -5 -34 2Z"
            stroke="#dc7e14"
            strokeWidth="3"
            strokeLinejoin="round"
            fill={`url(#${uid}gold)`}
          />
          <circle cy="-18" r="8" fill="#f34d69" stroke="#fff8cb" strokeWidth="3" />
        </g>
      );
    case "buds":
      return (
        <g>
          <path d={`M-91 4 C-91 ${head - 56} 91 ${head - 56} 91 4`} stroke="#29264d" strokeWidth="11" fill="none" />
          <linearGradient id={uid + "ear"} x2=".45" y2="1">
            <stop stopColor="#79769e" />
            <stop offset=".45" stopColor="#383656" />
            <stop offset="1" stopColor="#151331" />
          </linearGradient>
          {[-1, 1].map((sign) => (
            <g key={sign} transform={`translate(${89 * sign} 5) rotate(${sign * 4})`}>
              <rect x="-19" y="-28" width="38" height="61" rx="16" fill={`url(#${uid}ear)`} />
              <path d="M0 -14V17" stroke="#7cf1fc" strokeLinecap="round" strokeWidth="6" />
            </g>
          ))}
        </g>
      );
    case "bow":
      return (
        <g transform={`translate(${end} ${y}) rotate(26)`}>
          <linearGradient id={uid + "ribbon"} x2=".4" y2="1">
            <stop stopColor="#ffc7cf" />
            <stop offset=".5" stopColor="#ff5b7d" />
            <stop offset="1" stopColor="#c51d56" />
          </linearGradient>
          <path
            d="M0 0C-61 -67 -68 62 0 0C64 68 66 -68 0 0Z"
            fill={`url(#${uid}ribbon)`}
            stroke="#d33560"
            strokeWidth="3"
          />
          <circle r="12" fill={`url(#${uid}ribbon)`} stroke="#d3406a" strokeWidth="3" />
        </g>
      );
    case "flower":
      return (
        <g transform={`translate(${end} ${y}) rotate(18)`}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <ellipse
              key={angle}
              cy="-19"
              rx="13.5"
              ry="17"
              transform={`rotate(${angle})`}
              fill="#fffdf2"
              stroke="#fff1dc"
              strokeWidth="1.6"
            />
          ))}
          <circle r="14" fill="#ffb819" />
          <circle cx="-4" cy="-5" r="4" fill="#ffe881" />
        </g>
      );
    case "stars":
      return (
        <g transform={`translate(${end} ${y}) rotate(12)`}>
          <path
            d="M0 -33L9 -11L32 -9L14 7L19 30L0 17L-21 30L-15 7L-32 -9L-9 -11Z"
            fill="#ffdf50"
            stroke="#fff9dc"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path d="M31 -53Q33 -35 46 -35Q33 -33 31 -18Q28 -33 15 -35Q29 -36 31 -53" fill="#fffef2" />
        </g>
      );
  }
}

interface ExpressionProps {
  shape: TuanziShape;
  charm: TuanziCharm;
  ink: string;
  state?: CursorState;
  mood: TuanziMood;
  blinking: boolean;
  animated: boolean;
  delay: string;
  uid: string;
}

export function Expression({ shape, charm, ink, mood, state, blinking, animated, delay, uid }: ExpressionProps) {
  const star = shape === "spark",
    flower = shape === "bloom" || shape === "cloud";
  const laughing = mood === "happy" || state === "excited";
  const sleeping = mood === "sleep",
    specs = charm === "specs",
    shades = charm === "shades";
  const distance = specs ? 29 : flower ? 19 : star ? 22 : 24;
  const scale = specs || flower ? 0.84 : star || shape === "mochi" ? 1.09 : 1;
  const surprised = state === "surprised" || state === "alerting" || state === "notifying";
  const focused = state === "writing" || state === "working";
  const thinking = state === "thinking";
  const tongue = shape === "tomato" || shape === "cat";
  const mini = shape === "puff";
  const white = ink === "#ffffff";
  const outline = {
    stroke: ink,
    strokeWidth: 5.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <g>
      {!shades && !specs && (
        <>
          <radialGradient id={uid + "blush"}>
            <stop stopColor={star ? "#ffc1c8" : "#fa4b52"} stopOpacity=".66" />
            <stop offset="1" stopColor={star ? "#ffc1c8" : "#fa4b52"} stopOpacity="0" />
          </radialGradient>
          {[-1, 1].map((sign) => (
            <ellipse key={sign} cx={sign * (flower ? 36 : 43)} cy="11" rx="18" ry="12" fill={`url(#${uid}blush)`} />
          ))}
        </>
      )}
      {specs && (
        <g stroke={ink} strokeWidth="5" fill="#e5ffef" fillOpacity=".34">
          <circle cx="-29" cy="-4" r="27" />
          <circle cx="29" cy="-4" r="27" />
          <path d="M-3 -7Q0 -12 3 -7M-56 -7L-72 -12M56 -7L71 -12" strokeLinecap="round" />
        </g>
      )}
      {shades ? (
        <g>
          <path
            d="M-72 -20C-54 -25 -22 -23 -7 -19Q0 -17 9 -20C29 -25 66 -22 72 -18L71 -8L66 -5C62 14 57 23 39 24C17 25 13 13 7 -3C4 -11 -3 -10 -7 -3C-12 17 -20 24 -38 23C-57 23 -61 10 -64 -5L-72 -10Z"
            fill="#151223"
          />
          <path
            d="M-38 -13L-51 3M-26 -13L-43 9M43 -12L29 6M53 -11L45 0"
            {...outline}
            stroke="#fffefb"
            strokeWidth="4"
          />
        </g>
      ) : (
        <g
          className={animated && !sleeping && !blinking ? "tuanzi-eyes tuanzi-blink" : "tuanzi-eyes"}
          style={{ animationDelay: delay }}
        >
          {[-1, 1].map((sign) => (
            <g key={sign} transform={`translate(${sign * distance} ${specs ? -4 : -7}) scale(${scale})`}>
              {sleeping || blinking || (laughing && sign > 0) ? (
                <path
                  {...outline}
                  d={sleeping ? "M-10 0Q0 9 10 0" : laughing ? "M-7 -9L9 0L-7 9" : "M-9 0Q0 -6 9 0"}
                />
              ) : state === "working" ? (
                <path {...outline} strokeWidth="7" d={sign > 0 ? "M9 -7L-6 1L9 6" : "M-9 -7L6 1L-9 6"} />
              ) : (
                <g transform={thinking ? "translate(5 -5)" : focused ? "translate(0 6) scale(1 .65)" : undefined}>
                  <ellipse rx="9.5" ry="18" fill={ink} />
                  <ellipse cx="-2.3" cy="-8.2" rx="2.8" ry="3.9" fill={white ? "#25202e" : "#ffffff"} opacity=".9" />
                  <circle cx="2.2" cy="-10" r=".95" fill={white ? "#25202e" : "#ffffff"} />
                </g>
              )}
            </g>
          ))}
        </g>
      )}
      {focused || thinking ? (
        <g transform={`translate(0 ${specs || shades ? 32 : 22})`}>
          <path {...outline} strokeWidth="6" d={thinking ? "M-9 0Q-1 -6 9 0" : state === "writing" ? "M-10 0H10" : "M-11 -3Q0 8 11 -3"} />
        </g>
      ) : surprised || state === "curious" || (mini && !specs && !shades && !laughing) ? (
        <ellipse cy={specs || shades ? 32 : 18} rx="6" ry="7.4" fill={ink} />
      ) : tongue && !specs && !shades && !sleeping ? (
        <>
          <path d="M-21 17Q-1 24 21 16C22 46 -15 47 -21 17Z" fill={ink} />
          <path d="M-2 29Q5 21 20 26C27 46 4 51 -2 29Z" fill="#ff9098" />
        </>
      ) : (
        <path
          {...outline}
          d={
            shades
              ? "M-10 31Q4 46 23 27"
              : specs
                ? "M-8 28Q0 37 10 27"
                : sleeping
                  ? "M-6 18H6"
                  : state === "sad"
                    ? "M-13 24Q0 10 13 24"
                    : flower
                      ? "M-15 14Q-9 24 0 16Q8 24 15 14"
                      : star
                        ? "M-12 16Q0 32 12 16"
                        : "M-18 21Q-3 45 19 18"
          }
        />
      )}
    </g>
  );
}
