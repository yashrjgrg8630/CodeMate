import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PressedLattice } from "./PressedLattice";
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Check,
  ChevronDown,
  Fingerprint,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import "./growth-showcase.css";

/**
 * Landing showcase for the growth-intelligence features.
 *
 * Every preview below is the *interface* of a real page (`/twin`, `/review`,
 * `/practice`) with example code and review prose — never a fabricated profile,
 * score or user statistic. Where a real value would appear, the preview shows a
 * placeholder and says so, because the numbers only exist once someone has
 * used CodeMate.
 */

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const { ref, visible } = useScrollReveal<HTMLDivElement>(0.1);
  return (
    <div ref={ref} className={`${visible ? "reveal-visible" : "reveal-hidden"} ${className ?? ""}`}>
      {children}
    </div>
  );
}

const JOURNEY = [
  { step: "01", label: "Understand your code", href: "#growth-twin" },
  { step: "02", label: "Discover your weaknesses", href: "#growth-weakness" },
  { step: "03", label: "Practice intelligently", href: "#growth-practice" },
  { step: "04", label: "Improve consistently", href: "#growth-weekly" },
  { step: "05", label: "Become interview-ready", href: "#growth-start" },
] as const;

function Journey() {
  return (
    <nav className="growth-journey" aria-label="How the CodeMate growth system fits together">
      <ol>
        {JOURNEY.map((item) => (
          <li key={item.step}>
            <a href={item.href}>
              <span className="growth-journey__step">{item.step}</span>
              <span className="growth-journey__label">{item.label}</span>
            </a>
          </li>
        ))}
      </ol>
      <p className="growth-journey__note">
        One system, not five separate tools: each step feeds the next with what it learned.
      </p>
    </nav>
  );
}

/* ── 01 · Digital Twin ───────────────────────────────────────────────────── */

function TwinPreview() {
  return (
    <figure className="growth-stage growth-stage--twin">
      <div className="growth-panel growth-panel--dark">
        <header className="growth-panel__bar">
          <span className="growth-panel__dot" aria-hidden="true" />
          <span>Developer Twin</span>
          <span className="growth-panel__meta">built from your activity</span>
        </header>

        <div className="twin-plate">
          <div className="twin-plate__rail">
            <span className="twin-plate__eyebrow">Languages</span>
            <div className="twin-chips">
              <span>Python</span>
              <span>TypeScript</span>
              <span>Java</span>
            </div>
            <span className="twin-plate__eyebrow">Patterns</span>
            <div className="twin-chips">
              <span>Hashing</span>
              <span>Two pointers</span>
              <span>Binary search</span>
            </div>
          </div>

          <div className="twin-plate__rows">
            {[
              ["Code quality", "average health of your analysed code"],
              ["Consistency", "active days and current streak"],
              ["Interviews", "completed sessions and average score"],
            ].map(([label, hint]) => (
              <div className="twin-row" key={label}>
                <div>
                  <span className="twin-row__label">{label}</span>
                  <span className="twin-row__hint">{hint}</span>
                </div>
                <span className="twin-row__value" aria-label="placeholder">
                  —
                </span>
              </div>
            ))}
          </div>
        </div>

        <footer className="growth-panel__foot">
          <span className="growth-panel__tag">Your numbers</span>
          <span>Every value comes from a stored analysis, interview, review or solved problem.</span>
        </footer>
      </div>
      <figcaption>Interface preview — the values are yours once you start.</figcaption>
    </figure>
  );
}

/* ── 02 · Weakness detector ──────────────────────────────────────────────── */

function WeaknessPreview() {
  return (
    <figure className="growth-stage growth-stage--weakness">
      <div className="weakness-sheet">
        <div className="weakness-sheet__head">
          <span className="weakness-pill">Complexity &amp; performance</span>
          <span className="weakness-sheet__meta">from one of your analyses</span>
        </div>

        <div className="weakness-code">
          <ol start={4} className="weakness-code__lines">
            <li>
              <code>for start in range(len(values) - width + 1):</code>
            </li>
            <li className="is-marked">
              <code>best = max(best, sum(values[start:start + width]))</code>
              <span className="weakness-mark" aria-hidden="true">
                1
              </span>
            </li>
            <li>
              <code>return best</code>
            </li>
          </ol>
        </div>

        <div className="weakness-notes">
          <div className="weakness-note">
            <span className="weakness-note__index">1</span>
            <div>
              <p>Each window re-adds the values it already counted on the previous step.</p>
              <p className="weakness-note__meta">Reported by your analyzer as an improvable approach.</p>
            </div>
          </div>
          <div className="weakness-note">
            <span className="weakness-note__index">2</span>
            <div>
              <p>Targeted practice: keep the running total, subtract what leaves the window.</p>
              <p className="weakness-note__meta">Practice task · Sliding window</p>
            </div>
          </div>
        </div>
      </div>
      <figcaption>Example finding — the copy, the line and the practice task are generated per user.</figcaption>
    </figure>
  );
}

