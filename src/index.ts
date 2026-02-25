#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import * as z from "zod/v4";
import { loadConfig } from "./config.js";
import { SkillsMpApiError, SkillsMpClient } from "./skillsmp-client.js";

function toStructuredContent(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return { result: value };
}

function toSuccessResult(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(value, null, 2)
      }
    ],
    structuredContent: toStructuredContent(value)
  };
}

function toErrorResult(error: unknown) {
  if (error instanceof SkillsMpApiError) {
    const statusPart = error.status > 0 ? ` [HTTP ${error.status}]` : "";
    const codePart = error.code ? ` (${error.code})` : "";
    return {
      isError: true as const,
      content: [
        {
          type: "text" as const,
          text: `SkillsMP API error${statusPart}${codePart}: ${error.message}`
        }
      ]
    };
  }

  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true as const,
    content: [
      {
        type: "text" as const,
        text: `Unexpected error: ${message}`
      }
    ]
  };
}

function createServer(client: SkillsMpClient): McpServer {
  const server = new McpServer({
    name: "skillsmp-mcp-server",
    version: "0.1.0"
  });

  server.registerTool(
    "skillsmp_search",
    {
      description: "Search SkillsMP skills by keyword with optional pagination and sorting.",
      inputSchema: {
        q: z.string().min(1).describe("Search query text."),
        page: z.number().int().min(1).optional().describe("Results page number (default: 1)."),
        limit: z.number().int().min(1).max(100).optional().describe("Results per page, up to 100 (default: 20)."),
        sortBy: z.enum(["stars", "recent"]).optional().describe("Optional sorting mode.")
      }
    },
    async ({ q, page, limit, sortBy }) => {
      try {
        const result = await client.searchSkills({ q, page, limit, sortBy });
        return toSuccessResult(result);
      } catch (error) {
        return toErrorResult(error);
      }
    }
  );

  server.registerTool(
    "skillsmp_ai_search",
    {
      description: "Find SkillsMP skills with natural language via AI search.",
      inputSchema: {
        q: z.string().min(1).describe("Natural-language search request.")
      }
    },
    async ({ q }) => {
      try {
        const result = await client.aiSearchSkills({ q });
        return toSuccessResult(result);
      } catch (error) {
        return toErrorResult(error);
      }
    }
  );

  return server;
}

async function main(): Promise<void> {
  const config = loadConfig();
  const client = new SkillsMpClient(config);
  const server = createServer(client);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(`[skillsmp-mcp-server] ${message}`);
  process.exit(1);
});
