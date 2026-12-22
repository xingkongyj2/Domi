import { silhouettes } from "./artwork";

type Look = "smile" | "wink" | "rest" | "joy" | "curious" | "cat" | "specs";

function face(look: Look) {
  const eye = (x: number, closed: boolean) => closed
    ? `<path d="M${x - 9} -2q8 -15 18 0" stroke="#1c1c1c" stroke-width="6.5" stroke-linecap="round" fill="none"/>`
    : `<ellipse cx="${x}" cy="-6" rx="7.6" ry="13"/><ellipse cx="${x - 1.6}" cy="-11" rx="2.4" ry="3.6" fill="white"/>`;
  const mouths = {
    smile: '<path d="M-13 12Q-1 29 14 11"/>',
    wink: '<path d="M-11 13Q1 25 14 10"/>',
    rest: '<path d="M-9 12Q0 17 9 12"/>',
    joy: '<path d="M-12 10Q1 13 12 10Q1 33 -12 10Z" fill="#1c1c1c"/>',
    cat: '<path d="M-15 9Q-10 21 0 11Q10 21 15 9"/>',
    specs: '<circle cx="-25" cy="-6" r="20"/><circle cx="25" cy="-6" r="20"/><path d="M-5 -5h10M-9 22q10 10 19 -1"/>',
    curious: '<ellipse cy="14" rx="3.6" ry="5" fill="#1c1c1c"/>',
  };
  return `<g fill="#1c1c1c">
    ${eye(-25, look === "rest" || look === "wink")}${eye(25, look === "rest")}
    <g fill="none" stroke="#1c1c1c" stroke-linecap="round" stroke-linejoin="round" stroke-width="5.8">${mouths[look]}</g>
  </g>`;
}

function portrait<S extends keyof typeof silhouettes>(shape: S, look: Look, angle: number, scale: number, offset: number, faceY: number) {
  const label = `profileAvatar.${shape}` as const;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-120 -120 240 240">
    <rect x="-120" y="-120" width="240" height="240" fill="#e4e4e4"/>
    <g transform="translate(0 ${offset}) rotate(${angle})">
      <path d="${silhouettes[shape]}" transform="scale(${scale})" fill="#fff" stroke="#1c1c1c" stroke-width="${6.4 / scale}" stroke-linejoin="round"/>
      <g transform="translate(0 ${faceY}) scale(1.22)">${face(look)}</g>
    </g>
    <circle r="120" fill="none" stroke="#000" stroke-opacity=".085" stroke-width="5"/>
  </svg>`;
  return { label, src: `data:image/svg+xml,${encodeURIComponent(svg)}` };
}

export const profileAvatars = [
  portrait("mochi", "smile", -6, 1.39, 41, -22),
  portrait("spark", "joy", 6, 1.52, 47, -23),
  portrait("bloom", "wink", -8, 1.34, 40, -17),
  portrait("square", "specs", 9, 1.21, 45, -21),
  portrait("cat", "cat", -7, 1.26, 31, -5),
  portrait("heart", "smile", 7, 1.37, 53, -30),
  portrait("cloud", "rest", -10, 1.37, 27, -5),
  portrait("toast", "joy", -6, 1.24, 34, -10),
  portrait("clover", "wink", 8, 1.28, 32, -9),
  portrait("bunny", "smile", 7, 1.1, 37, -6),
  portrait("peak", "curious", -8, 1.37, 37, -12),
  portrait("drop", "smile", 8, 1.38, 36, -8),
];
