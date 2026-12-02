import { useEffect, useRef } from "react";
import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { consumeAuthTransitionPending, startAuthTransition } from "@/lib/auth-transition";
import { useSession } from "@/hooks/use-session";
import "../workspace.css";

export const Route = createFileRoute("/_app")({
  component: ProtectedWorkspace,
});

/**
 * Route guard for every /_app route. Private content stays unmounted until the
 * backend confirms a session; network failures remain recoverable without
 * treating an unchecked session as signed out.
 */
function ProtectedWorkspace() {
  const location = useRouterState({ select: (state) => state.location });
  const navigate = useNavigate();
  const session = useSession();
  const redirecting = useRef(false);
  const handoffChecked = useRef(false);

  const currentPath =
    location.pathname +
    location.searchStr +
    (typeof window === "undefined" ? "" : window.location.hash);

  useEffect(() => {
    if (session.status === "loading" || session.status === "error") return;

    if (session.status === "authenticated") {
      // A Google sign-in comes back as a full page load, so the handoff is played
      // here — once the session is actually confirmed, never before.
      if (!handoffChecked.current) {
        handoffChecked.current = true;
        if (consumeAuthTransitionPending()) startAuthTransition();
      }
      return;
    }

    if (redirecting.current) return;
    redirecting.current = true;
    // A sign-out can unmount this route after it has already moved to /login;
    // never carry that URL forward as the place to return to.
    const returnTo =
      currentPath.startsWith("/login") || currentPath.startsWith("/signup")
        ? undefined
        : currentPath;
    void navigate({
      to: "/login",
      ...(returnTo ? { search: { redirect: returnTo } } : {}),
      replace: true,
    });
  }, [session.status, currentPath, navigate]);

  if (session.status === "authenticated") {
    return <AppShell user={session.user} />;
  }
  if (session.status === "unauthenticated") return null;

  return (
    <main
      className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground"
      role={session.status === "loading" ? "status" : "alert"}
      aria-live="polite"
    >
      <div className="max-w-sm text-center">
        <p className="text-sm text-muted-foreground">
          {session.status === "loading"
            ? "Checking your session…"
            : "We couldn’t verify your session. Check your connection and try again."}
        </p>
        {session.status === "error" ? (
          <button
            type="button"
            className="mt-4 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
            onClick={session.refetch}
            disabled={session.isFetching}
          >
            {session.isFetching ? "Retrying…" : "Try again"}
          </button>
        ) : null}
      </div>
    </main>
  );
}
