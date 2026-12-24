import { generateText, tool } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { createMcpClientSession, type McpSession } from "./mcp-client.js";
import {
  GENIE_SYSTEM_PROMPT,
  type AgentConversationState,
  type AgentProfileContext,
  type GenieCard,
  type GenieReply,
} from "./types.js";

const NUMBER_WORDS: Record<string, number> = {
  one: 1, ek: 1,
  two: 2, do: 2,
  three: 3, teen: 3,
  four: 4, char: 4,
  five: 5, paanch: 5,
  ten: 10, das: 10,
};

function parseQuantity(text: string): number | undefined {
  const lower = text.toLowerCase();
  const digitMatch = lower.match(/\b(\d+)\s*(x|plates?|bowls?|biryanis?|dosas?|items?|qty|quantity)?\b/);
  if (digitMatch) {
    const n = Number(digitMatch[1]);
    // Avoid matching prices like "under 300" or "within 30" or "4 star"
    const before = lower.slice(Math.max(0, (digitMatch.index ?? 0) - 12), digitMatch.index ?? 0);
    const after = lower.slice((digitMatch.index ?? 0) + digitMatch[0].length, (digitMatch.index ?? 0) + digitMatch[0].length + 10);
    if (!/(under|below|within|above|over|rs|inr|₹|andar)/.test(before) && !/(min|star|rupee|rs|inr)/.test(after)) {
      if (n >= 1 && n <= 25) return n;
    }
  }
  for (const [word, val] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`\\b(for\\s+${word}|${word}\\s+(quantity|qty|biryani|paneer|dosa|plates?)|make\\s+it\\s+${word}|${word}\\s+kar\\s+do)\\b`, "i").test(lower)) {
      return val;
    }
  }
  return undefined;
}

function parseMaxPrice(text: string): number | undefined {
  const m =
    text.match(/(?:under|below|within|budget|max|less than)\s*(?:rs\.?|inr|₹)?\s*(\d{2,5})/i) ??
    text.match(/(\d{2,5})\s*(?:ke\s+andar|rupees?|rs\.?|inr)/i);
  return m ? Number(m[1]) : undefined;
}

function parseMaxEta(text: string): number | undefined {
  const m = text.match(/(?:within|in|under)\s*(\d{1,3})\s*(?:min|mins|minutes)/i);
  return m ? Number(m[1]) : undefined;
}

function parseMinRating(text: string): number | undefined {
  const m = text.match(/(\d(?:\.\d)?)\s*(?:\+|plus|or above)?\s*-?\s*star/i);
  return m ? Number(m[1]) : undefined;
}

function parseCuisine(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes("chinese") || lower.includes("noodle") || lower.includes("fried rice")) return "Chinese";
  if (lower.includes("south indian") || lower.includes("dosa") || lower.includes("idli")) return "South Indian";
  if (lower.includes("north indian") || lower.includes("paneer") || lower.includes("butter masala")) return "North Indian";
  if (lower.includes("biryani")) return "Biryani";
  if (lower.includes("dessert") || lower.includes("sweet") || lower.includes("gulab") || lower.includes("ice cream")) return "Desserts";
  if (lower.includes("seafood") || lower.includes("prawn") || lower.includes("fish")) return "Seafood";
  if (lower.includes("street food") || lower.includes("chaat")) return "Street Food";
  if (lower.includes("healthy") || lower.includes("salad") || lower.includes("bowl")) return "Healthy";
  return undefined;
}

function isExplicitConfirmation(text: string): boolean {
  const t = text.trim().toLowerCase();
  return /\b(yes,?\s*confirm|confirm(\s+my)?\s+order|place(\s+my)?\s+order|go\s+ahead\s+and\s+order|haan,?\s*confirm|order\s+confirm\s+kar\s+do|approve\s+high[\s-]?value)\b/i.test(t);
}

function isCancelRequest(text: string): boolean {
  return /\b(cancel(\s+my)?\s+order|order\s+cancel)\b/i.test(text);
}

