import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { useSession } from "@/hooks/use-session";
import "../workspace.css";

export const Route = createFileRoute("/_app")({
  component: ProtectedWorkspace,
});

/**
 * Route guard for every /_app route. It renders the workspace shell immediately,
 * then validates the session in the background. If the session resolves as valid,
 * the user's data is available to the workspace. If the session resolves as
 * expired or invalid, the user is redirected to login.
 */
function ProtectedWorkspace() {
  const location = useRouterState({ select: (state) => state.location });
  const navigate = useNavigate();
  const session = useSession();
  const [isRedirecting, setIsRedirecting] = useState(false);

  // When session resolves as expired or userless, redirect to login once.
  useEffect(() => {
    if (session.isError) return;
    if (session.user === null && !isRedirecting) {
      setIsRedirecting(true);
      void navigate({
        to: "/login",
        search: { redirect: location.pathname + location.searchStr },
        replace: true,
      });
    }
  }, [session.user, session.isError, location.pathname, location.searchStr, navigate]);

  // If session is still loading, render AppShell immediately with whatever user data we have.
  // The session will continue resolving in the background via React Query.
  if (session.isLoading) {
    // Render AppShell with null user; it will show lightweight skeletons for user-specific parts.
    return <AppShell user={session.user} />;
  }

  // Session resolved: user is populated or user is null (expired).
  if (session.user) return <AppShell user={session.user} />;

  // Session resolved as null/expired: redirect to login.
  if (!isRedirecting) {
    void navigate({
      to: "/login",
      search: { redirect: location.pathname + location.searchStr },
      replace: true,
    });
  }
  return null;
}
