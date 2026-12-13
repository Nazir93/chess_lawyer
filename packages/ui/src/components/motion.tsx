import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { cn } from "../lib/cn.js";

export type NavDirection = "forward" | "back" | "tab" | "fade";

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Runs a state update inside a View Transition when the browser supports it,
 * so screens change in one continuous gesture instead of a hard cut.
 */
export function navigateWithTransition(
  update: () => void,
  direction: NavDirection = "fade",
  { resetScroll = false }: { resetScroll?: boolean } = {},
): void {
  const commit = () => {
    flushSync(update);
    if (resetScroll) window.scrollTo(0, 0);
  };
  const doc = typeof document === "undefined" ? null : document;
  // Tab switches: no View Transition — only the dock thumb should move.
  // Full-page VT + stagger on every tab felt like a jolt on phones.
  if (
    !doc ||
    direction === "tab" ||
    typeof doc.startViewTransition !== "function" ||
    prefersReducedMotion()
  ) {
    commit();
    return;
  }
  const root = doc.documentElement;
  root.dataset.lccNav = direction;
  const transition = doc.startViewTransition(commit);
  void transition.finished.finally(() => {
    if (root.dataset.lccNav === direction) delete root.dataset.lccNav;
  });
}

/** Blur-in reveal, split per character (React Bits «Blur Text» / «Split Text»). */
export function RevealText({
  text,
  as: Tag = "span",
  className,
  delayMs = 0,
}: {
  text: string;
  as?: "span" | "h1" | "h2" | "p";
  className?: string;
  delayMs?: number;
}) {
  const perChar = text.length <= 48;
  let index = 0;
  const words = text.split(/(\s+)/);
  return (
    <Tag
      className={cn("lcc-reveal-text", className)}
      aria-label={text}
      style={{ "--lcc-reveal-delay": `${delayMs}ms` } as CSSProperties}
    >
      {words.map((word, wordIndex) => {
        if (/^\s+$/.test(word)) return " ";
        if (!perChar) {
          const i = index++;
          return (
            <span
              key={wordIndex}
              aria-hidden
              className="lcc-reveal-text__unit"
              style={{ "--i": i } as CSSProperties}
            >
              {word}
            </span>
          );
        }
        return (
          <span key={wordIndex} aria-hidden className="lcc-reveal-text__word">
            {Array.from(word).map((char, charIndex) => {
              const i = index++;
              return (
                <span
                  key={charIndex}
                  className="lcc-reveal-text__unit lcc-reveal-text__unit--char"
                  style={{ "--i": i } as CSSProperties}
                >
                  {char}
                </span>
              );
            })}
          </span>
        );
      })}
    </Tag>
  );
}

const countMemory = new Map<string, number>();

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Counts to `value` with tabular digits (React Bits «Count Up»). With `memoryKey`
 * the next mount continues from the last shown value instead of zero.
 */
export function CountUp({
  value,
  memoryKey,
  durationMs = 1100,
  className,
}: {
  value: number;
  memoryKey?: string;
  durationMs?: number;
  className?: string;
}) {
  const start = memoryKey ? (countMemory.get(memoryKey) ?? 0) : 0;
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : start));
  const fromRef = useRef(shown);

  useEffect(() => {
    if (memoryKey) countMemory.set(memoryKey, value);
    const from = fromRef.current;
    if (from === value || prefersReducedMotion()) {
      fromRef.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const began = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - began) / durationMs);
      const next = Math.round(from + (value - from) * easeOutExpo(progress));
      fromRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, memoryKey, durationMs]);

  return (
    <span className={cn("lcc-count-up", className)}>
      <span aria-hidden>{shown}</span>
      <span className="lcc-sr-only">{value}</span>
    </span>
  );
}

/** A light sweep across text (React Bits «Shiny Text»). */
export function ShinyText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={cn("lcc-shiny-text", className)}>{children}</span>;
}

/**
 * Surface lit by a soft spotlight under the pointer (React Bits «Spotlight Card»),
 * with a small tilt for mouse pointers only.
 */
export function SpotlightCard({
  as: Tag = "article",
  className,
  tilt = false,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: "article" | "div" | "section";
  tilt?: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);

  function place(event: PointerEvent<HTMLElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    el.style.setProperty("--lcc-spot-x", `${x}px`);
    el.style.setProperty("--lcc-spot-y", `${y}px`);
    el.dataset.lit = "true";
    if (tilt && event.pointerType === "mouse" && !prefersReducedMotion()) {
      const rx = (0.5 - y / rect.height) * 5;
      const ry = (x / rect.width - 0.5) * 6;
      el.style.setProperty("--lcc-tilt-x", `${rx.toFixed(2)}deg`);
      el.style.setProperty("--lcc-tilt-y", `${ry.toFixed(2)}deg`);
    }
  }

  function leave() {
    const el = ref.current;
    if (!el) return;
    delete el.dataset.lit;
    el.style.setProperty("--lcc-tilt-x", "0deg");
    el.style.setProperty("--lcc-tilt-y", "0deg");
  }

  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      className={cn("lcc-spotlight", tilt && "lcc-spotlight--tilt", className)}
      onPointerMove={place}
      onPointerDown={place}
      onPointerLeave={leave}
      onPointerCancel={leave}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Slow emerald and champagne light behind the app (React Bits «Aurora», CSS only). */
export function AuroraBackdrop() {
  return (
    <div className="lcc-aurora" aria-hidden>
      <span className="lcc-aurora__blob lcc-aurora__blob--a" />
      <span className="lcc-aurora__blob lcc-aurora__blob--b" />
      <span className="lcc-aurora__blob lcc-aurora__blob--c" />
    </div>
  );
}
