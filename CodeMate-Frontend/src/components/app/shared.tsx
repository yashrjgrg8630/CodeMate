import { useState, type ReactNode } from "react";
import { AlertCircle, Check, CheckCircle2, Copy, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CodeMateMark } from "@/components/brand/CodeMateLogo";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  eyebrow?: string | undefined;
}) {
  return (
    <div className="workspace-page-header">
      <div className="workspace-page-header__copy">
        {eyebrow ? <p className="workspace-page-header__eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions ? <div className="workspace-page-header__actions">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "workspace-stat-card group relative rounded-xl border p-5 transition-colors duration-200",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <p className="workspace-stat-card__label font-code text-[11px] font-medium uppercase tracking-wider">
            {label}
          </p>
          <p className="workspace-stat-card__value metric text-3xl font-semibold">{value}</p>
          {hint ? <p className="workspace-stat-card__hint text-xs truncate">{hint}</p> : null}
        </div>
        {icon ? (
          <div className="workspace-stat-card__icon flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors">
            {icon}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function InlineTaskFeedback({
  state,
  label,
  message,
  onRetry,
}: {
  state: "pending" | "success" | "error";
  label?: string;
  message?: string;
  onRetry?: (() => void) | undefined;
}) {
  if (state === "pending") {
    return (
      <div className="task-feedback task-feedback--pending" role="status" aria-live="polite">
        <CodeMateMark size={17} tone="light" />
        <span className="task-feedback__track" aria-hidden="true">
          <span />
        </span>
        <span>{label}</span>
      </div>
    );
  }

  if (state === "success") {
    return (
      <div className="task-feedback task-feedback--success" role="status" aria-live="polite">
        <CheckCircle2 size={14} aria-hidden="true" />
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div className="task-feedback task-feedback--error" role="alert">
      <AlertCircle size={14} aria-hidden="true" />
      <span>{message ?? "The request failed. Try again."}</span>
      {onRetry ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="task-feedback__retry"
          onClick={onRetry}
        >
          <RefreshCw size={12} aria-hidden="true" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="workspace-loading-skeleton h-20 w-full rounded-xl border" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="workspace-empty-state flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
      {icon ? (
        <div className="workspace-empty-state__icon flex size-11 items-center justify-center rounded-xl border">
          {icon}
        </div>
      ) : null}
      <div className="space-y-1">
        <h3 className="font-display text-base font-semibold">{title}</h3>
        <p className="max-w-md text-sm leading-relaxed">{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export function RequestError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="workspace-request-error" role="alert">
      <div>
        <p className="workspace-request-error__title">Could not load this feature</p>
        <p>The request failed. Check your connection and try again.</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw className="size-3.5" />
        Try again
      </Button>
    </div>
  );
}

export function BackendBadge(_props: { className?: string }) {
  return null;
}

export function CodeBlock({
  code,
  className,
  label,
}: {
  code: string;
  className?: string | undefined;
  label?: string | undefined;
}) {
  const [copied, setCopied] = useState(false);

  function copy() {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  return (
    <div
      className={cn(
        "workspace-code-block group relative overflow-hidden rounded-xl border text-[#e6edf3]",
        className,
      )}
    >
      <div className="workspace-code-block__toolbar flex items-center justify-between border-b px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
          </div>
          {label ? <span className="font-code text-[11px] text-zinc-400">{label}</span> : null}
        </div>
        <button
          type="button"
          onClick={copy}
          className="workspace-code-block__copy inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-code text-[11px] transition-colors"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="size-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="min-w-0 max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-4 font-code text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function ScoreBar({ label, value }: { label: string; value: number }) {
  const clamped = Math.min(100, Math.max(0, value));
  const tone =
    clamped >= 70
      ? "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]"
      : clamped >= 45
        ? "bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.35)]"
        : "bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.35)]";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="metric font-semibold text-foreground">{clamped}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all duration-500 ease-out", tone)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
