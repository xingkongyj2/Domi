import { memo, useEffect, useId, useRef } from "react";
import "./conversation-landscape.css";

type Scene = "horizon" | "contours" | "group";

function Lake() {
  const id = useId();
  return (
    <>
      <div className="lake-sun landscape-far" />
      <svg className="landscape-frame" viewBox="0 0 1000 640" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--landscape-water)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--landscape-water)" stopOpacity=".66" />
          </linearGradient>
        </defs>
        <g className="landscape-far" fill="var(--landscape-ridge)">
          <path opacity=".15" d="M-20 361 Q36 384 75 418 T144 443 Q173 438 200 454 T286 480 Q359 461 415 493 L530 523 H-20Z" />
          <path opacity=".17" d="M1020 327 Q943 390 884 408 T788 451 Q767 472 705 478 T590 502 L506 523 H1020Z" />
          <path opacity=".22" d="M-20 409 Q22 405 76 447 T166 476 Q220 488 275 498 T388 523 H-20Z M1020 404 Q961 412 922 444 T862 464 T766 491 L655 523 H1020Z" />
        </g>
        <path fill={`url(#${id})`} d="M0 521 Q290 511 504 519 T1000 521 V640 H0Z" />
        <g className="landscape-near" fill="var(--landscape-ridge)">
          <path opacity=".47" d="M-20 458 Q32 460 67 482 T130 504 Q168 512 189 524 L-20 531Z M1020 448 Q954 474 928 476 Q885 478 859 496 Q838 509 773 522 L1020 529Z" />
          <path opacity=".63" d="M1020 486 Q972 496 948 516 L881 533 L1020 541Z M-20 489 Q31 506 67 536 H-20Z" />
        </g>
        <g stroke="var(--landscape-glint)" strokeLinecap="round" strokeWidth="2">
          {Array.from({ length: 21 }, (_, i) => {
            const y = 529 + i * 5;
            const x = 137 + Math.sin(2.12 * i) * (14 + i * 2);
            return <path key={i} d={`M${x} ${y}h${12 + (i * 17) % 46}`} opacity={1 - i / 27} />;
          })}
          <path opacity=".65" d="M36 572h42m6 0h9m202-23h73m235 24h38m10 0h22m-175 36h115m206-64h38m11 0h46m-6 63h68M370 580h24" />
        </g>
      </svg>
      <svg viewBox="0 0 102 52" className="lake-birds landscape-far" fill="none" stroke="var(--landscape-ridge)" strokeWidth="2" strokeLinecap="round">
        <path d="M3 22Q14 21 19 28Q22 18 34 14M49 6Q55 6 60 10Q62 5 69 3M68 44Q78 40 84 45Q86 37 97 34" />
      </svg>
      <svg className="lake-sail landscape-near" viewBox="0 0 80 98">
        <path fill="var(--landscape-ridge)" d="M8 74Q44 77 74 71L62 82H21Z M44 6H46V77H44Z" />
        <path fill="var(--landscape-glint)" d="M42 9L42 68Q27 64 9 70Z" />
        <path fill="var(--landscape-sun)" d="M48 25L68 67L48 69Z" />
        <path fill="none" stroke="var(--landscape-glint)" strokeLinecap="round" strokeWidth="2" d="M1 84H78M17 89H48M53 89H65M30 94H54" />
      </svg>
    </>
  );
}

function PaperHills() {
  return (
    <>
      <svg className="landscape-frame" viewBox="0 0 1000 640" preserveAspectRatio="none">
        <g fill="var(--hill-back)" className="landscape-far">
          <path opacity=".34" d="M-20 355 C169 379 278 657 609 557 S878 350 1020 372 V660 H-20Z" />
          <path opacity=".58" d="M-20 418 C121 437 165 547 386 572 S852 550 1020 440 V660 H-20Z" />
        </g>
        <g className="landscape-near">
          <path fill="var(--hill-front)" opacity=".8" d="M-20 503 C125 442 311 666 527 618 S865 454 1020 535 V660 H-20Z" />
          <path fill="var(--hill-back)" d="M-20 541 Q45 516 139 571 T451 654 H-20Z M1020 556 Q955 531 864 591 Q759 650 619 654 H1020Z" />
          <g fill="none" stroke="var(--landscape-glint)" opacity=".68">
            {[0, 12, 24, 36, 48].map((n) => <path key={n} transform={`translate(0 ${n})`} d="M-20 552 Q37 521 133 579 T451 662 M1020 568 Q955 543 864 603 Q759 662 619 666" />)}
          </g>
        </g>
      </svg>
      <svg viewBox="0 0 235 146" className="paper-flight landscape-near" fill="none">
        <path stroke="var(--hill-ink)" strokeWidth="1.6" strokeDasharray="4 7" strokeLinecap="round" d="M0 115C92 161 110 66 68 89S99 161 165 49" />
        <g className="paper-plane">
          <path fill="var(--hill-ink)" d="M119 33L222 8L151 78L152 50Z" />
          <path fill="var(--landscape-glint)" d="M119 33L222 8L152 50Z" />
          <path fill="var(--home-primary)" d="M151 78L165 54L222 8Z" />
          <path fill="var(--hill-front)" d="M165 54L222 8L191 80Z" />
        </g>
      </svg>
    </>
  );
}

