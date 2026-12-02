import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./animated-headline.css";

/**
 * The hero headline as a full-screen 3D typographic performance.
 *
 * Every phrase is split into words, then into individual characters. While a
 * phrase is on screen the characters are fully flat and legible. When the
 * headline sweeps to the next one:
 *
 *   1. Exit — the phrase breaks apart. Characters lift off the baseline along
 *      their own measured 3D vectors, tilt in depth, slow, and dissolve into
 *      soft fragments.
 *   2. Swap — while the fragments are still settling, the next phrase is
 *      hidden. No text is ever replaced by a plain replacement; the eye only
 *      sees the trailing motion.
 *   3. Enter — the new phrase assembles from the same fragments. Letters
 *      overshoot slightly, rotate back to flat, and snap into their correct
 *      positions in a staggered cascade.
 *
 * Timing lives in one place so the CSS keyframes and the JS hand-off stay in
 * step: OUT_MS is how long the phrase takes to break apart, and the swap
 * happens exactly when it is gone.
 */

type Phase = "idle" | "out" | "in";

type AnimatedHeadlineProps = {
  phrases: readonly string[];
  /** Time between the start of one phrase and the start of the next. */
  intervalMs?: number;
  className?: string;
};

const OUT_MS = 720;
const IN_MS = 980;
const REDUCED_OUT_MS = 220;
const REDUCED_IN_MS = 220;

/**
 * Deterministic scatter, one vector per character. A hash keeps the motion
 * irregular without Math.random(), so the same phrase always breaks apart the
 * same way and SSR/prerender and hydration agree.
 */
function scatter(index: number): CSSProperties {
  const r1 = Math.abs(Math.sin(index * 12.9898 + 4.1) * 43758.5453) % 1;
  const r2 = Math.abs(Math.sin(index * 78.233 + 1.7) * 12345.6789) % 1;
  const r3 = Math.abs(Math.sin(index * 39.425 + 8.3) * 24634.6345) % 1;

  return {
    "--hl-dx": `${((r1 - 0.5) * 34).toFixed(2)}px`,
    "--hl-dy": `${((r2 - 0.5) * 30 - 6).toFixed(2)}px`,
    "--hl-dz": `${(-62 - r3 * 78).toFixed(2)}px`,
    "--hl-rx": `${((r1 - 0.5) * 64).toFixed(2)}deg`,
    "--hl-ry": `${((r2 - 0.5) * 82).toFixed(2)}deg`,
  } as CSSProperties;
}

/** A tiny particle drawn by the same vector system as a single character. */
function particleStyle(index: number): CSSProperties {
  const r1 = Math.abs(Math.sin(index * 12.9898 + 4.1) * 43758.5453) % 1;
  const r2 = Math.abs(Math.sin(index * 78.233 + 1.7) * 12345.6789) % 1;
  const r3 = Math.abs(Math.sin(index * 39.425 + 8.3) * 24634.6345) % 1;

  return {
    "--pl-dx": `${((r1 - 0.5) * 44).toFixed(2)}px`,
    "--pl-dy": `${((r2 - 0.5) * 38 - 8).toFixed(2)}px`,
    "--pl-dz": `${(-68 - r3 * 86).toFixed(2)}px`,
    "--pl-rx": `${((r1 - 0.5) * 92).toFixed(2)}deg`,
    "--pl-ry": `${((r2 - 0.5) * 118).toFixed(2)}deg`,
    "--pl-s": `${(0.62 + r3 * 0.38).toFixed(2)}`,
  } as CSSProperties;
}

const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Deterministic jitter so identical characters never rise and fall in lockstep. */
function jitter(index: number, characterInWord: number): CSSProperties {
  const r1 = Math.abs(Math.sin(index * 17.0 + characterInWord * 5.3 + 2.7) * 43758.5453) % 1;
  const r2 = Math.abs(Math.sin(index * 41.7 + characterInWord * 3.1 + 9.3) * 12345.6789) % 1;

  return {
    "--jl-x": `${((r1 - 0.5) * 2.6).toFixed(2)}px`,
    "--jl-y": `${((r2 - 0.5) * 2.2).toFixed(2)}px`,
    "--jl-s": `${(1.0 + (r1 * 0.08 + r2 * 0.06)).toFixed(3)}`,
  } as CSSProperties;
}

export function AnimatedHeadline({ phrases, intervalMs = 5000, className }: AnimatedHeadlineProps) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const timeouts = useRef<number[]>([]);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const outMs = reduced ? REDUCED_OUT_MS : OUT_MS;
    const inMs = reduced ? REDUCED_IN_MS : IN_MS;

    let cycle = 0;

    const clearTimeouts = () => {
      for (const id of timeouts.current) window.clearTimeout(id);
      timeouts.current = [];
    };

    const advance = () => {
      setPhase("out");
      timeouts.current.push(
        window.setTimeout(() => {
          setIndex((current) => (current + 1) % phrases.length);
          setPhase("in");
          timeouts.current.push(window.setTimeout(() => setPhase("idle"), inMs));
        }, outMs),
      );
    };

    const start = () => {
      if (cycle) return;
      cycle = window.setInterval(advance, intervalMs);
    };

    const stop = () => {
      if (cycle) window.clearInterval(cycle);
      cycle = 0;
      clearTimeouts();
    };

    // A hidden tab should not keep burning frames on an animation nobody sees;
    // the cycle resumes from a clean slate when the tab comes back.
    const onVisibilityChange = () => {
      if (document.hidden) {
        stop();
        setPhase("idle");
      } else {
        stop();
        start();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stop();
    };
  }, [intervalMs, phrases.length]);

  const phrase = phrases[index] ?? phrases[0] ?? "";

  return (
    <h1
      className={`hero-rotate${className ? ` ${className}` : ""}`}
      data-phase={phase}
      aria-live="off"
    >
      {/* Accessible, always-current source of the phrase in the document order. */}
      <span className="hero-rotate__sr">{phrase}</span>

      {/* The performance. When the text is on screen this stack is perfectly flat. */}
      <span className="hero-rotate__stack" aria-hidden="true">
        {phrase
          .split(" ")
          .flatMap((word, wordIndex) => {
            const characters = Array.from(word);
            if (characters.length === 0) return [];
            return characters.map((character, characterInWord) => {
              const wordScatter = scatter(wordIndex);
              const charScatter = scatter(wordIndex * 197 + characterInWord * 31);
              const jitterStyle = jitter(wordIndex * 61 + characterInWord * 7, characterInWord);
              const style: CSSProperties = {
                ...wordScatter,
                ...charScatter,
                ...jitterStyle,
                "--hl-i": wordIndex * characters.length + characterInWord,
              };
              return (
                <span
                  className="hero-rotate__char"
                  key={`${index}-${wordIndex}-${characterInWord}`}
                  style={style}
                  data-char={character}
                >
                  {character}
                </span>
              );
            });
          })
          .filter(Boolean)}

        {/* A thin emerald beam that slides across the words as the phrase changes. */}
        <span className="hero-rotate__beam" aria-hidden="true" />

        {/* The trail that follows the phrase change: a soft swath of exhaled light, not a coloured wash over the type. */}
        <span className="hero-rotate__trail" aria-hidden="true" />
      </span>
    </h1>
  );
}