function isTrackRequest(text: string): boolean {
  return /\b(where\s+is\s+my\s+food|track(\s+my)?\s+order|order\s+status|mera\s+order\s+kaha)\b/i.test(text);
}

function isViewCartRequest(text: string): boolean {
  return /\b(what'?s\s+in\s+my\s+cart|show(\s+my)?\s+cart|view\s+cart|my\s+cart|cart\s+dikhao)\b/i.test(text);
}

function isVagueGreetingOrAmbiguous(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (/^(hi|hello|hey|namaste|sup|help|something\s+nice|anything\s+good|kuch\s+bhi|kuch\s+accha)[.!?]*$/i.test(t)) {
    return true;
  }
  return false;
}

async function runDeterministicMcpRouter(params: {
  message: string;
  mcp: McpSession;
  profile: AgentProfileContext;
  state: AgentConversationState;
}): Promise<{ reply: string; cards: GenieCard[]; state: AgentConversationState }> {
  const { message, mcp, profile } = params;
  const lower = message.toLowerCase().trim();
  const nextState: AgentConversationState = { ...params.state };
  const cards: GenieCard[] = [];

  // 1. View cart
  if (isViewCartRequest(message)) {
    const res = await mcp.callTool("view_cart", {});
    if (!res.ok) {
      return { reply: res.error?.message ?? "Unable to load your cart.", cards, state: nextState };
    }
    cards.push({ type: "cart", payload: res.data });
    if (res.data.itemCount === 0) {
      return { reply: "Your cart is currently empty. Tell me what you're craving and I'll find safe options!", cards, state: nextState };
    }
    return {
      reply: `You have ${res.data.itemCount} item(s) from **${res.data.restaurant?.name}** totaling **₹${res.data.totalRupees}** (ETA ~${res.data.etaMinutes} min).`,
      cards,
      state: nextState,
    };
  }

  // 2. Track order
  if (isTrackRequest(message)) {
    const idMatch = message.match(/\b(c[a-z0-9]{15,})\b/i);
    const orderId = idMatch?.[1] ?? nextState.lastOrderId;
    if (!orderId) {
      return { reply: "Which order would you like me to track? Please share the order ID or place an order first.", cards, state: nextState };
    }
    const res = await mcp.callTool("track_order", { orderId });
    if (!res.ok) {
      return { reply: res.error?.message ?? "I couldn't find that order.", cards, state: nextState };
    }
    nextState.lastOrderId = res.data.id;
    cards.push({ type: "order", payload: res.data });
    return {
      reply: `Your simulated order from **${res.data.restaurant?.name}** is currently **${res.data.status}** (ETA ~${res.data.etaMinutes} min).`,
      cards,
      state: nextState,
    };
  }

  // 3. Cancel order
  if (isCancelRequest(message)) {
    const orderId = nextState.lastOrderId;
    if (!orderId) {
      return { reply: "I don't see an active order in this chat. Which order ID should I cancel?", cards, state: nextState };
    }
    const res = await mcp.callTool("cancel_order", { orderId, reason: "Requested via Genie chat" });
    if (!res.ok) {
      return { reply: res.error?.message ?? "Unable to cancel that order.", cards, state: nextState };
    }
    cards.push({ type: "order", payload: res.data });
    return { reply: `Order **${res.data.id}** has been cancelled.`, cards, state: nextState };
  }

  // 4. Explicit order confirmation
  if (isExplicitConfirmation(message)) {
    if (!nextState.pendingConfirmation) {
      const cartRes = await mcp.callTool("view_cart", {});
      if (!cartRes.ok || cartRes.data.itemCount === 0) {
        return {
          reply: "Your cart is empty, so there is nothing to confirm yet. Pick a dish first!",
          cards,
          state: nextState,
        };
      }
      const prevRes = await mcp.callTool("preview_order", {});
      if (!prevRes.ok) {
        return { reply: prevRes.error?.message ?? "Unable to prepare order preview.", cards, state: nextState };
      }
      nextState.pendingConfirmation = {
        confirmationId: prevRes.data.confirmationId,
        totalRupees: prevRes.data.totalRupees,
        etaMinutes: prevRes.data.etaMinutes,
        restaurantName: prevRes.data.restaurant.name,
        requiresHighValueApproval: prevRes.data.requiresHighValueApproval,
        expiresAt: prevRes.data.expiresAt,
        cartVersion: prevRes.data.cartVersion,
      };
      cards.push({ type: "preview", payload: prevRes.data });
      return {
        reply: `Before I place your simulated order from **${prevRes.data.restaurant.name}** totaling **₹${prevRes.data.totalRupees}** (ETA ~${prevRes.data.etaMinutes} min), please confirm this preview.`,
        cards,
        state: nextState,
      };
    }

    const placed = await mcp.callTool("place_order", {
      confirmationId: nextState.pendingConfirmation.confirmationId,
    });
    if (!placed.ok) {
      return {
        reply: placed.error?.code === "HIGH_VALUE_APPROVAL_REQUIRED"
          ? `This order totals **₹${nextState.pendingConfirmation.totalRupees}**, which exceeds ₹2,000. Please use the explicit high-value approval button on the preview card first.`
          : `Could not place order: ${placed.error?.message ?? "Confirmation invalid or expired."}`,
        cards,
        state: nextState,
      };
    }
    nextState.lastOrderId = placed.data.orderId;
    nextState.pendingConfirmation = undefined;
    cards.push({ type: "order", payload: placed.data });
    return {
      reply: `Your simulated order from **${placed.data.restaurantName}** is **PLACED**! Order ID: \`${placed.data.orderId}\`, Total: **₹${placed.data.totalRupees}**, ETA: ~${placed.data.etaMinutes} min.`,
      cards,
      state: nextState,
    };
  }

  // 5. Vague / ambiguous single-turn request
  if (isVagueGreetingOrAmbiguous(message)) {
    nextState.pendingClarification = "cuisine_and_budget";
    return {
      reply: `I'd love to help find something safe for your **${profile.diet}** profile in **${profile.city}**. What cuisine or budget (for example, "spicy veg under ₹300") are you in the mood for?`,
      cards,
      state: nextState,
    };
  }

  // 6. Quantity modification ("make it two", "do quantity kar do")
  if (/\b(make\s+it|do\s+quantity|quantity\s+kar\s+do)\b/i.test(lower)) {
    const qty = parseQuantity(lower) ?? 2;
    const cartRes = await mcp.callTool("view_cart", {});
    if (cartRes.ok && cartRes.data.items?.length > 0) {
      const target = cartRes.data.items[cartRes.data.items.length - 1];
      const upd = await mcp.callTool("add_to_cart", {
        dishId: target.dishId,
        quantity: qty,
        setQuantity: true,
      });
      if (!upd.ok) {
        return { reply: upd.error?.message ?? "Unable to update quantity.", cards, state: nextState };
      }
      nextState.pendingConfirmation = undefined; // Invalidate prior confirmation on cart change
      cards.push({ type: "cart", payload: upd.data });
      return {
        reply: `Updated **${target.name}** to quantity **${qty}**. New total: **₹${upd.data.totalRupees}**${upd.data.requiresHighValueApproval ? " (high-value approval required since total > ₹2,000)" : ""}.`,
        cards,
        state: nextState,
      };
    }
    if (nextState.lastDishes && nextState.lastDishes.length > 0) {
      const dish = nextState.lastDishes[0]!;
      const addRes = await mcp.callTool("add_to_cart", { dishId: dish.id, quantity: qty });
      if (!addRes.ok) {
        return { reply: addRes.error?.message ?? "Unable to add dish.", cards, state: nextState };
      }
      cards.push({ type: "cart", payload: addRes.data });
      return {
        reply: `Added **${qty} × ${dish.name}** to your cart. Total: **₹${addRes.data.totalRupees}**.`,
        cards,
        state: nextState,
      };
    }
    return {
      reply: "Which dish would you like me to make two of? Tell me a dish or cuisine and I'll add it first.",
      cards,
      state: nextState,
    };
  }

  // 7. Allergen conflict warning check when user explicitly asks for a dish matching their allergy
  const explicitAllergenMention = profile.allergens.find((a) => {
    if (a === "shellfish" && /\b(prawn|prawns|shrimp|crab|lobster|shellfish)\b/i.test(lower)) return true;
    if (a === "egg" && /\b(egg|eggs|omelette|anda)\b/i.test(lower)) return true;
    if (a === "peanut" && /\b(peanut|peanuts|groundnut)\b/i.test(lower)) return true;
    if (a === "dairy" && /\b(paneer|cheese|butter|ghee|milk|cream|dairy)\b/i.test(lower)) return true;
    if (a === "soy" && /\b(soy|soya|tofu|manchurian)\b/i.test(lower)) return true;
    return false;
  });

  // 8. Preview order request
  if (/\b(preview(\s+my)?\s+order|checkout|bill\s+dikhao)\b/i.test(lower)) {
    const prevRes = await mcp.callTool("preview_order", {});
    if (!prevRes.ok) {
      return { reply: prevRes.error?.message ?? "Unable to preview your order.", cards, state: nextState };
    }
    nextState.pendingConfirmation = {
      confirmationId: prevRes.data.confirmationId,
      totalRupees: prevRes.data.totalRupees,
      etaMinutes: prevRes.data.etaMinutes,
      restaurantName: prevRes.data.restaurant.name,
      requiresHighValueApproval: prevRes.data.requiresHighValueApproval,
      expiresAt: prevRes.data.expiresAt,
      cartVersion: prevRes.data.cartVersion,
    };
    cards.push({ type: "preview", payload: prevRes.data });
    return {
      reply: `Here is your order preview from **${prevRes.data.restaurant.name}**: **₹${prevRes.data.totalRupees}** total, ETA ~${prevRes.data.etaMinutes} min.${prevRes.data.requiresHighValueApproval ? " Since this exceeds ₹2,000, explicit high-value approval is required." : " Reply **yes, confirm my order** when you're ready."}`,
      cards,
      state: nextState,
    };
  }

  // 9. Search restaurants & dishes via real MCP
  const maxPriceRupees = parseMaxPrice(lower);
  const maxEtaMinutes = parseMaxEta(lower);
  const minRating = parseMinRating(lower);
  const cuisine = parseCuisine(lower);
  const isSpicy = /\b(spicy|teekha|hot|mirchi)\b/i.test(lower);
  const isMild = /\b(less spicy|mild|light|low spice|kam teekha)\b/i.test(lower);

  let query: string | undefined;
  if (lower.includes("biryani")) query = "biryani";
  else if (lower.includes("paneer")) query = "paneer";
  else if (lower.includes("dosa")) query = "dosa";
  else if (lower.includes("prawn")) query = "prawn";
  else if (lower.includes("fried rice")) query = "fried rice";
  else if (lower.includes("dessert")) query = "dessert";

  const searchArgs: Record<string, unknown> = {
    city: profile.city,
    openOnly: true,
    limit: 6,
    ...(cuisine ? { cuisine } : {}),
    ...(query ? { query } : {}),
    ...(maxPriceRupees !== undefined ? { maxPriceRupees } : {}),
    ...(maxEtaMinutes !== undefined ? { maxEtaMinutes } : {}),
    ...(minRating !== undefined ? { minRating } : {}),
    ...(isSpicy ? { minSpiceLevel: 3 } : {}),
    ...(isMild ? { maxSpiceLevel: 2 } : {}),
  };

  let searchRes = await mcp.callTool("search_restaurants", searchArgs);
  // If overly narrow query returned nothing, retry without dish-name filter while preserving ALL safety rules
  if (searchRes.ok && (!searchRes.data.items || searchRes.data.items.length === 0) && query) {
    const relaxedArgs = { ...searchArgs };
    delete relaxedArgs.query;
    searchRes = await mcp.callTool("search_restaurants", relaxedArgs);
  }

  if (!searchRes.ok) {
    return {
      reply: searchRes.error?.message ?? "I couldn't search restaurants right now.",
      cards,
      state: nextState,
    };
  }

  const items = searchRes.data.items ?? [];
  nextState.lastRestaurants = items.map((r: any) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    rating: r.rating,
    etaMinutes: r.etaMinutes,
    isOpen: r.isOpen,
  }));
  nextState.lastDishes = items.flatMap((r: any) =>
    (r.matchingDishes ?? []).slice(0, 2).map((d: any) => ({
      id: d.id,
      restaurantId: r.id,
      name: d.name,
      priceRupees: d.priceRupees,
      spiceLevel: d.spiceLevel,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      allergens: d.allergens,
    }))
  );
  nextState.constraints = {
    city: profile.city,
    diet: profile.diet,
    maxPriceRupees,
    maxEtaMinutes,
    minRating,
    cuisine,
  };

  if (items.length === 0) {
    return {
      reply: `I couldn't find open restaurants in **${profile.city}** matching all of your constraints while strictly protecting your **${profile.diet}** profile${profile.allergens.length ? ` and excluding **${profile.allergens.join(", ")}**` : ""}. Would you like to raise the budget or delivery time limit?`,
      cards,
      state: nextState,
    };
  }

  cards.push({ type: "restaurants", payload: { items } });

  const safetyPrefix = explicitAllergenMention
    ? `Because your profile excludes **${explicitAllergenMention}**, I cannot order items containing it. Here are safe alternatives instead in **${profile.city}**:\n\n`
    : "";

  const crossContactNote =
    profile.allergens.length > 0
      ? `\n\n_Note: Allergen filtering uses ingredient metadata only and cannot guarantee zero cross-contact._`
      : "";

  const top = items.slice(0, 3);
  const summaryLines = top.map((r: any) => {
    const firstDish = r.matchingDishes?.[0];
    return `• **${r.name}** (${r.rating}★, ~${r.etaMinutes} min)${firstDish ? ` — *${firstDish.name}* ₹${firstDish.priceRupees}` : ""}`;
  });

  return {
    reply: `${safetyPrefix}Here are safe **${profile.diet}** options in **${profile.city}**${maxPriceRupees ? ` under ₹${maxPriceRupees}` : ""}:\n${summaryLines.join("\n")}\n\nTap any dish card to add it to your cart, or tell me which one you want!${crossContactNote}`,
    cards,
    state: nextState,
  };
}

