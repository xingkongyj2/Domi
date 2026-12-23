import { useEffect, useRef } from "react";
import { lookForColor, tuanziLook, tuanziVariantFromBodyId } from "../../shared/tuanzi-bodies";
import type { Bot } from "@/state/store";
import { PlushFriend, type PlushShape } from "./onboarding/FirstMeetScene";
import "./conversation-scene.css";

export function plushForBot(bot: Bot): PlushShape {
  if (bot.defaultBot || bot.chiefOfStaff) return "mochi";
  const variant = tuanziVariantFromBodyId(bot.mascotBody);
  const { color } = variant ? tuanziLook(variant) : lookForColor(bot.color);
  switch (color) {
    case "blue": case "cyan": return "star";
    case "green": case "teal": return "square";
    case "yellow": case "orange": return "mochi";
    default: return "bloom";
  }
}

export function GreetingRays() {
  return (
    <svg aria-hidden="true" className="greeting-rays" viewBox="0 0 40 40" fill="none">
      <path d="M5 20Q5 12 9 6M15 23Q19 16 26 13M21 32Q26 29 34 30" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" />
    </svg>
  );
}

function PaperPlane() {
  return (
    <svg className="plush-plane" viewBox="0 0 180 142" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <path d="M0 115C50 140 102 92 68 84S32 143 114 53" strokeDasharray="4 7" strokeWidth="2" />
      <g strokeWidth="2.5">
        <path fill="var(--scene-soft)" d="M85 37L164 13 132 73 117 49 85 37Z" />
        <path fill="var(--scene-tint)" d="M164 13L117 49 112 66 125 60" />
      </g>
    </svg>
  );
}

function animateScene(room: HTMLElement) {
  const stage = room.parentElement;
  if (!stage) return;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const moving = () => !reduced?.matches && !document.hidden && document.documentElement.dataset.reducedMotion !== "true";
  const friends = Array.from(room.querySelectorAll<HTMLElement>(".plush-friend"));
  const star = room.querySelector(".plush-starlet");
  const mochi = room.querySelector(".plush-mochi");

  function move(el: Element | null, frames: Keyframe[], duration: number, delay = 0, easing = "ease-in-out") {
    if (!moving() || !el?.animate || el.getAnimations().length) return;
    return el.animate(frames, { duration, delay, easing, fill: "backwards" });
  }
  function wink(friend: Element, delay = 0) {
    move(friend.querySelector(".first-meet-eyes"), [
      { transform: "scaleY(1)" }, { transform: "scaleY(.065)" }, { transform: "scaleY(1)" },
    ], 168, delay);
  }
  function bounce(el: Element, transform: string, duration: number) {
    move(el, [{ transform: "none" }, { transform }, { transform: "none" }], duration);
  }
  function hop() {
    if (!star || !mochi) return;
    const leap = move(star, [
      { transform: "translateY(0) rotate(0deg)", easing: "cubic-bezier(.15,.6,.47,1)" },
      { transform: "translateY(-33%) rotate(16deg)", offset: .48, easing: "cubic-bezier(.53,0,.85,.36)" },
      { transform: "translateY(0) rotate(0deg)" },
    ], 300, 0, "linear");
    if (leap) leap.onfinish = () => {
      if (!room.isConnected) return;
      bounce(mochi, "translateY(1.35%) scale(1.021,.971)", 240);
      bounce(star, "translateY(9%) scale(1.04,.94)", 240);
      wink(mochi);
    };
  }
  const ease = "cubic-bezier(.22,1,.36,1)";
  if (star) hop();
  else friends.forEach((friend, index) => {
    const sign = friend.matches(".guest-bloom,.guest-square") ? 1 : -1;
    move(friend, [
      { transform: `translate(${sign * 16}%,12%) rotate(${sign * 9}deg)`, opacity: .3 },
      { transform: "none", opacity: 1 },
    ], 300, 60 * index, ease);
    wink(friend, 120 + 60 * index);
  });
  move(room.querySelector(".plush-light"), [{ opacity: 0, transform: "translateX(-4%)" }, {}], 300, 0, ease);
  move(room.querySelector(".plush-plane"), [{ opacity: 0, transform: "translate(-20%,14%) rotate(-4deg)" }, {}], 300, 0, ease);

  let near: HTMLElement | undefined;
  let frame = 0;
  let point: PointerEvent | null = null;
  function look() {
    frame = 0;
    if (!moving()) return;
    const rect = room.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const input = room.hasAttribute("data-writing") ? stage?.querySelector("textarea:focus")?.getBoundingClientRect() : null;
    const px = input ? input.left + input.width * .45 : point?.clientX;
    const py = input ? input.top : point?.clientY;
    const dx = px == null ? 0 : (px - rect.left) / rect.width - .5;
    const dy = py == null ? 0 : (py - rect.top) / rect.height - .5;
    const boxes = friends.map(friend => friend.getBoundingClientRect());
    room.style.setProperty("--light", dx * 45 + "px");
    room.style.setProperty("--dust", -dx * 22 + "px");
    room.style.setProperty("--air", -dy * 18 + "px");
    let next: HTMLElement | undefined;
    friends.forEach((friend, index) => {
      const box = boxes[index];
      const x = px == null ? 0 : px - box.left - box.width / 2;
      const y = py == null ? 0 : py - box.top - box.height / 2;
      const distance = Math.hypot(x, y);
      const length = Math.max(90, distance);
      friend.style.setProperty("--gaze-x", x / length * 6 + "px");
      friend.style.setProperty("--gaze-y", y / length * 5 + "px");
      if (point && !input && distance < box.width * .41) next = friend;
    });
    if (next && next !== near) {
      if (star) hop();
      else {
        wink(next);
        bounce(next, "translateY(-2.5%) rotate(3deg)", 300);
      }
    }
    near = next;
  }
  function track(event: PointerEvent | null) {
    point = event;
    if (!frame && moving()) frame = requestAnimationFrame(look);
  }
  const controller = new window.AbortController();
  const options = { signal: controller.signal, passive: true };
  stage.addEventListener("pointermove", e => {
    if (e.pointerType !== "touch" && !room.hasAttribute("data-writing")) track(e);
  }, options);
  stage.addEventListener("pointerleave", () => track(null), options);
  const write = (event: Event) => {
    if (!(event.target instanceof HTMLTextAreaElement) || !event.target.closest('[data-look="composer"]')) return;
    room.toggleAttribute("data-writing", event.type !== "focusout");
    track(null);
  };
  stage.addEventListener("pointerdown", e => {
    if (e.target instanceof HTMLTextAreaElement) write(e);
    else if (e.pointerType === "touch") track(e);
  }, options);
  stage.addEventListener("input", write, options);
  stage.addEventListener("focusout", write, options);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    room.getAnimations?.({ subtree: true }).forEach(animation => animation.cancel());
  };
}

