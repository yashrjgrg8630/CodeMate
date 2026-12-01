import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentUser, type CurrentUser } from "@/services/authService";

/** The one cache entry every auth consumer reads. */
export const SESSION_QUERY_KEY = ["auth", "me"];

export interface SessionState {
  /** `undefined` while the session is still being resolved. */
  user: CurrentUser | null | undefined;
  isLoading: boolean;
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
  const hadUser = useRef(false);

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
      hadUser.current = true;
      setExpired(false);
      return;
    }
    if (query.data === null && hadUser.current) setExpired(true);
  }, [query.data]);

  useEffect(() => {
    const onUnauthorized = () => {
      // The refresh token is gone or rejected: drop every cached authenticated payload so
      // the guard can send the visitor to a clean login screen.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
    };
    window.addEventListener("codemate:unauthorized", onUnauthorized);
    return () => window.removeEventListener("codemate:unauthorized", onUnauthorized);
  }, [queryClient]);

  return {
    user: query.data,
    isLoading: query.isPending,
    isError: query.isError,
    error: query.error,
    expired,
    refetch: () => void query.refetch(),
  };
}
