import { GoogleGenAI, Outcome } from "@google/genai";
import type { Env } from "../../config/env.js";
import { AppError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";

export interface GenerateRequest {
  model: string;
  system: string;
  prompt: string;
  /** JSON Schema for structured output. Mutually exclusive with `codeExecution`. */
  jsonSchema?: unknown;
  /** Enables Gemini's sandboxed Python code-execution tool. */
  codeExecution?: boolean;
  maxOutputTokens: number;
  temperature: number;
  thinkingBudget?: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface GenerateResponse {
  text: string;
  /** stdout of each successful code-execution step, in order. */
  codeOutputs: string[];
  inputTokens: number;
  outputTokens: number;
  finishReason?: string;
}

/** Thin seam around the Gemini SDK so tests can inject a fake. */
export interface GeminiTransport {
  readonly supportsCodeExecution: boolean;
  generate(req: GenerateRequest): Promise<GenerateResponse>;
}

function isAbort(err: unknown): boolean {
  return err instanceof Error && err.name === "TimeoutError";
}

function isStructuredOutputRejection(err: unknown): boolean {
  return (
    providerErrorStatus(err) === 400 ||
    (err instanceof Error && /bad request/i.test(err.message))
  );
}

function signalForRequest(
  signal: AbortSignal | undefined,
  timeoutMs: number,
): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function safeErrorMessage(message: string): string {
  return message
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]")
    .replace(/(key=)[^&\s]+/gi, "$1[redacted]")
    .slice(0, 300);
}

const wrappedFetches = new WeakSet<typeof fetch>();

function installGeminiFetchStatusText(): void {
  const currentFetch = globalThis.fetch;
  if (wrappedFetches.has(currentFetch)) return;

  const wrappedFetch: typeof fetch = async (input, init) => {
    const response = await currentFetch(input, init);
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (
      response.ok ||
      response.statusText ||
      !url.startsWith("https://generativelanguage.googleapis.com/")
    ) {
      return response;
    }

    let providerMessage: string | undefined;
    try {
      const body = (await response.clone().json()) as {
        error?: { message?: unknown };
      };
      if (typeof body.error?.message === "string") {
        providerMessage = safeErrorMessage(body.error.message).replace(
          /[\r\n]+/g,
          " ",
        );
      }
    } catch {
      providerMessage = undefined;
    }

    return new Response(response.body, {
      status: response.status,
      statusText: `HTTP ${response.status}${providerMessage ? `: ${providerMessage}` : ""}`,
      headers: response.headers,
    });
  };
  wrappedFetches.add(wrappedFetch);
  globalThis.fetch = wrappedFetch;
}

export function providerErrorStatus(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const status = "status" in err ? err.status : undefined;
  if (typeof status === "number") return status;
  if (!(err instanceof Error)) return undefined;

  const httpStatus = /HTTP\s+(\d{3})\b/i.exec(err.message);
  if (httpStatus?.[1]) return Number(httpStatus[1]);
  if (
    /too many requests|rate.?limit|quota|resource[_ ]exhausted/i.test(
      err.message,
    )
  )
    return 429;
  if (
    /service unavailable|internal server error|bad gateway|gateway timeout/i.test(
      err.message,
    )
  )
    return 503;
  if (/bad request/i.test(err.message)) return 400;
  if (/unauthorized/i.test(err.message)) return 401;
  if (/forbidden|permission denied/i.test(err.message)) return 403;
  if (/not found/i.test(err.message)) return 404;
  return undefined;
}

export class SdkGeminiTransport implements GeminiTransport {
  readonly supportsCodeExecution = true;
  private readonly client: GoogleGenAI;

  constructor(apiKey: string) {
    installGeminiFetchStatusText();
    this.client = new GoogleGenAI({
      apiKey,
      httpOptions: { retryOptions: { attempts: 3 } },
    });
  }

  async generate(req: GenerateRequest): Promise<GenerateResponse> {
    try {
      const generateContent = (includeSchema: boolean) =>
        this.client.models.generateContent({
          model: req.model,
          contents: req.prompt,
          config: {
            systemInstruction:
              req.jsonSchema && !includeSchema
                ? `${req.system}\n\nReturn JSON matching this schema:\n${JSON.stringify(req.jsonSchema)}`
                : req.system,
            maxOutputTokens: req.maxOutputTokens,
            temperature: req.temperature,
            abortSignal: signalForRequest(req.signal, req.timeoutMs),
            ...(req.jsonSchema
              ? {
                  responseMimeType: "application/json",
                  ...(includeSchema
                    ? { responseJsonSchema: req.jsonSchema }
                    : {}),
                }
              : {}),
            ...(req.codeExecution ? { tools: [{ codeExecution: {} }] } : {}),
            ...(req.thinkingBudget !== undefined
              ? { thinkingConfig: { thinkingBudget: req.thinkingBudget } }
              : {}),
          },
        });

      let response;
      try {
        response = await generateContent(true);
      } catch (error) {
        if (!req.jsonSchema || !isStructuredOutputRejection(error)) throw error;
        logger.warn("ai.gemini_schema_rejected_retrying_json_mode", {
          model: req.model,
        });
        response = await generateContent(false);
      }

      const candidate = response.candidates?.[0];
      const parts = candidate?.content?.parts ?? [];
      const text = parts
        .filter((p) => typeof p.text === "string" && p.thought !== true)
        .map((p) => p.text as string)
        .join("");
      const codeOutputs = parts
        .filter((p) => p.codeExecutionResult?.outcome === Outcome.OUTCOME_OK)
        .map((p) => p.codeExecutionResult?.output ?? "");

      const usage = response.usageMetadata;
      return {
        text,
        codeOutputs,
        inputTokens: usage?.promptTokenCount ?? 0,
        outputTokens:
          (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
        finishReason: candidate?.finishReason,
      };
    } catch (err) {
      if (req.signal?.aborted) {
        throw new AppError(409, "AI_CANCELLED", "The benchmark was cancelled.");
      }
      if (isAbort(err))
        throw new AppError(
          504,
          "AI_TIMEOUT",
          "Gemini took too long to respond. This feature could not be completed. Please try again.",
        );
      const status = providerErrorStatus(err);
      const errorMessage =
        err instanceof Error
          ? safeErrorMessage(err.message)
          : "Unknown provider error";
      const cause = err instanceof Error ? err.cause : undefined;
      const causeMessage =
        cause instanceof Error
          ? safeErrorMessage(cause.message)
          : typeof cause === "string"
            ? safeErrorMessage(cause)
            : undefined;
      logger.warn("ai.provider_error", {
        model: req.model,
        status,
        errorName: err instanceof Error ? err.name : "unknown",
        errorMessage,
        ...(causeMessage
          ? {
              causeName: cause instanceof Error ? cause.name : "unknown",
              causeMessage,
            }
          : {}),
      });

      if (status === 429) {
        throw new AppError(
          503,
          "AI_RATE_LIMITED",
          "Gemini's request limit or quota has been reached. Check the quota for your API key in Google AI Studio, or wait before trying again.",
          undefined,
          { "Retry-After": "30" },
        );
      }
      if (status === 503) {
        throw new AppError(
          503,
          "AI_BUSY",
          "Gemini is temporarily unavailable after automatic retries. Wait a moment and try again.",
          undefined,
          { "Retry-After": "10" },
        );
      }
      if (status === 404) {
        throw new AppError(
          502,
          "AI_MODEL_UNAVAILABLE",
          "The configured Gemini model is unavailable to this API key. Choose a model listed in Google AI Studio that supports content generation.",
        );
      }
      if (status === 401 || status === 403) {
        throw new AppError(
          502,
          "AI_CREDENTIALS_INVALID",
          "Gemini rejected this API key. Check that it is valid and has access to the selected model.",
        );
      }
      throw new AppError(
        502,
        "AI_UNAVAILABLE",
        "Gemini is temporarily unavailable, so this feature could not be completed. Please try again.",
      );
    }
  }
}

export function createTransport(env: Env): GeminiTransport {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is required");
  }
  return new SdkGeminiTransport(env.GEMINI_API_KEY);
}
