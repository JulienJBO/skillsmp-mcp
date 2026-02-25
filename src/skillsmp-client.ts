import type { SkillsMpServerConfig } from "./config.js";

export interface SearchSkillsParams {
  q: string;
  page?: number;
  limit?: number;
  sortBy?: "stars" | "recent";
}

export interface AiSearchSkillsParams {
  q: string;
}

export class SkillsMpApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "SkillsMpApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export class SkillsMpClient {
  constructor(private readonly config: SkillsMpServerConfig) {}

  searchSkills(params: SearchSkillsParams): Promise<unknown> {
    return this.get("/skills/search", {
      q: params.q,
      page: params.page,
      limit: params.limit,
      sortBy: params.sortBy
    });
  }

  aiSearchSkills(params: AiSearchSkillsParams): Promise<unknown> {
    return this.get("/skills/ai-search", {
      q: params.q
    });
  }

  private async get(path: string, query: Record<string, string | number | undefined>): Promise<unknown> {
    const url = new URL(`${this.config.baseUrl}${path}`);

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(url, {
        method: "GET",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
          "User-Agent": this.config.userAgent
        }
      });

      const rawBody = await response.text();
      const parsedBody = safeJsonParse(rawBody);

      if (!response.ok) {
        const errorMessage =
          asOptionalString((parsedBody as { error?: { message?: unknown } } | undefined)?.error?.message) ??
          `SkillsMP API request failed with status ${response.status}.`;
        const errorCode = asOptionalString((parsedBody as { error?: { code?: unknown } } | undefined)?.error?.code);
        throw new SkillsMpApiError(errorMessage, response.status, errorCode, parsedBody ?? rawBody);
      }

      if (parsedBody === undefined) {
        throw new SkillsMpApiError("SkillsMP API returned an invalid JSON response.", response.status, undefined, rawBody);
      }

      return parsedBody;
    } catch (error) {
      if (error instanceof SkillsMpApiError) {
        throw error;
      }

      if (error instanceof Error && error.name === "AbortError") {
        throw new SkillsMpApiError(`SkillsMP request timed out after ${this.config.timeoutMs}ms.`, 408);
      }

      const message = error instanceof Error ? error.message : "Unknown network error";
      throw new SkillsMpApiError(`Unable to reach SkillsMP API: ${message}`, 0);
    } finally {
      clearTimeout(timeout);
    }
  }
}
