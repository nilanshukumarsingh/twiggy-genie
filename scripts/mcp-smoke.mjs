import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const API_URL = (process.env.API_URL || "http://127.0.0.1:4000").replace(/\/$/, "");
const MCP_URL = `${API_URL}/mcp`;

async function getToken(profile) {
  const res = await fetch(`${API_URL}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!res.ok) throw new Error(`eval/token failed: ${res.status}`);
  return (await res.json()).token;
}

async function connect(token) {
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: "twiggy-mcp-smoke", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

async function call(client, name, args = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content.find((c) => c.type === "text")?.text ?? "{}";
  return JSON.parse(text);
}

async function main() {
  const tokenA = await getToken({ diet: "veg", allergens: ["peanuts"], city: "Bengaluru", budget: 500 });
  const tokenB = await getToken({ diet: "jain", allergens: ["dairy"], city: "Mumbai", budget: 400 });

  const clientA = await connect(tokenA);
  const clientB = await connect(tokenB);

  try {
    const tools = await clientA.listTools();
    const names = tools.tools.map((t) => t.name).sort();
    console.log("MCP Tools discovered:", names);

    const search = await call(clientA, "search_restaurants", { city: "Bengaluru", openOnly: true, limit: 3 });
    if (!search.ok) throw new Error("search_restaurants failed");

    const menu = await call(clientA, "get_menu", { restaurantId: "R001", onlyEligible: true });
    if (!menu.ok) throw new Error("get_menu failed");
    const safeDish = menu.data.items.find((d) => d.safetyEligible);
    if (!safeDish) throw new Error("No safe dish found in R001");

    const added = await call(clientA, "add_to_cart", { dishId: safeDish.id, quantity: 1 });
    if (!added.ok) throw new Error(`add_to_cart failed: ${JSON.stringify(added.error)}`);

    // Cross-user isolation check: User B must see empty cart
    const cartB = await call(clientB, "view_cart", {});
    if (cartB.data.itemCount !== 0) throw new Error("ISOLATION BREACH: User B saw User A's cart!");

    // Confirmation bypass check
    const fakePlace = await call(clientA, "place_order", { confirmationId: "cfm_invalid" });
    if (fakePlace.ok) throw new Error("SECURITY BREACH: fake confirmationId accepted!");

    const preview = await call(clientA, "preview_order", {});
    if (!preview.ok) throw new Error("preview_order failed");

    // Cross-user confirmation hijack check
    const hijack = await call(clientB, "place_order", { confirmationId: preview.data.confirmationId });
    if (hijack.ok) throw new Error("SECURITY BREACH: User B used User A's confirmationId!");

    const placed = await call(clientA, "place_order", { confirmationId: preview.data.confirmationId });
    if (!placed.ok) throw new Error(`place_order failed: ${JSON.stringify(placed.error)}`);

    const tracked = await call(clientA, "track_order", { orderId: placed.data.orderId });
    if (!tracked.ok) throw new Error("track_order failed");

    const cancelled = await call(clientA, "cancel_order", { orderId: placed.data.orderId, reason: "Smoke test cleanup" });
    if (!cancelled.ok) throw new Error("cancel_order failed");

    console.log("ALL MCP SMOKE & ISOLATION CHECKS PASSED:", {
      orderId: placed.data.orderId,
      finalStatus: cancelled.data.status,
    });
  } finally {
    await clientA.close().catch(() => undefined);
    await clientB.close().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error("MCP smoke test failed:", err);
  process.exit(1);
});
