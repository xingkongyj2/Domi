import { memo } from "react";
import star from "./art/star.webp";
import mochi from "./art/mochi.webp";
import square from "./art/square.webp";
import bloom from "./art/bloom.webp";

export type FirstMeetTheme = "sunlight" | "group";

const friends = {
  mochi: { src: mochi, gap: 24, smile: "M-16 15Q-1 36 18 14" },
  star: { src: star, gap: 22, smile: "M-12 14Q0 31 14 14" },
  bloom: { src: bloom, gap: 21, smile: "M-16 14Q-11 24 0 16Q10 24 16 13" },
  square: { src: square, gap: 27, smile: "M-8 27Q0 36 11 25" },
};

export type PlushShape = keyof typeof friends;

export function PlushFriend({ name, className }: { name: PlushShape; className?: string }) {
  const { src, gap, smile } = friends[name];
  const glasses = name === "square";
  return (
    <div className={className ?? `first-meet-friend first-meet-${name}`}>
      <img src={src} alt="" draggable={false} />
      <svg viewBox="-132 -132 264 264" fill="currentColor">
        <g className="first-meet-expression">
          <ellipse className="first-meet-blush" cx="-42" cy="11" rx="15" ry="8" />
          <ellipse className="first-meet-blush" cx="42" cy="11" rx="15" ry="8" />
          <g className="first-meet-eyes">
            {[-gap, gap].map((x) => (
              <g key={x} transform={`translate(${x} -7)`}>
                <ellipse rx={glasses ? 8.4 : 10.25} ry={glasses ? 14.2 : 18.7} />
                <ellipse className="first-meet-glint" cx="-2.6" cy="-8" rx="2.9" ry="3.65" />
                <circle className="first-meet-glint" cx="2" cy="-10" r=".85" />
              </g>
            ))}
          </g>
          <g stroke="currentColor" strokeLinecap="round" strokeWidth="5" fill="none">
            {glasses && <>
              <circle cx="-29" cy="-6" r="26" />
              <circle cx="29" cy="-6" r="26" />
              <path d="M-4 -9Q0 -13 4 -9 M-55 -7L-73 -12 M55 -7L73 -12" />
            </>}
            <path d={smile} strokeWidth={glasses ? 5 : 5.6} />
          </g>
        </g>
      </svg>
    </div>
  );
}

export const FirstMeetScene = memo(function FirstMeetScene({ theme }: { theme: FirstMeetTheme }) {
  return (
    <div aria-hidden="true" data-profile-onboarding-backdrop="" className="first-meet-scene pointer-events-none fixed inset-0 overflow-hidden">
      {theme === "group" && <>
        <PlushFriend name="bloom" />
        <PlushFriend name="square" />
      </>}
      <PlushFriend name="mochi" />
      <PlushFriend name="star" />
      <div className="first-meet-fog absolute inset-0" />
    </div>
  );
});