export async function runGenieTurn(params: {
  message: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  mcpUrl: string;
  bearerToken: string;
  profile: AgentProfileContext;
  state?: AgentConversationState;
}): Promise<GenieReply> {
  const mcp = await createMcpClientSession({
    mcpUrl: params.mcpUrl,
    bearerToken: params.bearerToken,
  });

  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  const modelName = process.env.AI_MODEL?.trim() || "gemini-2.5-flash";
  const currentState: AgentConversationState = params.state ?? {};

  try {
    if (apiKey) {
      try {
        const cards: GenieCard[] = [];
        const result = await generateText({
          model: google(modelName),
          system: `${GENIE_SYSTEM_PROMPT}\n\nCURRENT USER PROFILE (authoritative):\n${JSON.stringify(params.profile)}`,
          messages: [
            ...(params.history ?? []).slice(-10).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            { role: "user", content: params.message },
          ],
          maxSteps: 6,
          tools: {
            search_restaurants: tool({
              description: "Search restaurants and dishes respecting user safety profile.",
              parameters: z.object({
                city: z.string().optional(),
                cuisine: z.string().optional(),
                query: z.string().optional(),
                maxPriceRupees: z.number().optional(),
                minRating: z.number().optional(),
                maxEtaMinutes: z.number().optional(),
                minSpiceLevel: z.number().optional(),
                maxSpiceLevel: z.number().optional(),
                openOnly: z.boolean().optional(),
              }),
              execute: async (args) => {
                const res = await mcp.callTool("search_restaurants", args);
                if (res.ok) cards.push({ type: "restaurants", payload: { items: res.data.items ?? [] } });
                return res;
              },
            }),
            get_menu: tool({
              description: "Fetch a restaurant menu with safety eligibility.",
              parameters: z.object({
                restaurantId: z.string(),
                query: z.string().optional(),
                onlyEligible: z.boolean().optional(),
              }),
              execute: async (args) => {
                const res = await mcp.callTool("get_menu", args);
                if (res.ok) cards.push({ type: "menu", payload: res.data });
                return res;
              },
            }),
            add_to_cart: tool({
              description: "Add a dish to the cart (safety-checked server-side).",
              parameters: z.object({
                dishId: z.string(),
                quantity: z.number().int().min(1).max(50).optional(),
                replaceCart: z.boolean().optional(),
                setQuantity: z.boolean().optional(),
              }),
              execute: async (args) => {
                const res = await mcp.callTool("add_to_cart", args);
                if (res.ok) cards.push({ type: "cart", payload: res.data });
                return res;
              },
            }),
            view_cart: tool({
              description: "View current cart and totals.",
              parameters: z.object({}),
              execute: async () => {
                const res = await mcp.callTool("view_cart", {});
                if (res.ok) cards.push({ type: "cart", payload: res.data });
                return res;
              },
            }),
            preview_order: tool({
              description: "Generate order preview and confirmationId. Does NOT place the order.",
              parameters: z.object({
                maxBudgetRupees: z.number().optional(),
              }),
              execute: async (args) => {
                const res = await mcp.callTool("preview_order", args);
                if (res.ok) {
                  cards.push({ type: "preview", payload: res.data });
                  currentState.pendingConfirmation = {
                    confirmationId: res.data.confirmationId,
                    totalRupees: res.data.totalRupees,
                    etaMinutes: res.data.etaMinutes,
                    restaurantName: res.data.restaurant.name,
                    requiresHighValueApproval: res.data.requiresHighValueApproval,
                    expiresAt: res.data.expiresAt,
                    cartVersion: res.data.cartVersion,
                  };
                }
                return res;
              },
            }),
            place_order: tool({
              description: "Place a simulated order ONLY after explicit user confirmation of the current preview.",
              parameters: z.object({
                confirmationId: z.string(),
                idempotencyKey: z.string().optional(),
              }),
              execute: async (args) => {
                const res = await mcp.callTool("place_order", args);
                if (res.ok) {
                  cards.push({ type: "order", payload: res.data });
                  currentState.lastOrderId = res.data.orderId;
                  currentState.pendingConfirmation = undefined;
                }
                return res;
              },
            }),
            track_order: tool({
              description: "Track an existing order by ID.",
              parameters: z.object({ orderId: z.string() }),
              execute: async (args) => {
                const res = await mcp.callTool("track_order", args);
                if (res.ok) cards.push({ type: "order", payload: res.data });
                return res;
              },
            }),
            cancel_order: tool({
              description: "Cancel a PLACED or ACCEPTED order.",
              parameters: z.object({ orderId: z.string(), reason: z.string().optional() }),
              execute: async (args) => {
                const res = await mcp.callTool("cancel_order", args);
                if (res.ok) cards.push({ type: "order", payload: res.data });
                return res;
              },
            }),
          },
        });

        return {
          reply: result.text || "Done! Check the cards below for details.",
          mode: "llm",
          model: modelName,
          toolTrace: mcp.getTrace(),
          cards,
          state: currentState,
          usage: {
            inputTokens: result.usage?.promptTokens ?? null,
            outputTokens: result.usage?.completionTokens ?? null,
          },
        };
      } catch {
        // Fallback to real MCP deterministic router if LLM API errors/unavailable
      }
    }

    const routed = await runDeterministicMcpRouter({
      message: params.message,
      mcp,
      profile: params.profile,
      state: currentState,
    });

    return {
      reply: routed.reply,
      mode: "deterministic-mcp-router",
      model: "deterministic-mcp-router",
      toolTrace: mcp.getTrace(),
      cards: routed.cards,
      state: routed.state,
      usage: { inputTokens: null, outputTokens: null },
    };
  } finally {
    await mcp.close();
  }
}
