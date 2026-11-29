import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, ArrowLeftRight } from "lucide-react";
import { convertCode } from "@/services/conversionService";
import { SAMPLE_CODE } from "@/services/analysisService";
import { LANGUAGES, type Language } from "@/types/domain";
import { useBackgroundTask } from "@/hooks/use-background-task";
import { loadPreferences } from "@/hooks/use-preferences";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CodeBlock,
  EmptyState,
  InlineTaskFeedback,
  BackendBadge,
  PageHeader,
} from "@/components/app/shared";

export const Route = createFileRoute("/_app/converter")({
  head: () => ({
    meta: [
      { title: "Language Converter — CodeMate AI" },
      {
        name: "description",
        content:
          "Translate a solution between Python, Java, C, C++, JavaScript and TypeScript with a change log and warnings.",
      },
      { property: "og:title", content: "Language Converter — CodeMate AI" },
      {
        property: "og:description",
        content: "Convert code across languages with an explained diff.",
      },
    ],
  }),
  component: ConverterPage,
});

function ConverterPage() {
  const initialPrefs = loadPreferences();
  const [sourceLanguage, setSourceLanguage] = useState<Language>(initialPrefs.preferredLanguage);
  const [targetLanguage, setTargetLanguage] = useState<Language>(
    initialPrefs.preferredLanguage === "java" ? "python" : "java",
  );
  const [optimizeWhileConverting, setOptimize] = useState(initialPrefs.autoOptimize);
  const [code, setCode] = useState(SAMPLE_CODE[initialPrefs.preferredLanguage]);
  const convert = useBackgroundTask<Awaited<ReturnType<typeof convertCode>>>("converter");
  const targetLanguages = LANGUAGES.filter((language) => language.id !== sourceLanguage);

  function runConversion() {
    if (!code.trim() || sourceLanguage === targetLanguage || convert.isPending) return;
    convert.run(() =>
      convertCode({ code, sourceLanguage, targetLanguage, optimizeWhileConverting }),
    );
  }

  function changeSourceLanguage(value: string) {
    const next = value as Language;
    setSourceLanguage(next);
    setCode(SAMPLE_CODE[next]);
    if (targetLanguage === next) {
      const nextTarget = LANGUAGES.find((language) => language.id !== next);
      if (nextTarget) setTargetLanguage(nextTarget.id);
    }
    convert.reset();
  }

  const targetLabel = LANGUAGES.find((language) => language.id === targetLanguage)?.label;

  const sourceRows = Math.max(7, Math.min(20, code.split("\n").length + 1));

  return (
    <div className="converter-page space-y-5">
      <PageHeader
        eyebrow="Code Intelligence"
        title="Language Converter"
        description="Translate a working solution across languages while preserving idioms and inspecting every structural change."
        actions={<BackendBadge />}
      />

      <Card>
        <CardContent className="converter-controls">
          <div className="converter-controls__field">
            <Label htmlFor="source-language" className="text-xs">
              Source language
            </Label>
            <Select value={sourceLanguage} onValueChange={changeSourceLanguage}>
              <SelectTrigger id="source-language" className="converter-select-trigger">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ArrowLeftRight className="converter-controls__swap size-4 text-muted-foreground" />
          <div className="converter-controls__field">
            <Label htmlFor="target-language" className="text-xs">
              Convert to
            </Label>
            <Select
              value={targetLanguage}
              onValueChange={(value) => {
                setTargetLanguage(value as Language);
                convert.reset();
              }}
            >
              <SelectTrigger id="target-language" className="converter-select-trigger">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {targetLanguages.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="converter-controls__optimize">
            <Switch id="optimize" checked={optimizeWhileConverting} onCheckedChange={setOptimize} />
            <Label htmlFor="optimize" className="text-xs font-medium">
              Optimize while converting
            </Label>
          </div>
          <Button
            className="converter-controls__submit"
            onClick={runConversion}
            disabled={convert.isPending || !code.trim() || sourceLanguage === targetLanguage}
          >
            {convert.isPending ? "Converting…" : "Convert"}
          </Button>
        </CardContent>
      </Card>

      {convert.isError ? (
        <InlineTaskFeedback
          state="error"
          message={convert.error?.message ?? "Conversion failed."}
          onRetry={code.trim() && sourceLanguage !== targetLanguage ? runConversion : undefined}
        />
      ) : null}

      <div className="converter-result-grid grid items-start gap-4 lg:grid-cols-2">
        <Card className="converter-panel min-w-0">
          <CardHeader className="converter-panel__header">
            <CardTitle className="font-display text-lg">Source</CardTitle>
          </CardHeader>
          <CardContent className="converter-panel__content">
            <Textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={sourceRows}
              wrap="off"
              spellCheck={false}
              className="converter-source-editor resize-y font-mono text-sm leading-6"
              aria-label="Source code"
            />
          </CardContent>
        </Card>

        <Card className="converter-panel min-w-0">
          <CardHeader className="converter-panel__header">
            <CardTitle className="font-display text-lg">Converted {targetLabel}</CardTitle>
            <CardDescription className="converter-summary">
              {convert.data ? convert.data.summary : "The translated result appears here."}
            </CardDescription>
          </CardHeader>
          <CardContent className="converter-panel__content space-y-3">
            {convert.isPending ? (
              <InlineTaskFeedback state="pending" label="Converting code…" />
            ) : convert.isSuccess ? (
              <InlineTaskFeedback state="success" label="Conversion complete" />
            ) : null}
            {!convert.data && !convert.isPending ? (
              <EmptyState
                title="Nothing converted yet"
                description="Choose a target language and run the conversion."
              />
            ) : null}
            {convert.data ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="font-code">
                    Time {convert.data.complexity.time}
                  </Badge>
                  <Badge variant="outline" className="font-code">
                    Space {convert.data.complexity.space}
                  </Badge>
                </div>
                <CodeBlock
                  code={convert.data.code}
                  label={targetLabel}
                  className="converter-code-block"
                />
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {convert.data ? (
        <div className="converter-detail-grid grid items-start gap-4 lg:grid-cols-2">
          <Card className="converter-panel min-w-0">
            <CardHeader className="converter-panel__header">
              <CardTitle className="font-display text-lg">What changed</CardTitle>
            </CardHeader>
            <CardContent className="converter-panel__content space-y-2">
              {convert.data.changes.map((change, i) => (
                <div
                  key={i}
                  className="converter-change rounded-lg border border-border/80 bg-muted/20 p-3"
                >
                  <Badge variant="secondary" className="font-code text-[10px] uppercase">
                    {change.category}
                  </Badge>
                  <p className="mt-2 break-words font-code text-sm leading-relaxed text-foreground">
                    {change.from} → {change.to}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {change.note}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="converter-panel min-w-0">
            <CardHeader className="converter-panel__header">
              <CardTitle className="font-display text-lg">Warnings</CardTitle>
            </CardHeader>
            <CardContent className="converter-panel__content space-y-2">
              {convert.data.warnings.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  No conversion warnings.
                </p>
              ) : (
                convert.data.warnings.map((warning, i) => (
                  <div
                    key={i}
                    className="flex gap-2.5 rounded-lg border border-warning/35 bg-warning/[0.06] p-3"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                    <p className="text-sm leading-relaxed text-muted-foreground">{warning}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
