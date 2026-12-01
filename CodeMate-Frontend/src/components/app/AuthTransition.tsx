import { useEffect, useSyncExternalStore } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CodeMateLogo, CodeMateMark } from "@/components/brand/CodeMateLogo";
import {
  getAuthTransitionSnapshot,
  setAuthTransitionState,
  subscribeToAuthTransition,
} from "@/lib/auth-transition";
import { getDashboard } from "@/services/progressService";

/**
 * The success overlay, mounted above the router outlet.
 *
 * It survives the login → workspace route change it announces: the dashboard
 * mounts and starts loading underneath while the symbol is still assembling.
 * Authentication has already completed before it is shown — nothing about the
 * sign-in request waits for this animation.
 */
export function AuthTransition() {
  const snapshot = useSyncExternalStore(
    subscribeToAuthTransition,
    getAuthTransitionSnapshot,
    getAuthTransitionSnapshot,
  );
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!snapshot.active) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const navigateAt = reducedMotion ? 60 : 680;
    const leaveAt = reducedMotion ? 300 : 1480;
    const endAt = reducedMotion ? 600 : 1960;
    const target = snapshot.navigateTo;
    const timers: number[] = [];

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (target) {
      // Warm the destination while the symbol animates: the dashboard's code and
      // its first data request are ready before the overlay lifts.
      void router.preloadRoute({ to: target as never });
      if (target.startsWith("/dashboard")) {
        void queryClient.prefetchQuery({
          queryKey: ["dashboard"],
          queryFn: getDashboard,
          staleTime: 30_000,
        });
      }

      timers.push(
        window.setTimeout(() => {
          void navigate({ to: target as never, replace: true });
        }, navigateAt),
      );
    }

    timers.push(
      window.setTimeout(() => {
        setAuthTransitionState({ leaving: true });
      }, leaveAt),
    );

    timers.push(
      window.setTimeout(() => {
        setAuthTransitionState({ active: false, leaving: false, navigateTo: null });
      }, endAt),
    );

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
    };
  }, [snapshot.active, snapshot.navigateTo, navigate, router, queryClient]);

  if (!snapshot.active) return null;

  return (
    <div
      className={`auth-cinema${snapshot.leaving ? " auth-cinema--leave" : ""}`}
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Signed in. Workspace ready — opening your dashboard.</span>
      <div className="auth-cinema__grain" aria-hidden="true" />
      <div className="auth-cinema__halo" aria-hidden="true" />

      <div className="auth-cinema__stage" aria-hidden="true">
        <div className="auth-cinema__mark">
          <span className="auth-cinema__ring" />
          <span className="auth-cinema__plate auth-cinema__plate--back">
            <CodeMateMark size={92} tone="light" />
          </span>
          <span className="auth-cinema__plate auth-cinema__plate--mid">
            <CodeMateMark size={92} tone="light" />
          </span>
          <span className="auth-cinema__plate auth-cinema__plate--front">
            <CodeMateMark size={92} tone="light" />
          </span>
          <span className="auth-cinema__sweep" />
        </div>

        <div className="auth-cinema__wordmark">
          <CodeMateLogo size={22} tone="light" />
        </div>
        <p className="auth-cinema__message">Workspace ready</p>
        <div className="auth-cinema__progress">
          <span />
        </div>
      </div>
    </div>
  );
}
