import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { CalendarDays, History, Route as RouteIcon, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  getLatestRoadmap,
  generateRoadmap,
  updateRoadmapProblem,
  updateRoadmapTask,
} from "@/services/roadmapService";
import {
  CODING_PLATFORMS,
  type CodingPlatform,
  type DSARoadmap,
  type RoadmapDurationUnit,
} from "@/types/domain";
import { useBackgroundTask } from "@/hooks/use-background-task";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BackendBadge, EmptyState, InlineTaskFeedback } from "@/components/app/shared";
import { DsaJourneyMap } from "@/components/roadmap/DsaJourneyMap";
import { DsaStageDialog } from "@/components/roadmap/DsaStageDialog";

export const Route = createFileRoute("/_app/roadmap")({
  head: () => ({
    meta: [
      { title: "DSA Roadmap — CodeMate AI" },
      {
        name: "description",
        content:
          "Build a personalised, time-bound DSA interview preparation roadmap with curated problems and learning resources.",
      },
      { property: "og:title", content: "DSA Roadmap — CodeMate AI" },
      {
        property: "og:description",
        content: "A personalized learning journey tailored to your role and preparation time.",
      },
    ],
  }),
  component: RoadmapPage,
});

const TARGET_ROLES = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "AI/ML Engineer",
  "Data Scientist",
  "Data Engineer",
  "Cybersecurity Engineer",
  "Other",
] as const;

