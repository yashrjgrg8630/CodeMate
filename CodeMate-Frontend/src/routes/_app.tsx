import { useEffect, useRef, type ReactNode } from "react";
import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { useSession } from "@/hooks/use-session";
import "../workspace.css";

export const Route = createFileRoute("/_app")({
  component: ProtectedWorkspace,
});

/**
 * Route guard for every /_app route. It renders nothing authenticated until the session
 * has been resolved, so a visitor can never see the workspace before we know who they are.
 */
function ProtectedWorkspace() {
  const location = useRouterState({ select: (state) => state.location });
  const navigate = useNavigate();
  const session = useSession();
  const signedOut = session.user === null;
  // One navigation per signed-out episode: the location object updates before the layout
  // unmounts, so an unguarded effect re-fires and nests the redirect parameter.
  const redirectStarted = useRef(false);

  useEffect(() => {
    if (!signedOut) {
      redirectStarted.current = false;
      return;
    }
    if (redirectStarted.current) return;
    const target = `${location.pathname}${location.searchStr}`;
    if (target.startsWith("/login") || target.startsWith("/signup")) return;
    redirectStarted.current = true;
    void navigate({
      to: "/login",
      search: {
        redirect: target,
        ...(session.expired ? { expired: true } : {}),
      },
      replace: true,
    });
  }, [signedOut, session.expired, location.pathname, location.searchStr, navigate]);

  if (session.user) return <AppShell user={session.user} />;

  // A failed probe (network/API down) must not look like a sign-out.
  if (session.isError && !signedOut) {
    return (
      <SessionScreen
        title="We couldn’t check your session."
        description="The CodeMate API did not respond. Your sign-in was not cleared."
        action={
          <button type="button" className="auth-submit" onClick={session.refetch}>
            Try again
          </button>
        }
      />
    );
  }

  return (
    <SessionScreen
      title="Checking your session…"
      description="One moment while CodeMate restores your workspace."
      busy
    />
  );
}

function SessionScreen({
  title,
  description,
  action,
  busy = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  busy?: boolean;
}) {
  return (
    <main className="auth-page min-h-screen">
      <div className="auth-page__depth" aria-hidden="true" />
      <div className="grid min-h-screen place-items-center px-6">
        <div
          className="max-w-sm text-center"
          role={busy ? "status" : "alert"}
          aria-live="polite"
          aria-busy={busy}
        >
          {busy ? (
            <span
              aria-hidden="true"
              className="mx-auto mb-4 block size-5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-50"
            />
          ) : null}
          <p className="auth-form-heading__eyebrow">CODEMATE</p>
          <h1 className="font-display text-xl font-semibold text-[var(--auth-ink,#0f172a)]">
            {title}
          </h1>
          <p className="mt-2 text-sm opacity-70">{description}</p>
          {action ? <div className="mt-5">{action}</div> : null}
        </div>
      </div>
    </main>
  );
}
