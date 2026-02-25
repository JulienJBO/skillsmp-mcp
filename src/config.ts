export interface SkillsMpServerConfig {
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
  userAgent: string;
}

const DEFAULT_BASE_URL = "https://skillsmp.com/api/v1";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_USER_AGENT = "skillsmp-mcp-server/0.1.0";

function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("SKILLSMP_BASE_URL cannot be empty.");
  }

  return trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
}

function parsePositiveInt(value: string | undefined, fallback: number, envName: string): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${envName} must be a positive integer.`);
  }

  return parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): SkillsMpServerConfig {
  const apiKey = env.SKILLSMP_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("SKILLSMP_API_KEY is required.");
  }

  return {
    apiKey,
    baseUrl: normalizeBaseUrl(env.SKILLSMP_BASE_URL ?? DEFAULT_BASE_URL),
    timeoutMs: parsePositiveInt(env.SKILLSMP_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, "SKILLSMP_TIMEOUT_MS"),
    userAgent: env.SKILLSMP_USER_AGENT?.trim() || DEFAULT_USER_AGENT
  };
}