/* ── 03 · Code review simulator ─────────────────────────────────────────── */

type Severity = "blocking" | "major" | "nit";

const REVIEW_SAMPLES: Record<
  Severity,
  { line: number; category: string; comment: string; suggestion: string }
> = {
  blocking: {
    line: 4,
    category: "correctness",
    comment:
      "When two values share a count, the dictionary order decides which one is dropped. The result is correct only by accident.",
    suggestion: "counts.values()\nitems = heapq.nlargest(k, counts.items(), key=lambda p: p[1])",
  },
  major: {
    line: 5,
    category: "performance",
    comment:
      "Sorting every key costs O(n log n) to return k items. A heap of size k does the same job in O(n log k).",
    suggestion: "heapq.nlargest(k, counts, key=counts.get)",
  },
  nit: {
    line: 2,
    category: "readability",
    comment: "`c` hides the subject of the function. `counts` reads the same length and says what it is.",
    suggestion: "counts = {}",
  },
};

function ReviewPreview() {
  const [severity, setSeverity] = useState<Severity>("blocking");
  const sample = REVIEW_SAMPLES[severity];

  return (
    <figure className="growth-stage growth-stage--review">
      <div className="review-panel">
        <header className="review-panel__bar">
          <span className="review-panel__file">pull request · top_k.py</span>
          <span className="review-panel__verdict">
            <ShieldCheck size={12} aria-hidden="true" />
            changes requested
          </span>
        </header>

        <div className="review-diff">
          <div className="review-diff__line">
            <span className="review-diff__number">3</span>
            <code>for n in nums:</code>
          </div>
          <div className="review-diff__line is-flagged">
            <span className="review-diff__number">4</span>
            <code>c[n] = c.get(n, 0) + 1</code>
          </div>
          <div className="review-diff__line">
            <span className="review-diff__number">5</span>
            <code>return sorted(c, key=c.get)[-k:]</code>
          </div>
        </div>

        <div className="review-tabs" role="tablist" aria-label="Review comment severity">
          {(Object.keys(REVIEW_SAMPLES) as Severity[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`review-tab-${key}`}
              aria-selected={severity === key}
              aria-controls="review-panel-body"
              onClick={() => setSeverity(key)}
            >
              {key}
            </button>
          ))}
        </div>

        <div
          id="review-panel-body"
          role="tabpanel"
          aria-labelledby={`review-tab-${severity}`}
          className={`review-comment review-comment--${severity}`}
        >
          <div className="review-comment__head">
            <span className="review-comment__line">L{sample.line}</span>
            <span className="review-comment__severity">{severity}</span>
            <span className="review-comment__category">{sample.category}</span>
          </div>
          <p>{sample.comment}</p>
          <pre>
            <code>{sample.suggestion}</code>
          </pre>
        </div>

        <footer className="review-panel__foot">
          <span>6 dimensions scored</span>
          <span>tests suggested</span>
          <span>reviewer verdict</span>
        </footer>
      </div>
      <figcaption>Example review comment. Severity tabs switch between three real comment levels.</figcaption>
    </figure>
  );
}

/* ── 04 · Adaptive practice ─────────────────────────────────────────────── */

const PRACTICE_QUEUE = [
  { reason: "Spaced repetition", label: "You flagged it as shaky", tone: "amber" },
  { reason: "Weakest topic", label: "Lowest measured score", tone: "rose" },
  { reason: "Stretch", label: "At the edge of a strong topic", tone: "violet" },
] as const;