function RoadmapPage() {
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [customRole, setCustomRole] = useState("");
  const [preparationLevel, setPreparationLevel] = useState("Intermediate");
  const [duration, setDuration] = useState("12");
  const [durationUnit, setDurationUnit] = useState<RoadmapDurationUnit>("weeks");
  const [selectedPlatforms, setSelectedPlatforms] = useState<CodingPlatform[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [roadmap, setRoadmap] = useState<DSARoadmap | null>(null);
  const [previousLoading, setPreviousLoading] = useState(false);
  const [previousError, setPreviousError] = useState<string | null>(null);
  const [previousNotice, setPreviousNotice] = useState<string | null>(null);
  const generate = useBackgroundTask<DSARoadmap>("roadmap-generate");

  // Opening this page always starts from the setup screen. A roadmap generated
  // earlier in the session (or loaded from the server) must never appear until
  // the user generates or explicitly restores one.
  useEffect(() => {
    generate.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateProblem = useMutation({
    mutationFn: (input: { roadmapId: string; problemId: string; completed: boolean }) =>
      updateRoadmapProblem(input.roadmapId, input.problemId, { completed: input.completed }),
    onSuccess: (result, input) =>
      setRoadmap((current) =>
        current?.id !== input.roadmapId
          ? current
          : {
              ...current,
              topics: current.topics.map((topic) =>
                topic.problems.some((problem) => problem.id === result.problemId)
                  ? {
                      ...topic,
                      progress: result.topicProgress,
                      problems: topic.problems.map((problem) =>
                        problem.id === result.problemId
                          ? { ...problem, completed: result.completed }
                          : problem,
                      ),
                    }
                  : topic,
              ),
            },
      ),
  });
  const updateTask = useMutation({
    mutationFn: (input: { roadmapId: string; taskId: string; completed: boolean }) =>
      updateRoadmapTask(input.roadmapId, input.taskId, input.completed),
    onSuccess: (result, input) =>
      setRoadmap((current) =>
        current?.id !== input.roadmapId
          ? current
          : {
              ...current,
              topics: current.topics.map((topic) =>
                topic.tasks.some((task) => task.id === result.taskId)
                  ? {
                      ...topic,
                      progress: result.topicProgress,
                      tasks: topic.tasks.map((task) =>
                        task.id === result.taskId ? { ...task, completed: result.completed } : task,
                      ),
                    }
                  : topic,
              ),
            },
      ),
  });
  const total =
    roadmap?.topics.reduce(
      (count, topic) => count + topic.problems.length + topic.tasks.length,
      0,
    ) ?? 0;
  const completed =
    roadmap?.topics.reduce(
      (count, topic) =>
        count +
        topic.problems.filter((problem) => problem.completed).length +
        topic.tasks.filter((task) => task.completed).length,
      0,
    ) ?? 0;
  const completedStages = roadmap?.topics.filter((topic) => topic.progress === 100).length ?? 0;
  const selectedTopic = roadmap?.topics.find((topic) => topic.id === selectedStageId) ?? null;
  const failedProblemUpdate =
    updateProblem.isError &&
    updateProblem.variables &&
    selectedTopic?.problems.some((problem) => problem.id === updateProblem.variables?.problemId)
      ? updateProblem.variables
      : undefined;
  const failedTaskUpdate =
    updateTask.isError &&
    updateTask.variables &&
    selectedTopic?.tasks.some((task) => task.id === updateTask.variables?.taskId)
      ? updateTask.variables
      : undefined;
  const selectedStageNumber = Math.max(
    1,
    (roadmap?.topics.findIndex((topic) => topic.id === selectedStageId) ?? 0) + 1,
  );
  const parsedDuration = Number(duration);
  const durationMax = durationUnit === "days" ? 365 : durationUnit === "weeks" ? 52 : 12;
  const durationDays =
    durationUnit === "days"
      ? parsedDuration
      : durationUnit === "weeks"
        ? parsedDuration * 7
        : parsedDuration * 30;
  const durationValid =
    Number.isInteger(parsedDuration) && parsedDuration >= 1 && parsedDuration <= durationMax;
  const effectiveRole = targetRole === "Other" ? customRole.trim() : targetRole;
  const roleValid = effectiveRole.length >= 2 && effectiveRole.length <= 100;
  const platformsValid = selectedPlatforms.length > 0;
  const canGenerate = durationValid && roleValid && platformsValid && !generate.isPending;

  function togglePlatform(platform: CodingPlatform) {
    setSelectedPlatforms((current) =>
      current.includes(platform)
        ? current.filter((item) => item !== platform)
        : CODING_PLATFORMS.filter((item) => item === platform || current.includes(item)),
    );
    setPreviousNotice(null);
  }

  function selectAllPlatforms() {
    setSelectedPlatforms([...CODING_PLATFORMS]);
    setPreviousNotice(null);
  }

  function generateCurrentRoadmap() {
    if (!canGenerate) return;
    const platforms = CODING_PLATFORMS.filter((platform) => selectedPlatforms.includes(platform));
    generate.run(() =>
      generateRoadmap({
        targetRole: effectiveRole,
        preparationLevel,
        durationValue: parsedDuration,
        durationUnit,
        platforms,
      }).then((generated) => {
        setRoadmap(generated);
        setSelectedStageId(null);
        setPreviousNotice(null);
        setPreviousError(null);
        return generated;
      }),
    );
  }

  async function viewPreviousRoadmap() {
    if (previousLoading) return;
    setPreviousLoading(true);
    setPreviousError(null);
    setPreviousNotice(null);
    try {
      const latest = await getLatestRoadmap();
      if (!latest) {
        setPreviousNotice("No saved roadmap yet. Configure your plan above to create one.");
        return;
      }
      setRoadmap(latest);
      setSelectedStageId(null);
    } catch (error) {
      setPreviousError(
        error instanceof Error ? error.message : "Could not load the previous roadmap.",
      );
    } finally {
      setPreviousLoading(false);
    }
  }

  function submitRoadmap(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    generateCurrentRoadmap();
  }

  return (
    <main className="dsa-journey-page">
      <header className="dsa-journey-page-heading">
        <div>
          <div className="dsa-journey-eyebrow">
            <RouteIcon aria-hidden="true" />
            CAREER &amp; PREP
          </div>
          <h1>DSA Roadmap</h1>
          <p>
            A guided learning journey built around your target role, current level, and the time you
            have.
          </p>
        </div>
        <BackendBadge />
      </header>

      <section className="dsa-journey-planner" aria-labelledby="dsa-planner-title">
        <div className="dsa-journey-section-heading">
          <div>
            <p className="dsa-journey-kicker">PERSONALIZE YOUR PLAN</p>
            <h2 id="dsa-planner-title">Set your preparation window</h2>
          </div>
          <p>Your stage count, learning sequence, and practice workload adapt to these choices.</p>
        </div>

        <form className="dsa-journey-planner-form" onSubmit={submitRoadmap}>
          <label className="dsa-journey-field">
            <span>Target role</span>
            <Select value={targetRole} onValueChange={setTargetRole}>
              <SelectTrigger aria-label="Target role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="dsa-journey-select-menu">
                {TARGET_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          {targetRole === "Other" ? (
            <label className="dsa-journey-field">
              <span>Custom role</span>
              <Input
                value={customRole}
                onChange={(event) => setCustomRole(event.target.value)}
                minLength={2}
                maxLength={100}
                required
                aria-label="Enter your custom target role"
                placeholder="e.g. Site Reliability Engineer"
              />
            </label>
          ) : null}
          <label className="dsa-journey-field">
            <span>Current level</span>
            <Select value={preparationLevel} onValueChange={setPreparationLevel}>
              <SelectTrigger aria-label="Current DSA level">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="dsa-journey-select-menu">
                <SelectItem value="Beginner">Beginner</SelectItem>
                <SelectItem value="Intermediate">Intermediate</SelectItem>
                <SelectItem value="Advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="dsa-journey-field">
            <span>Available time</span>
            <div className="dsa-journey-duration-input">
              <Input
                type="number"
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                min={1}
                max={durationMax}
                step={1}
                required
                aria-label="Preparation duration"
              />
              <Select
                value={durationUnit}
                onValueChange={(value) => setDurationUnit(value as RoadmapDurationUnit)}
              >
                <SelectTrigger aria-label="Duration unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="dsa-journey-select-menu">
                  <SelectItem value="days">Days</SelectItem>
                  <SelectItem value="weeks">Weeks</SelectItem>
                  <SelectItem value="months">Months</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <small>
              {durationValid
                ? `About ${durationDays} preparation days`
                : `Choose ${durationUnit} from 1 to ${durationMax}.`}
            </small>
          </label>

          <fieldset className="dsa-journey-field dsa-journey-platforms-field">
            <legend>Preferred coding platforms</legend>
            <div
              className="dsa-journey-platform-options"
              role="group"
              aria-label="Preferred coding platforms"
            >
              {CODING_PLATFORMS.map((platform) => {
                const selected = selectedPlatforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    className={`dsa-journey-platform-chip${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => togglePlatform(platform)}
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
            <div className="dsa-journey-platform-meta">
              <span>
                {selectedPlatforms.length} of {CODING_PLATFORMS.length} selected
              </span>
              <button type="button" onClick={selectAllPlatforms}>
                Select all
              </button>
              {selectedPlatforms.length > 0 ? (
                <button type="button" onClick={() => setSelectedPlatforms([])}>
                  Clear
                </button>
              ) : null}
            </div>
            <small>
              {platformsValid
                ? "Practice problems will be chosen only from these platforms."
                : "Select at least one platform to generate your roadmap."}
            </small>
          </fieldset>

          <div className="dsa-journey-submit-wrap">
            <Button type="submit" disabled={!canGenerate} className="dsa-journey-generate-button">
              <Sparkles aria-hidden="true" />
              {generate.isPending
                ? "Generating roadmap…"
                : roadmap
                  ? "Regenerate roadmap"
                  : "Generate roadmap"}
            </Button>
          </div>
        </form>

        {generate.isPending ? (
          <InlineTaskFeedback state="pending" label="Building your personalized roadmap…" />
        ) : generate.isError ? (
          <InlineTaskFeedback
            state="error"
            message={`Could not generate the roadmap: ${generate.error?.message ?? "Please try again."}`}
            onRetry={canGenerate ? generateCurrentRoadmap : undefined}
          />
        ) : generate.isSuccess && roadmap ? (
          <InlineTaskFeedback state="success" label="Roadmap ready" />
        ) : null}
      </section>

      {!roadmap ? (
        <>
          <EmptyState
            icon={<RouteIcon className="size-5 text-primary" />}
            title="Your DSA journey starts here"
            description="Choose a target role, level, timeline, and the coding platforms you want to practise on, then generate your roadmap."
          />
          <div className="dsa-journey-previous">
            <div className="dsa-journey-previous-copy">
              <span className="dsa-journey-previous-icon">
                <History aria-hidden="true" />
              </span>
              <div>
                <strong>Already built a plan?</strong>
                <p>
                  Your saved roadmap is not loaded automatically. Open it only when you want to.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="dsa-journey-previous-button"
              onClick={() => void viewPreviousRoadmap()}
              disabled={previousLoading}
            >
              {previousLoading ? "Loading previous roadmap…" : "View previous roadmap"}
            </Button>
          </div>
          {previousError ? (
            <InlineTaskFeedback
              state="error"
              message={previousError}
              onRetry={() => void viewPreviousRoadmap()}
            />
          ) : null}
          {previousNotice ? (
            <p className="dsa-journey-previous-note" role="status">
              {previousNotice}
            </p>
          ) : null}
        </>
      ) : null}

      {roadmap ? (
        <>
          <section className="dsa-journey-overview" aria-label="Roadmap progress">
            <div className="dsa-journey-overview-main">
              <div className="dsa-journey-overview-title">
                <span className="dsa-journey-overview-icon">
                  <CalendarDays aria-hidden="true" />
                </span>
                <div>
                  <p className="dsa-journey-kicker">YOUR PREPARATION PLAN</p>
                  <h2>{roadmap.targetRole}</h2>
                  <p>
                    {roadmap.preparationLevel} · {roadmap.durationValue} {roadmap.durationUnit} ·{" "}
                    {roadmap.topics.length} personalized stages
                  </p>
                </div>
              </div>
              <div
                className="dsa-journey-progress-track"
                role="progressbar"
                aria-label="Roadmap completion"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={completed}
              >
                <span style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
              </div>
              <p className="dsa-journey-progress-caption">
                {completed} of {total} preparation items complete ·{" "}
                {total ? Math.round((completed / total) * 100) : 0}% overall
              </p>
            </div>
            <div className="dsa-journey-overview-stats">
              <div>
                <span>Duration</span>
                <strong>
                  {roadmap.durationValue} {roadmap.durationUnit}
                </strong>
              </div>
              <div>
                <span>Stages completed</span>
                <strong>
                  {completedStages} / {roadmap.topics.length}
                </strong>
              </div>
              <div>
                <span>Practice problems</span>
                <strong>
                  {roadmap.topics.reduce((count, topic) => count + topic.problems.length, 0)}
                </strong>
              </div>
            </div>
          </section>

          <section className="dsa-learning-journey" aria-labelledby="dsa-journey-title">
            <div className="dsa-journey-section-heading dsa-learning-journey-heading">
              <div>
                <p className="dsa-journey-kicker">YOUR LEARNING JOURNEY</p>
                <h2 id="dsa-journey-title">Your path to interview ready</h2>
              </div>
              <p>
                Follow the path from the start. Choose any stage to explore its concepts, practice,
                and resources.
              </p>
            </div>
            <DsaJourneyMap
              topics={roadmap.topics}
              selectedStageId={selectedStageId}
              onSelectStage={setSelectedStageId}
            />
          </section>

          <DsaStageDialog
            key={selectedTopic?.id ?? "closed"}
            topic={selectedTopic}
            stageNumber={selectedStageNumber}
            totalStages={roadmap.topics.length}
            isCurrent={
              roadmap.topics.find((topic) => topic.progress < 100)?.id === selectedTopic?.id
            }
            resources={roadmap.resources}
            updatePending={updateProblem.isPending}
            updateError={
              failedProblemUpdate
                ? (updateProblem.error?.message ?? "Could not update problem completion.")
                : null
            }
            taskUpdatePending={updateTask.isPending}
            taskUpdateError={
              failedTaskUpdate
                ? (updateTask.error?.message ?? "Could not update task completion.")
                : null
            }
            onRetryProblem={
              failedProblemUpdate ? () => updateProblem.mutate(failedProblemUpdate) : null
            }
            onRetryTask={failedTaskUpdate ? () => updateTask.mutate(failedTaskUpdate) : null}
            onProblemCompleted={(problemId, completed) => {
              updateProblem.mutate({ roadmapId: roadmap.id, problemId, completed });
            }}
            onTaskCompleted={(taskId, completed) => {
              updateTask.mutate({ roadmapId: roadmap.id, taskId, completed });
            }}
            onOpenChange={(open) => {
              if (!open) setSelectedStageId(null);
            }}
          />
        </>
      ) : null}
    </main>
  );
}
