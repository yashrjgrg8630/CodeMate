import { useEffect, useRef } from "react";

/**
 * Turns scroll position into the raking light that crosses the pressed lattice.
 *
 * It writes four custom properties on the landing root; every lattice instance
 * inherits them, so the light is continuous across bands while the geometry
 * stays still. Only transforms read these values, and they are written at most
 * once per animation frame, so scrolling stays on the compositor.
 *
 * `prefers-reduced-motion: reduce` skips the listener entirely and pins the
 * light to a single pleasant angle — the surface is still lit, just not moving.
 */
export function useRakingLight<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const apply = (progress: number) => {
      const p = Math.min(1, Math.max(0, progress));
      // The light swings from the upper right to the lower left as the page runs.
      el.style.setProperty("--press-light-x", `${(10 - 22 * p).toFixed(2)}%`);
      el.style.setProperty("--press-light-y", `${(-6 + 20 * p).toFixed(2)}%`);
      el.style.setProperty("--press-bevel-shift", `${(3.5 - 7 * p).toFixed(2)}px`);
    };

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      apply(0.42);
      return;
    }

    let frame = 0;
    let queued = false;

    const update = () => {
      queued = false;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      apply(scrollable > 0 ? window.scrollY / scrollable : 0);
    };

    const onScroll = () => {
      if (queued) return;
      queued = true;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}