function PracticePreview() {
  const [hintOpen, setHintOpen] = useState(false);

  return (
    <figure className="growth-stage growth-stage--practice">
      <div className="practice-sheet">
        <header className="practice-sheet__head">
          <span className="practice-sheet__eyebrow">Today&apos;s queue</span>
          <span className="practice-sheet__meta">ordered, not randomised</span>
        </header>

        <ol className="practice-queue">
          {PRACTICE_QUEUE.map((item, index) => (
            <li key={item.reason}>
              <span className="practice-queue__index">{String(index + 1).padStart(2, "0")}</span>
              <span className="practice-queue__body">
                <span className="practice-queue__title">{item.reason}</span>
                <span className="practice-queue__hint">{item.label}</span>
              </span>
              <span className={`practice-queue__tone practice-queue__tone--${item.tone}`} aria-hidden="true" />
            </li>
          ))}
        </ol>

        <div className="practice-hint">
          <button
            type="button"
            className="practice-hint__toggle"
            aria-expanded={hintOpen}
            aria-controls="practice-hint-body"
            onClick={() => setHintOpen((open) => !open)}
          >
            <BrainCircuit size={14} aria-hidden="true" />
            {hintOpen ? "Hide conceptual hint" : "Show conceptual hint"}
            <ChevronDown size={14} aria-hidden="true" className={hintOpen ? "is-open" : ""} />
          </button>
          {hintOpen ? (
            <div id="practice-hint-body" className="practice-hint__body">
              <p>
                Instead of checking every element against all the others, can you remember what you
                have already seen while scanning the array once?
              </p>
              <p className="practice-hint__meta">
                A hint names the direction. It never prints the solution — that part stays yours.
              </p>
            </div>
          ) : null}
        </div>
      </div>
      <figcaption>Interface preview. Hints are generated from the problem and what you already tried.</figcaption>
    </figure>
  );
}

/* ── 05 · Weekly growth report ──────────────────────────────────────────── */

function WeeklyPreview() {
  return (
    <figure className="growth-stage growth-stage--weekly">
      <div className="growth-panel growth-panel--report">
        <header className="growth-panel__bar">
          <span className="growth-panel__dot" aria-hidden="true" />
          <span>Weekly growth</span>
          <span className="growth-panel__meta">last 7 days vs the week before</span>
        </header>

        <div className="weekly-body">
          <div className="weekly-score">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="50" className="weekly-score__track" />
              <circle cx="60" cy="60" r="50" className="weekly-score__ring" />
            </svg>
            <div className="weekly-score__copy">
              <span>Readiness</span>
              <strong>—</strong>
              <small>from topic mastery, interviews, code quality and consistency</small>
            </div>
          </div>

          <dl className="weekly-columns">
            <div>
              <dt>Improved</dt>
              <dd>Topics whose measured score rose this week.</dd>
            </div>
            <div>
              <dt>Struggling</dt>
              <dd>Topics still below the readiness line.</dd>
            </div>
            <div>
              <dt>Mastered</dt>
              <dd>Strong topics backed by repeated evidence.</dd>
            </div>
            <div>
              <dt>Next</dt>
              <dd>Two or three concrete actions, each linked.</dd>
            </div>
          </dl>
        </div>

        <footer className="growth-panel__foot">
          <span className="growth-panel__tag">No streaks for streaks&apos; sake</span>
          <span>If nothing moved, the report says nothing moved.</span>
        </footer>
      </div>
      <figcaption>Report structure — populated only from the week that actually happened.</figcaption>
    </figure>
  );
}

/* ── Section ─────────────────────────────────────────────────────────────── */

