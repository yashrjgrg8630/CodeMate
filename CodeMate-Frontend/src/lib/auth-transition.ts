/**
 * The single source of truth for the authentication handoff.
 *
 * Kept outside React so a route change, a re-render or a second submit cannot
 * start it twice, and so the login screen can hand off to a component that lives
 * above the router outlet.
 */

const OAUTH_FLAG = "codemate:auth-transition";
const OAUTH_FLAG_TTL_MS = 120_000;

export interface AuthTransitionState {
  active: boolean;
  leaving: boolean;
  navigateTo: string | null;
}

let state: AuthTransitionState = { active: false, leaving: false, navigateTo: null };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeToAuthTransition(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAuthTransitionSnapshot() {
  return state;
}

export function setAuthTransitionState(next: Partial<AuthTransitionState>) {
  state = { ...state, ...next };
  emit();
}

/** True while the success transition owns the screen. */
export function isAuthTransitionActive() {
  return state.active;
}

/**
 * Plays the success transition, then opens the requested route. Safe to call
 * repeatedly: a second call during the same transition is ignored, so a double
 * submit or a re-render cannot replay it.
 */
export function startAuthTransition(options: { to?: string } = {}): boolean {
  if (state.active) return false;
  state = { active: true, leaving: false, navigateTo: options.to ?? null };
  emit();
  return true;
}

/**
 * Remembers that a Google round-trip is in flight, so the workspace can play the
 * same transition when the browser comes back with a session.
 */
export function markAuthTransitionPending() {
  try {
    window.sessionStorage.setItem(OAUTH_FLAG, String(Date.now()));
  } catch {
    // Private mode or storage disabled: the login simply skips the transition.
  }
}

export function clearAuthTransitionPending() {
  try {
    window.sessionStorage.removeItem(OAUTH_FLAG);
  } catch {
    // Nothing to clear.
  }
}

export function consumeAuthTransitionPending(): boolean {
  try {
    const value = window.sessionStorage.getItem(OAUTH_FLAG);
    if (!value) return false;
    window.sessionStorage.removeItem(OAUTH_FLAG);
    const startedAt = Number(value);
    return Number.isFinite(startedAt) && Date.now() - startedAt < OAUTH_FLAG_TTL_MS;
  } catch {
    return false;
  }
}
