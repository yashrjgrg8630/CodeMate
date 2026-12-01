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
 * Route guard for every /_app route. The workspace shell renders immediately;
 * session validation continues in the background. A confirmed user stays, an
 * empty session is sent to login once.
 */
function ProtectedWorkspace() {
  const location = useRouterState({ select: (state) => state.location });
  const navigate = useNavigate();
  const session = useSession();
  const redirecting = useRef(false);
  const handoffChecked = useRef(false);

  const currentPath = location.pathname + location.searchStr;

  useEffect(() => {
    if (session.isError || session.isLoading) return;

    if (session.user) {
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
  }, [session.user, session.isLoading, session.isError, currentPath, navigate]);

  return <AppShell user={session.user} />;
}