const FEATURES = [
  {
    id: "growth-twin",
    step: "01 · Digital Twin",
    title: "AI Developer Digital Twin",
    body: "A profile that assembles itself from what you actually wrote: the languages you reach for, the patterns you solve with, what you are strong at, where you slip, how consistently you show up, and the role you are aiming at.",
    bullets: ["Language and pattern usage, measured", "Strengths and weaknesses with evidence counts", "Goals and gaps from your own roadmap and job analysis"],
    to: "/twin" as const,
    cta: "See the twin",
    stage: <TwinPreview />,
  },
  {
    id: "growth-weakness",
    step: "02 · Weakness detector",
    title: "Intelligent Weakness Detector",
    body: "Instead of a stack of unrelated bug reports, CodeMate groups your defects by cause — complexity, edge cases, data structure choice, logic, readability — and shows the line that triggered each one.",
    bullets: ["Recurring mistakes, grouped by cause", "A real example from your own code", "One targeted practice task per weakness"],
    to: "/twin" as const,
    cta: "Open the detector",
    stage: <WeaknessPreview />,
  },
  {
    id: "growth-review",
    step: "03 · Review simulator",
    title: "AI Code Review Simulator",
    body: "Submit a patch and read it the way a senior engineer on your team would: correctness first, then security, edge cases, performance, readability and maintainability — with line-level comments and a verdict.",
    bullets: ["Inline comments with severity and suggested fixes", "Six dimension scores, not a single vague rating", "Tests to add and the reviewer's reasoning"],
    to: "/review" as const,
    cta: "Request a review",
    stage: <ReviewPreview />,
  },
  {
    id: "growth-practice",
    step: "04 · Adaptive practice",
    title: "Adaptive DSA Training",
    body: "Your queue is ordered by what you need, not by what is trending: problems you flagged for revision come first, then your weakest measured topics, at a difficulty that matches your current evidence.",
    bullets: ["Spaced repetition for shaky problems", "Difficulty rises only when you demonstrate it", "Conceptual hints that guide without giving the answer"],
    to: "/practice" as const,
    cta: "See today's queue",
    stage: <PracticePreview />,
  },
  {
    id: "growth-weekly",
    step: "05 · Weekly growth",
    title: "Weekly Developer Growth Intelligence",
    body: "A short report that answers the only questions that matter: what improved, what still hurts, what is genuinely mastered, and whether the role you want is getting closer.",
    bullets: ["Week-over-week topic deltas", "Readiness score with its components", "Next actions that open the right tool"],
    to: "/twin" as const,
    cta: "Read the report",
    stage: <WeeklyPreview />,
  },
] as const;

export function GrowthShowcase() {
  return (
    <section id="growth" className="growth-section">
      <div className="growth-section__inner">
        <Reveal>
          <header className="growth-intro">
            <p className="eyebrow">Developer growth intelligence</p>
            <h2>
              Your code tells a story.
              <br />
              <span>CodeMate helps you understand it.</span>
            </h2>
            <p className="growth-intro__body">
              Five features that read the work you have already done — your analyses, reviews,
              interview answers and solved problems — and turn it into a picture of how you are
              actually growing.
            </p>
          </header>
        </Reveal>

        <Reveal>
          <Journey />
        </Reveal>

        {FEATURES.map((feature, index) => (
          <Reveal key={feature.id}>
            <article
              id={feature.id}
              className={`growth-feature${index % 2 === 1 ? " growth-feature--reverse" : ""}`}
            >
              <div className="growth-feature__copy">
                <p className="growth-feature__step">{feature.step}</p>
                <h3>{feature.title}</h3>
                <p className="growth-feature__body">{feature.body}</p>
                <ul className="growth-feature__list">
                  {feature.bullets.map((bullet) => (
                    <li key={bullet}>
                      <Check size={14} aria-hidden="true" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
                <Link to={feature.to} className="growth-feature__link">
                  {feature.cta}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <div className="growth-feature__stage">{feature.stage}</div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ── Final call to action ───────────────────────────────────────────────── */

export function GrowthCta() {
  return (
    <section id="growth-start" className="landing-cta growth-cta">
      <PressedLattice tone="felt" cell={56} />
      <span className="landing-cta__mark" aria-hidden="true">
        {"{ }"}
      </span>
      <p className="eyebrow">Start with the code you already have</p>
      <h2>
        Stop solving problems blindly.
        <br />
        Start understanding how you grow.
      </h2>
      <p>
        Bring one solution, one interview answer, or one open problem. CodeMate builds the picture
        from there — and keeps it honest as you keep working.
      </p>
      <div className="growth-cta__actions">
        <Link to="/signup" className="button-primary button-primary--light">
          Create your account
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <Link to="/dashboard" className="growth-cta__secondary">
          <Target size={15} aria-hidden="true" />
          Open the workspace
        </Link>
      </div>
      <div className="growth-cta__meta">
        <span>
          <Fingerprint size={12} aria-hidden="true" />
          Digital twin
        </span>
        <span>
          <ShieldCheck size={12} aria-hidden="true" />
          Review simulator
        </span>
        <span>
          <Sparkles size={12} aria-hidden="true" />
          Adaptive practice
        </span>
        <span>
          <TrendingUp size={12} aria-hidden="true" />
          Weekly growth
        </span>
      </div>
    </section>
  );
}
