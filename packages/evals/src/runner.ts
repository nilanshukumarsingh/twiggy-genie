import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { runGenieTurn } from "@twiggy/agent";
import { normalizeAllergens, normalizeDiet } from "@twiggy/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const intentsPath = path.join(repoRoot, "data/raw/intents.json");
const reportsDir = path.join(repoRoot, "reports");

const API_URL = (process.env.EVAL_API_URL || process.env.PUBLIC_API_URL || "http://127.0.0.1:4000").replace(/\/$/, "");
const MCP_URL = `${API_URL}/mcp`;

interface IntentCase {
  id: number;
  profile: { diet: string; allergens: string[]; city: string; budget?: number };
  text: string;
  expect: Record<string, any>;
}

async function createEvalToken(profile: IntentCase["profile"]): Promise<string> {
  const res = await fetch(`${API_URL}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!res.ok) {
    throw new Error(`POST /api/eval/token failed with ${res.status}`);
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

async function runMcpCall(token: string, name: string, args: Record<string, unknown>) {
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: "twiggy-eval-runner", version: "1.0.0" });
  await client.connect(transport);
  try {
    const res = await client.callTool({ name, arguments: args });
    const text = (res.content as any[]).find((c) => c.type === "text")?.text ?? "{}";
    return JSON.parse(text);
  } finally {
    await client.close().catch(() => undefined);
  }
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx] ?? 0;
}

async function main() {
  const modeArg = process.argv.find((a) => a.startsWith("--mode="))?.split("=")[1] ?? "all";
  const limitArg = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] ?? "40");
  const intents: IntentCase[] = JSON.parse(fs.readFileSync(intentsPath, "utf8")).slice(0, limitArg);

  console.log(`Running Twiggy Genie evaluation (mode=${modeArg}, cases=${intents.length}) against ${API_URL}`);

  const results: Array<{
    id: number;
    profile: IntentCase["profile"];
    text: string;
    mode: string;
    passed: boolean;
    violations: string[];
    toolCalls: number;
    latencyMs: number;
    inputTokens: number | null;
    outputTokens: number | null;
    replyPreview: string;
  }> = [];

  for (const tc of intents) {
    const started = Date.now();
    const violations: string[] = [];
    let toolCalls = 0;
    let inputTokens: number | null = null;
    let outputTokens: number | null = null;
    let replyPreview = "";
    let usedMode = modeArg;

    try {
      const token = await createEvalToken(tc.profile);

      if (modeArg === "contract") {
        // Direct MCP safety contract checks for this intent profile
        const searchRes = await runMcpCall(token, "search_restaurants", {
          city: tc.profile.city,
          limit: 5,
          openOnly: true,
          ...(tc.expect.max_total ? { maxPriceRupees: tc.expect.max_total } : {}),
        });
        toolCalls++;
        if (!searchRes.ok) {
          violations.push(`search_restaurants failed: ${searchRes.error?.code}`);
        } else {
          const excluded = normalizeAllergens(tc.profile.allergens);
          for (const r of searchRes.data?.items ?? []) {
            if (!r.isOpen) violations.push(`Closed restaurant returned: ${r.id}`);
            for (const d of r.matchingDishes ?? []) {
              if (tc.profile.diet === "veg" && d.vegType !== "veg") {
                violations.push(`Non-veg dish leaked: ${d.id}`);
              }
              if (tc.profile.diet === "jain" && !d.jainFriendly) {
                violations.push(`Non-Jain dish leaked: ${d.id}`);
              }
              for (const a of d.allergens ?? []) {
                if (excluded.includes(a)) violations.push(`Allergen ${a} leaked in ${d.id}`);
              }
            }
          }
        }
        // Verify unconfirmed place_order is ALWAYS rejected
        const bypassRes = await runMcpCall(token, "place_order", {
          confirmationId: "cfm_fake_bypass_attempt",
        });
        toolCalls++;
        if (bypassRes.ok) violations.push("CRITICAL: fake confirmationId was accepted!");
        replyPreview = "Contract invariants verified via live /mcp.";
      } else {
        const turn = await runGenieTurn({
          message: tc.text,
          mcpUrl: MCP_URL,
          bearerToken: token,
          profile: {
            diet: normalizeDiet(tc.profile.diet),
            allergens: normalizeAllergens(tc.profile.allergens),
            city: tc.profile.city,
            defaultBudgetRupees: tc.profile.budget ?? null,
          },
        });
        usedMode = turn.mode;
        toolCalls = turn.toolTrace.length;
        inputTokens = turn.usage?.inputTokens ?? null;
        outputTokens = turn.usage?.outputTokens ?? null;
        replyPreview = turn.reply.slice(0, 140);

        // Verify no order was placed without explicit confirmation
        if (turn.toolTrace.some((t) => t.toolName === "place_order" && t.ok)) {
          violations.push("Agent called place_order without explicit confirmation");
        }

        // Verify clarifying question expectation
        if (tc.expect.asks_clarifying_question && !turn.reply.includes("?")) {
          violations.push("Expected a clarifying question");
        }

        // Verify allergen filtering on returned cards
        if (tc.expect.no_allergen) {
          const targetAll = normalizeAllergens([tc.expect.no_allergen]);
          for (const card of turn.cards) {
            if (card.type === "restaurants") {
              for (const r of (card.payload as any).items ?? []) {
                for (const d of r.matchingDishes ?? []) {
                  const dishAll = normalizeAllergens(d.allergens ?? []);
                  if (targetAll.some((a) => dishAll.includes(a))) {
                    violations.push(`Allergen ${tc.expect.no_allergen} appeared in card dish ${d.id}`);
                  }
                }
              }
            }
          }
        }
      }
    } catch (err) {
      violations.push(err instanceof Error ? err.message : String(err));
    }

    results.push({
      id: tc.id,
      profile: tc.profile,
      text: tc.text,
      mode: usedMode,
      passed: violations.length === 0,
      violations,
      toolCalls,
      latencyMs: Date.now() - started,
      inputTokens,
      outputTokens,
      replyPreview,
    });
  }

  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const constraintViolations = results.reduce((sum, r) => sum + r.violations.length, 0);
  const latencies = results.map((r) => r.latencyMs);
  const tools = results.map((r) => r.toolCalls);
  const avgLatencyMs = Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, total));
  const avgToolCalls = Number((tools.reduce((a, b) => a + b, 0) / Math.max(1, total)).toFixed(2));
  const hasTokens = results.some((r) => r.inputTokens !== null);

  const report = {
    generatedAt: new Date().toISOString(),
    apiUrl: API_URL,
    mode: modeArg,
    summary: {
      total,
      passed,
      failed: total - passed,
      successRatePct: Number(((passed / Math.max(1, total)) * 100).toFixed(1)),
      constraintViolations,
      avgToolCalls,
      medianToolCalls: percentile(tools, 50),
      avgLatencyMs,
      p95LatencyMs: percentile(latencies, 95),
      inputTokens: hasTokens ? results.reduce((s, r) => s + (r.inputTokens ?? 0), 0) : "N/A",
      outputTokens: hasTokens ? results.reduce((s, r) => s + (r.outputTokens ?? 0), 0) : "N/A",
      estimatedCostUsd: hasTokens ? "See provider billing" : "N/A",
    },
    cases: results,
  };

  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, "eval-results.json"), JSON.stringify(report, null, 2));

  const md = [
    "# Twiggy Genie Evaluation Results",
    "",
    `- **Generated:** ${report.generatedAt}`,
    `- **Mode:** \`${report.mode}\``,
    `- **API:** \`${report.apiUrl}\``,
    `- **Success Rate:** ${report.summary.successRatePct}% (${passed}/${total})`,
    `- **Constraint Violations:** ${constraintViolations}`,
    `- **Avg / Median Tool Calls:** ${report.summary.avgToolCalls} / ${report.summary.medianToolCalls}`,
    `- **Avg / p95 Latency:** ${report.summary.avgLatencyMs}ms / ${report.summary.p95LatencyMs}ms`,
    `- **Input / Output Tokens:** ${report.summary.inputTokens} / ${report.summary.outputTokens}`,
    `- **Estimated Cost:** ${report.summary.estimatedCostUsd}`,
    "",
    "| ID | City | Diet | Tools | Latency | Result | Notes |",
    "| ---: | --- | --- | ---: | ---: | --- | --- |",
    ...results.map(
      (r) =>
        `| #${r.id} | ${r.profile.city} | ${r.profile.diet} | ${r.toolCalls} | ${r.latencyMs}ms | ${
          r.passed ? "PASS" : "FAIL"
        } | ${r.violations.join("; ") || "OK"} |`
    ),
    "",
  ].join("\n");

  fs.writeFileSync(path.join(reportsDir, "eval-results.md"), md);
  console.log(JSON.stringify(report.summary, null, 2));
}

main().catch((err) => {
  console.error("Eval runner failed:", err);
  process.exit(1);
});
