import { cn } from "@/lib/utils";

const SYMBOL_ASPECT = 223 / 318;
const LOCKUP_ASPECT = 840 / 205;

export interface CodeMateMarkProps {
  /** Pixel height of the symbol. Defaults to 32. */
  size?: number;
  /** Visual tone: dark surface -> white logo, light surface -> black logo. */
  tone?: "dark" | "light";
  className?: string;
}

/**
 * Approved CodeMate AI symbol (two curved organic shapes enclosing a leaf-shaped
 * negative space). Rendered from the traced SVG asset so the exact geometry,
 * curves and negative space are preserved at every size.
 */
export function CodeMateMark({ size = 32, tone = "dark", className }: CodeMateMarkProps) {
  const isDark = tone === "dark";
  const src = isDark ? "/brand/codemate-symbol-white.svg" : "/brand/codemate-symbol-black.svg";
  const height = size;
  const width = Math.round(size * SYMBOL_ASPECT);

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn("shrink-0 select-none", className)}
      style={{ width, height }}
    />
  );
}

export interface CodeMateLogoProps {
  tone?: "dark" | "light";
  /** Pixel height of the lockup (or symbol when compact). Defaults to 32. */
  size?: number;
  /** When true, render the symbol only (compact spaces / collapsed nav). */
  compact?: boolean;
  className?: string;
}

/**
 * Approved CodeMate AI brand lockup: the symbol plus the "CodeMate AI" wordmark,
 * rendered from the traced SVG asset. Use `compact` for the symbol alone.
 */
export function CodeMateLogo({
  tone = "dark",
  size = 32,
  compact = false,
  className,
}: CodeMateLogoProps) {
  if (compact) {
    return className
      ? <CodeMateMark size={size} tone={tone} className={className} />
      : <CodeMateMark size={size} tone={tone} />;
  }

  const isDark = tone === "dark";
  const src = isDark ? "/brand/codemate-lockup-white.svg" : "/brand/codemate-lockup-black.svg";
  const height = size;
  const width = Math.round(size * LOCKUP_ASPECT);

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn("shrink-0 select-none", className)}
      style={{ width, height }}
    />
  );
}