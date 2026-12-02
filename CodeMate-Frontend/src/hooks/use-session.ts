import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getCurrentUser, type CurrentUser } from "@/services/authService";

/** The one cache entry every auth consumer reads. */
export const SESSION_QUERY_KEY = ["auth", "me"];

export function clearPrivateQueries(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
}

export interface SessionState {
  status: "loading" | "authenticated" | "unauthenticated" | "error";
  /** `undefined` while the session is still being resolved. */
  user: CurrentUser | null | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  /** True when a session that previously existed was rejected by the backend. */
  expired: boolean;
  refetch: () => void;
}

/**
 * Resolves the current session exactly once per app load and shares it through the
 * React Query cache, so route guards, the workspace shell and the auth screens never
 * disagree or fire competing `/api/auth/me` requests.
 */
export function useSession(): SessionState {
  const queryClient = useQueryClient();
  const [expired, setExpired] = useState(false);
  const [authUnavailable, setAuthUnavailable] = useState(false);
  const hadUser = useRef(false);
  const previousUserId = useRef<string | null>(null);

  const query = useQuery<CurrentUser | null>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: getCurrentUser,
    enabled: typeof window !== "undefined",
    retry: false,
    // The session is stable for the life of a page load: no focus refetches, no storms.
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    if (query.data) {
      if (previousUserId.current && previousUserId.current !== query.data.id) {
        clearPrivateQueries(queryClient);
      }
      previousUserId.current = query.data.id;
      hadUser.current = true;
      setExpired(false);
      return;
    }
    if (query.data === null) {
      clearPrivateQueries(queryClient);
      if (hadUser.current) setExpired(true);
    }
  }, [query.data, queryClient]);

  useEffect(() => {
    if (query.dataUpdatedAt > 0) setAuthUnavailable(false);
  }, [query.dataUpdatedAt]);

  useEffect(() => {
    const onUnauthorized = () => {
      // The refresh token is gone or rejected: drop every cached authenticated payload so
      // the guard can send the visitor to a clean login screen.
      clearPrivateQueries(queryClient);
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
    };
    const onAuthUnavailable = () => setAuthUnavailable(true);
    window.addEventListener("codemate:unauthorized", onUnauthorized);
    window.addEventListener("codemate:auth-unavailable", onAuthUnavailable);
    return () => {
      window.removeEventListener("codemate:unauthorized", onUnauthorized);
      window.removeEventListener("codemate:auth-unavailable", onAuthUnavailable);
    };
  }, [queryClient]);

  const status =
    query.isPending && query.data === undefined
      ? "loading"
      : authUnavailable || query.isError
        ? "error"
        : query.data
          ? "authenticated"
          : "unauthenticated";

  return {
    status,
    user: query.data,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError || authUnavailable,
    error: query.error,
    expired,
    refetch: () => void query.refetch(),
  };
}