function Balloon({ position }: { position: string }) {
  return (
    <svg className={`sky-balloon ${position}`} viewBox="0 0 100 130">
      <path stroke="var(--landscape-ridge)" fill="none" strokeWidth="1.6" d="M38 94L44 115H56L62 94M50 95V115" />
      <path fill="var(--landscape-ridge)" d="M40 112H60L58 124H42Z" />
      <path fill="currentColor" d="M37 99C22 83 5 66 5 44C5 -10 95 -10 95 44C95 66 78 83 63 99Z" />
      <path fill="var(--landscape-glint)" opacity=".9" d="M40 99Q-5 8 50 3Q105 8 60 99Z" />
      <path fill="currentColor" d="M47 99Q30 11 50 3Q70 11 53 99Z" />
      <path fill="var(--landscape-ridge)" opacity=".13" d="M64 6Q105 37 40 99H63C78 83 95 66 95 44Q93 14 64 6" />
    </svg>
  );
}

function CloudSea() {
  return (
    <>
      <Balloon position="sky-coral landscape-near" />
      <Balloon position="sky-blue landscape-far" />
      <Balloon position="sky-gold landscape-near" />
      <svg className="landscape-frame" viewBox="0 0 1000 640" preserveAspectRatio="none">
        <path className="landscape-far" fill="var(--landscape-glint)" opacity=".8" d="M-20 402Q53 359 96 456Q172 436 191 509Q242 484 289 557Q363 530 442 608H613Q670 520 748 542Q779 472 836 493Q849 391 924 424Q969 340 1020 371V660H-20Z" />
        <path className="landscape-near" fill="var(--landscape-cloud)" d="M-20 488Q51 445 99 518Q167 494 222 563Q269 552 328 620Q403 580 484 654H-20Z M1020 463Q952 444 914 531Q857 500 811 569Q758 547 699 617Q627 594 582 660H1020Z" />
        <path fill="var(--landscape-glint)" opacity=".83" d="M0 535Q85 517 126 589Q190 572 241 640H0Z M1000 542Q930 522 895 585Q837 566 785 640H1000Z" />
      </svg>
    </>
  );
}

export const ConversationLandscape = memo(function ConversationLandscape({ scene }: { scene: Scene }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const art = ref.current;
    const stage = art?.parentElement;
    if (!art || !stage) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const reset = () => {
      art.style.removeProperty("--pan-x");
      art.style.removeProperty("--pan-y");
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || reduced?.matches || document.documentElement.dataset.reducedMotion === "true") return;
      const bounds = stage.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      art.style.setProperty("--pan-x", `${(event.clientX - bounds.left) / bounds.width * 2 - 1}`);
      art.style.setProperty("--pan-y", `${(event.clientY - bounds.top) / bounds.height * 2 - 1}`);
    };
    stage.addEventListener("pointermove", move, { passive: true });
    stage.addEventListener("pointerleave", reset);
    return () => {
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", reset);
    };
  }, []);
  const group = scene === "group";
  return (
    <div ref={ref} aria-hidden="true" className="conversation-landscape" data-landscape={scene}
      data-group-empty-wallpaper={group ? "" : undefined}
      data-home-wallpaper={group ? undefined : scene}>
      <div data-home-backdrop={group ? undefined : scene} className="landscape-art">
        {group ? <CloudSea /> : scene === "horizon" ? <Lake /> : <PaperHills />}
      </div>
    </div>
  );
});
