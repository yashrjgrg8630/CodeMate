import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { getMe, type AuthUser } from "@/services/authService";
import { ApiError } from "@/services/client";

export const Route = createFileRoute("/_app")({
  component: ProtectedWorkspace,
});

const SESSION_QUERY_KEY = ["auth", "me"] as const;

function ProtectedWorkspace() {
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  const queryClient = useQueryClient();
  const redirecting = useRef(false);
  const session = useQuery<AuthUser | null>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: getMe,
    enabled: typeof window !== "undefined",
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const currentPath =
    location.pathname +
    location.searchStr +
    (typeof window === "undefined" ? "" : window.location.hash);
  const unauthenticated =
    session.data === null || (session.error instanceof ApiError && session.error.status === 401);

  useEffect(() => {
    if (!unauthenticated || redirecting.current) return;
    redirecting.current = true;
    const returnTo =
      currentPath.startsWith("/login") || currentPath.startsWith("/signup")
        ? undefined
        : currentPath;
    void navigate({
      to: "/login",
      ...(returnTo ? { search: { redirect: returnTo } } : {}),
      replace: true,
    });
  }, [currentPath, navigate, unauthenticated]);

  useEffect(() => {
    const handleUnauthorized = () => {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
    };
    window.addEventListener("codemate:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("codemate:unauthorized", handleUnauthorized);
  }, [queryClient]);

  if (typeof window === "undefined" || session.isPending) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground"
        role="status"
        aria-live="polite"
      >
        Checking your session…
      </main>
    );
  }
  if (unauthenticated) return null;
  if (session.isError) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground"
        role="alert"
      >
        <div className="max-w-sm text-center">
          <p>We couldn’t verify your session. Check your connection and try again.</p>
          <button
            type="button"
            className="mt-4 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
            onClick={() => void session.refetch()}
            disabled={session.isFetching}
          >
            {session.isFetching ? "Retrying…" : "Try again"}
          </button>
        </div>
      </main>
    );
  }
  if (!session.data) return null;

  return <AppShell />;
}