type SceneProps =
  | { scene: "horizon" | "contours"; shape: PlushShape }
  | { scene: "group"; members: Bot[] };

export function ConversationScene(props: SceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const group = props.scene === "group";
  const sparks = group ? [[21, 18], [77, 16], [16, 66], [78, 77]] : [[7, 28], [25, 29], [84, 15], [91, 73], [43, 83]];
  const guests = new Set(group ? props.members.slice(0, 4).map(plushForBot) : []);
  if (group) {
    for (const shape of ["bloom", "star", "square", "mochi"] as const) {
      if (guests.size >= props.members.length) break;
      guests.add(shape);
    }
  }
  const cast = [...guests].join();
  useEffect(() => {
    if (ref.current) return animateScene(ref.current);
  }, [cast, props.scene]);
  return (
    <div ref={ref} aria-hidden="true" className="plush-scene"
      data-group-empty-wallpaper={group ? "" : undefined}
      data-home-wallpaper={group ? undefined : props.scene}
      data-home-backdrop={group ? undefined : props.scene}>
      <div className="plush-light" />
      <div className="plush-doodles">
        {sparks.map(([x, y]) => (
          <svg key={x} className="plush-spark" style={{ left: x + "%", top: y + "%" }} viewBox="0 0 32 32" fill="currentColor">
            <path d="M16 0Q18 14 32 16Q18 18 16 32Q14 18 0 16Q14 14 16 0" />
          </svg>
        ))}
        {props.scene === "contours" && <PaperPlane />}
      </div>
      {props.scene === "horizon" && <div className="plush-duo">
        <PlushFriend name="mochi" className="plush-friend plush-mochi" />
        <PlushFriend name="star" className="plush-friend plush-starlet" />
      </div>}
      {props.scene === "contours" && <PlushFriend name={props.shape} className="plush-friend plush-solo" />}
      {[...guests].map(shape => <PlushFriend key={shape} name={shape} className={`plush-friend guest-${shape}`} />)}
      <div className="plush-curtain" />
    </div>
  );
}
