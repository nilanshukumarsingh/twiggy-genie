import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export interface McpToolTraceEntry {
  toolName: string;
  statusLabel: string;
  input: Record<string, unknown>;
  outputSummary: string;
  ok: boolean;
  errorCode?: string;
  durationMs: number;
}

const TOOL_STATUS_LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Checking menu",
  add_to_cart: "Updating cart",
  view_cart: "Checking cart & safety",
  preview_order: "Preparing order preview",
  place_order: "Placing order",
  track_order: "Tracking delivery",
  cancel_order: "Cancelling order",
};

export interface McpSession {
  callTool: (
    toolName: string,
    args: Record<string, unknown>
  ) => Promise<{ ok: boolean; data?: any; error?: { code: string; message: string; details?: any } }>;
  getTrace: () => McpToolTraceEntry[];
  close: () => Promise<void>;
}

export async function createMcpClientSession(params: {
  mcpUrl: string;
  bearerToken: string;
}): Promise<McpSession> {
  const trace: McpToolTraceEntry[] = [];
  const transport = new StreamableHTTPClientTransport(new URL(params.mcpUrl), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${params.bearerToken}`,
      },
    },
  });

  const client = new Client({
    name: "twiggy-genie-agent",
    version: "1.0.0",
  });

  await client.connect(transport);

  return {
    async callTool(toolName, args) {
      const started = Date.now();
      try {
        const res = await client.callTool({
          name: toolName,
          arguments: args,
        });
        const durationMs = Date.now() - started;
        const textBlock = Array.isArray(res.content)
          ? res.content.find((c: any) => c.type === "text")
          : undefined;
        const parsed = textBlock?.text ? JSON.parse(textBlock.text) : { ok: !res.isError };

        const ok = Boolean(parsed?.ok) && !res.isError;
        trace.push({
          toolName,
          statusLabel: TOOL_STATUS_LABELS[toolName] ?? toolName,
          input: sanitizeForTrace(args),
          outputSummary: ok
            ? summarizeOutput(toolName, parsed?.data)
            : `${parsed?.error?.code ?? "ERROR"}: ${parsed?.error?.message ?? "Tool failed"}`,
          ok,
          ...(ok ? {} : { errorCode: parsed?.error?.code }),
          durationMs,
        });

        return ok
          ? { ok: true, data: parsed.data }
          : {
              ok: false,
              error: parsed?.error ?? {
                code: "INTERNAL_ERROR",
                message: "Tool execution failed.",
              },
            };
      } catch (err) {
        const durationMs = Date.now() - started;
        const message = err instanceof Error ? err.message : "MCP transport error";
        trace.push({
          toolName,
          statusLabel: TOOL_STATUS_LABELS[toolName] ?? toolName,
          input: sanitizeForTrace(args),
          outputSummary: message,
          ok: false,
          errorCode: "TRANSPORT_ERROR",
          durationMs,
        });
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message },
        };
      }
    },
    getTrace: () => trace,
    async close() {
      await client.close().catch(() => undefined);
    },
  };
}

function sanitizeForTrace(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (/token|password|secret|authorization/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

function summarizeOutput(toolName: string, data: any): string {
  if (!data) return "Completed";
  switch (toolName) {
    case "search_restaurants":
      return `Found ${data.total ?? data.items?.length ?? 0} matching restaurants`;
    case "get_menu":
      return `Loaded ${data.items?.length ?? 0} dishes from ${data.restaurant?.name ?? "restaurant"}`;
    case "add_to_cart":
      return `Cart updated: ${data.itemCount ?? 0} item(s), total INR ${data.totalRupees ?? 0}`;
    case "view_cart":
      return data.itemCount > 0
        ? `${data.itemCount} item(s), total INR ${data.totalRupees ?? 0}`
        : "Cart is empty";
    case "preview_order":
      return `Preview ready (${data.confirmationId?.slice(0, 12)}…), total INR ${data.totalRupees ?? 0}`;
    case "place_order":
      return `Order ${data.orderId} placed (${data.status})`;
    case "track_order":
      return `Order ${data.id}: ${data.status}`;
    case "cancel_order":
      return `Order ${data.id} cancelled`;
    default:
      return "Completed";
  }
}
