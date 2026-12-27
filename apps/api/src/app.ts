import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import fs from "node:fs";
import path from "node:path";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z, ZodError } from "zod";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { prisma, type Prisma } from "@twiggy/db";
import {
  addToCart,
  approveHighValuePreview,
  cancelOrder,
  clearCart,
  getCart,
  getMenu,
  getOrderById,
  getRestaurantById,
  listOrders,
  orderSimulator,
  placeOrder,
  previewOrder,
  removeCartItem,
  searchRestaurants,
  updateCartItemQuantity,
} from "@twiggy/commerce";
import { createTwiggyMcpServer } from "@twiggy/mcp";
import { runGenieTurn, type AgentConversationState } from "@twiggy/agent";
import {
  AppError,
  CITY_COORDINATES,
  DietEnum,
  FulfillmentTypeEnum,
  isAppError,
  normalizeAllergens,
  normalizeDiet,
  paiseToRupees,
  rupeesToPaise,
} from "@twiggy/shared";
import {
  clearSessionCookie,
  optionalAuth,
  requireAuth,
  setSessionCookie,
  signAccessToken,
} from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

export async function buildApp() {
  const app = Fastify({
    logger: process.env.NODE_ENV !== "test" && !process.env.VERCEL,
    trustProxy: process.env.VERCEL ? false : true,
  });

  const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "mcp-session-id", "Last-Event-ID"],
    exposedHeaders: ["mcp-session-id"],
  });

  await app.register(cookie);

  await app.register(rateLimit, {
    max: 300,
    timeWindow: "1 minute",
  });

  app.setErrorHandler((err, _req, reply) => {
    if (isAppError(err)) {
      return reply.status(err.statusCode).send(err.toJSON());
    }
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request payload.",
          details: { issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        },
      });
    }
    const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
    if (statusCode === 429) {
      return reply.status(429).send({
        error: { code: "CONFLICT", message: "Too many requests. Please slow down." },
      });
    }
    app.log.error(err);
    return reply.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).send({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    });
  });

  // ---------------------------------------------------------------------------
  // Health & Readiness
  // ---------------------------------------------------------------------------
  app.get("/health", async () => ({
    status: "ok",
    service: "twiggy-genie-api",
    timestamp: new Date().toISOString(),
  }));

  app.get("/ready", async (_req, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const [restaurants, dishes] = await Promise.all([
        prisma.restaurant.count(),
        prisma.dish.count(),
      ]);
      return {
        status: "ready",
        database: "connected",
        restaurants,
        dishes,
      };
    } catch {
      return reply.status(503).send({ status: "not_ready", database: "disconnected" });
    }
  });

  // ---------------------------------------------------------------------------
  // Auth
  // ---------------------------------------------------------------------------
  const SignupSchema = z.object({
    email: z.string().email().max(180),
    password: z.string().min(8).max(128),
    name: z.string().min(1).max(120),
    city: z.string().min(1).max(80).optional(),
    diet: z.string().optional(),
    allergens: z.array(z.string()).optional(),
    budget: z.number().positive().optional(),
  });

  app.post("/api/auth/signup", async (req, reply) => {
    const body = SignupSchema.parse(req.body);
    const email = body.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError("CONFLICT", "An account with this email already exists.", 409);
    }
    const diet = body.diet ? normalizeDiet(body.diet) : "veg";
    const allergens = normalizeAllergens(body.allergens ?? []);
    const passwordHash = await hashPassword(body.password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name: body.name.trim(),
        profile: {
          create: {
            diet,
            allergens,
            city: body.city ?? "Bengaluru",
            defaultBudgetPaise: body.budget ? rupeesToPaise(body.budget) : 50000,
          },
        },
        cart: { create: {} },
      },
      include: { profile: true },
    });

    const token = await signAccessToken({ userId: user.id });
    setSessionCookie(reply, token);

    return reply.status(201).send({
      token,
      user: formatUser(user),
    });
  });

  const LoginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });

  app.post("/api/auth/login", async (req, reply) => {
    const body = LoginSchema.parse(req.body);
    const email = body.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });
    if (!user || !user.passwordHash) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password.", 401);
    }
    const valid = await verifyPassword(user.passwordHash, body.password);
    if (!valid) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password.", 401);
    }
    const token = await signAccessToken({ userId: user.id });
    setSessionCookie(reply, token);
    return { token, user: formatUser(user) };
  });

  app.get("/api/auth/me", async (req) => {
    const auth = await requireAuth(req);
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      include: { profile: true },
    });
    if (!user) throw new AppError("UNAUTHORIZED", "User not found.", 401);
    return { user: formatUser(user) };
  });

  app.post("/api/auth/logout", async (_req, reply) => {
    clearSessionCookie(reply);
    return { ok: true };
  });

  // ---------------------------------------------------------------------------
  // Mandatory Eval Token Contract (POST /api/eval/token)
  // Creates a fresh isolated user and returns a Bearer token usable directly on /mcp
  // ---------------------------------------------------------------------------
  const EvalTokenSchema = z.object({
    diet: z.string().optional().default("veg"),
    allergens: z.array(z.string()).optional().default([]),
    city: z.string().min(1).max(80).optional().default("Bengaluru"),
    budget: z.number().positive().optional(),
    name: z.string().max(120).optional(),
  });

  app.post("/api/eval/token", async (req, reply) => {
    const body = EvalTokenSchema.parse(req.body ?? {});
    let diet;
    try {
      diet = normalizeDiet(body.diet);
    } catch {
      throw new AppError(
        "VALIDATION_ERROR",
        `Invalid diet "${body.diet}". Allowed values: veg, jain, eggetarian, nonveg.`,
        400
      );
    }
    const allergens = normalizeAllergens(body.allergens);
    const coords = CITY_COORDINATES[body.city];

    const user = await prisma.user.create({
      data: {
        name: body.name?.trim() || `Eval User ${randomUUID().slice(0, 8)}`,
        isEvalUser: true,
        profile: {
          create: {
            diet,
            allergens,
            city: body.city,
            defaultBudgetPaise: body.budget ? rupeesToPaise(body.budget) : null,
          },
        },
        cart: { create: {} },
        ...(coords
          ? {
              addresses: {
                create: {
                  label: "Eval Default",
                  city: body.city,
                  fullAddress: `${body.city} Central`,
                  latitude: coords.lat,
                  longitude: coords.lng,
                  isDefault: true,
                },
              },
            }
          : {}),
      },
      select: { id: true },
    });

    const token = await signAccessToken({
      userId: user.id,
      isEvalUser: true,
      expiresIn: process.env.EVAL_TOKEN_EXPIRES_IN ?? "24h",
    });

    return reply.status(201).send({ token });
  });

  // ---------------------------------------------------------------------------
  // Profile & Addresses
  // ---------------------------------------------------------------------------
  app.get("/api/profile", async (req) => {
    const { userId } = await requireAuth(req);
    const profile = await prisma.userProfile.findUnique({ where: { userId } });
    const preferences = await prisma.userPreferenceMemory.findMany({
      where: { userId },
      orderBy: { count: "desc" },
      take: 10,
    });
    return {
      profile: profile
        ? {
            diet: profile.diet,
            allergens: profile.allergens,
            city: profile.city,
            defaultBudgetRupees:
              profile.defaultBudgetPaise != null
                ? paiseToRupees(profile.defaultBudgetPaise)
                : null,
            preferredSpiceLevel: profile.preferredSpiceLevel,
          }
        : null,
      preferences,
    };
  });

  const UpdateProfileSchema = z.object({
    name: z.string().min(1).max(120).optional(),
    diet: z.string().optional(),
    allergens: z.array(z.string()).optional(),
    city: z.string().min(1).max(80).optional(),
    defaultBudgetRupees: z.number().positive().nullable().optional(),
    preferredSpiceLevel: z.number().int().min(0).max(5).nullable().optional(),
  });

  app.patch("/api/profile", async (req) => {
    const { userId } = await requireAuth(req);
    const body = UpdateProfileSchema.parse(req.body ?? {});
    if (body.name !== undefined) {
      await prisma.user.update({
        where: { id: userId },
        data: { name: body.name.trim() },
      });
    }
    const data: Prisma.UserProfileUpdateInput = {};
    if (body.diet !== undefined) data.diet = normalizeDiet(body.diet);
    if (body.allergens !== undefined) data.allergens = normalizeAllergens(body.allergens);
    if (body.city !== undefined) data.city = body.city;
    if (body.defaultBudgetRupees !== undefined) {
      data.defaultBudgetPaise =
        body.defaultBudgetRupees != null ? rupeesToPaise(body.defaultBudgetRupees) : null;
    }
    if (body.preferredSpiceLevel !== undefined) {
      data.preferredSpiceLevel = body.preferredSpiceLevel;
    }

    const updated = await prisma.userProfile.upsert({
      where: { userId },
      update: data,
      create: {
        userId,
        diet: body.diet ? normalizeDiet(body.diet) : "veg",
        allergens: body.allergens ? normalizeAllergens(body.allergens) : [],
        city: body.city ?? "Bengaluru",
        defaultBudgetPaise:
          body.defaultBudgetRupees != null ? rupeesToPaise(body.defaultBudgetRupees) : 50000,
        preferredSpiceLevel: body.preferredSpiceLevel ?? null,
      },
    });
    return {
      profile: {
        diet: updated.diet,
        allergens: updated.allergens,
        city: updated.city,
        defaultBudgetRupees:
          updated.defaultBudgetPaise != null
            ? paiseToRupees(updated.defaultBudgetPaise)
            : null,
        preferredSpiceLevel: updated.preferredSpiceLevel,
      },
    };
  });

  app.get("/api/addresses", async (req) => {
    const { userId } = await requireAuth(req);
    const items = await prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return { items };
  });

  const AddressSchema = z.object({
    label: z.string().min(1).max(60),
    city: z.string().min(1).max(80),
    fullAddress: z.string().min(3).max(300),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    isDefault: z.boolean().optional(),
  });

  app.post("/api/addresses", async (req, reply) => {
    const { userId } = await requireAuth(req);
    const body = AddressSchema.parse(req.body);
    const coords =
      body.latitude != null && body.longitude != null
        ? { lat: body.latitude, lng: body.longitude }
        : CITY_COORDINATES[body.city];

    const created = await prisma.$transaction(async (tx) => {
      if (body.isDefault) {
        await tx.address.updateMany({
          where: { userId },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          userId,
          label: body.label,
          city: body.city,
          fullAddress: body.fullAddress,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          isDefault: body.isDefault ?? false,
        },
      });
    });
    return reply.status(201).send({ address: created });
  });

  app.patch<{ Params: { id: string } }>("/api/addresses/:id", async (req) => {
    const { userId } = await requireAuth(req);
    const body = AddressSchema.partial().parse(req.body ?? {});
    const existing = await prisma.address.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      throw new AppError("NOT_FOUND", "Address not found.", 404);
    }
    const updated = await prisma.$transaction(async (tx) => {
      if (body.isDefault) {
        await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      return tx.address.update({
        where: { id: req.params.id },
        data: body,
      });
    });
    return { address: updated };
  });

  app.delete<{ Params: { id: string } }>("/api/addresses/:id", async (req) => {
    const { userId } = await requireAuth(req);
    const existing = await prisma.address.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== userId) {
      throw new AppError("NOT_FOUND", "Address not found.", 404);
    }
    await prisma.address.delete({ where: { id: req.params.id } });
    return { ok: true };
  });

  // ---------------------------------------------------------------------------
  // Restaurants & Menus
  // ---------------------------------------------------------------------------
  app.get("/api/restaurants", async (req) => {
    const auth = await optionalAuth(req);
    const q = req.query as Record<string, string | undefined>;
    return searchRestaurants(
      {
        city: q.city,
        cuisine: q.cuisine,
        query: q.q ?? q.query,
        minRating: q.minRating ? Number(q.minRating) : undefined,
        maxPriceRupees: q.maxPrice ? Number(q.maxPrice) : undefined,
        maxEtaMinutes: q.maxEta ? Number(q.maxEta) : undefined,
        minSpiceLevel: q.minSpice ? Number(q.minSpice) : undefined,
        maxSpiceLevel: q.maxSpice ? Number(q.maxSpice) : undefined,
        diet: q.diet ? DietEnum.parse(q.diet) : undefined,
        vegOnly: q.vegOnly === "true",
        jainOnly: q.jainOnly === "true",
        openOnly: q.openOnly === "true",
        excludeAllergens: q.allergens ? q.allergens.split(",").filter(Boolean) : undefined,
        limit: q.limit ? Number(q.limit) : 24,
        offset: q.offset ? Number(q.offset) : 0,
      },
      auth?.userId
    );
  });

  app.get<{ Params: { id: string } }>("/api/restaurants/:id", async (req) => {
    const auth = await optionalAuth(req);
    const restaurant = await getRestaurantById(req.params.id, auth?.userId);
    return { restaurant };
  });

  app.get<{ Params: { id: string } }>("/api/restaurants/:id/menu", async (req) => {
    const auth = await optionalAuth(req);
    const q = req.query as Record<string, string | undefined>;
    return getMenu(
      {
        restaurantId: req.params.id,
        query: q.q ?? q.query,
        maxPriceRupees: q.maxPrice ? Number(q.maxPrice) : undefined,
        minSpiceLevel: q.minSpice ? Number(q.minSpice) : undefined,
        maxSpiceLevel: q.maxSpice ? Number(q.maxSpice) : undefined,
        onlyEligible: q.onlyEligible === "true",
      },
      auth?.userId
    );
  });

  // ---------------------------------------------------------------------------
  // Cart
  // ---------------------------------------------------------------------------
  app.get("/api/cart", async (req) => {
    const { userId } = await requireAuth(req);
    const q = req.query as Record<string, string | undefined>;
    const fulfillment = q.fulfillmentType
      ? FulfillmentTypeEnum.parse(q.fulfillmentType)
      : "DELIVERY";
    return getCart(userId, fulfillment);
  });

  const AddCartItemSchema = z.object({
    dishId: z.string().min(1),
    quantity: z.number().int().min(1).max(50).optional().default(1),
    replaceCart: z.boolean().optional(),
    setQuantity: z.boolean().optional(),
  });

  app.post("/api/cart/items", async (req) => {
    const { userId } = await requireAuth(req);
    const body = AddCartItemSchema.parse(req.body);
    return addToCart(userId, body);
  });

  app.patch<{ Params: { id: string } }>("/api/cart/items/:id", async (req) => {
    const { userId } = await requireAuth(req);
    const body = z.object({ quantity: z.number().int().min(0).max(50) }).parse(req.body);
    return updateCartItemQuantity(userId, req.params.id, body.quantity);
  });

  app.delete<{ Params: { id: string } }>("/api/cart/items/:id", async (req) => {
    const { userId } = await requireAuth(req);
    return removeCartItem(userId, req.params.id);
  });

  app.delete("/api/cart", async (req) => {
    const { userId } = await requireAuth(req);
    return clearCart(userId);
  });

  // ---------------------------------------------------------------------------
  // Orders & SSE Live Tracking
  // ---------------------------------------------------------------------------
  app.post("/api/orders/preview", async (req) => {
    const { userId } = await requireAuth(req);
    const body = z
      .object({
        addressId: z.string().optional(),
        fulfillmentType: FulfillmentTypeEnum.optional(),
        maxBudgetRupees: z.number().positive().optional(),
      })
      .parse(req.body ?? {});
    return previewOrder(userId, body);
  });

  app.post<{ Params: { confirmationId: string } }>(
    "/api/orders/preview/:confirmationId/approve-high-value",
    async (req) => {
      const { userId } = await requireAuth(req);
      return approveHighValuePreview(userId, req.params.confirmationId);
    }
  );

  app.post("/api/orders", async (req, reply) => {
    const { userId } = await requireAuth(req);
    const body = z
      .object({
        confirmationId: z.string().optional(),
        idempotencyKey: z.string().optional(),
      })
      .parse(req.body ?? {});
    const order = await placeOrder(userId, body);
    return reply.status(201).send(order);
  });

  app.get("/api/orders", async (req) => {
    const { userId } = await requireAuth(req);
    const items = await listOrders(userId);
    return { items };
  });

  app.get<{ Params: { id: string } }>("/api/orders/:id", async (req) => {
    const { userId } = await requireAuth(req);
    const order = await getOrderById(userId, req.params.id);
    return { order };
  });

  app.post<{ Params: { id: string } }>("/api/orders/:id/cancel", async (req) => {
    const { userId } = await requireAuth(req);
    const body = z.object({ reason: z.string().max(240).optional() }).parse(req.body ?? {});
    const order = await cancelOrder(userId, req.params.id, body.reason);
    return { order };
  });

  app.get<{ Params: { id: string } }>("/api/orders/:id/events", async (req, reply) => {
    const { userId } = await requireAuth(req);
    const order = await getOrderById(userId, req.params.id);

    reply.hijack();
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const sendEvent = (event: string, data: unknown) => {
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent("snapshot", order);

    const listener = (evt: { orderId: string; userId: string; toStatus: string; note: string; timestamp: string }) => {
      if (evt.userId === userId) {
        sendEvent("status", evt);
      }
    };
    orderSimulator.on(`order:${order.id}`, listener);

    const heartbeat = setInterval(() => {
      reply.raw.write(": heartbeat\n\n");
    }, 15000);

    req.raw.on("close", () => {
      clearInterval(heartbeat);
      orderSimulator.off(`order:${order.id}`, listener);
    });
  });

  // ---------------------------------------------------------------------------
  // Genie AI Chat (connects to /mcp over real HTTP using user's Bearer token)
  // ---------------------------------------------------------------------------
  app.get("/api/conversations", async (req) => {
    const { userId } = await requireAuth(req);
    const items = await prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { id: true, title: true, updatedAt: true, createdAt: true },
    });
    return { items };
  });

  app.get<{ Params: { id: string } }>("/api/conversations/:id", async (req) => {
    const { userId } = await requireAuth(req);
    const conv = await prisma.conversation.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!conv || conv.userId !== userId) {
      throw new AppError("NOT_FOUND", "Conversation not found.", 404);
    }
    return { conversation: conv };
  });

  app.post("/api/chat", async (req) => {
    const auth = await requireAuth(req);
    const body = z
      .object({
        message: z.string().min(1).max(2000),
        conversationId: z.string().optional(),
      })
      .parse(req.body);

    const profileRow = await prisma.userProfile.findUnique({
      where: { userId: auth.userId },
    });

    let conversation = body.conversationId
      ? await prisma.conversation.findUnique({
          where: { id: body.conversationId },
          include: { messages: { orderBy: { createdAt: "asc" }, take: 20 } },
        })
      : null;

    if (conversation && conversation.userId !== auth.userId) {
      throw new AppError("FORBIDDEN", "Conversation belongs to another user.", 403);
    }

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          userId: auth.userId,
          title: body.message.slice(0, 48),
        },
        include: { messages: true },
      });
    }

    await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: body.message,
      },
    });

    const proto = (req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0]?.trim() || req.protocol || "http";
    const host = (req.headers["x-forwarded-host"] as string | undefined)?.split(",")[0]?.trim() || req.headers.host;
    const port = process.env.PORT ?? "4000";
    const localMcpUrl =
      process.env.MCP_INTERNAL_URL?.trim() ||
      (process.env.VERCEL && host
        ? `${proto}://${host}/mcp`
        : process.env.MCP_RESOURCE_URL?.trim() || `http://127.0.0.1:${port}/mcp`);

    const result = await runGenieTurn({
      message: body.message,
      history: conversation.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      mcpUrl: localMcpUrl,
      bearerToken: auth.token,
      profile: {
        diet: (profileRow?.diet ?? "veg") as "veg" | "jain" | "eggetarian" | "nonveg",
        allergens: profileRow?.allergens ?? [],
        city: profileRow?.city ?? "Bengaluru",
        defaultBudgetRupees:
          profileRow?.defaultBudgetPaise != null
            ? paiseToRupees(profileRow.defaultBudgetPaise)
            : null,
      },
      state: (conversation.stateJson as AgentConversationState | null) ?? {},
    });

    await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: result.reply,
        toolMetadata: {
          mode: result.mode,
          model: result.model,
          toolTrace: result.toolTrace,
          cards: result.cards,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        stateJson: result.state as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      conversationId: conversation.id,
      ...result,
    };
  });

  // ---------------------------------------------------------------------------
  // Observability / Eval dashboard endpoints
  // ---------------------------------------------------------------------------
  app.get("/api/tools/logs", async (req) => {
    const { userId } = await requireAuth(req);
    const items = await prisma.toolExecutionLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    return { items };
  });

  app.get("/api/eval/results", async () => {
    const reportPath = path.join(repoRoot, "reports/eval-results.json");
    if (!fs.existsSync(reportPath)) {
      return { available: false, report: null };
    }
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    return { available: true, report };
  });

  // ---------------------------------------------------------------------------
  // Remote MCP Endpoint (/mcp) — Streamable HTTP, stateless per-request
  // ---------------------------------------------------------------------------
  app.post("/mcp", async (req, reply) => {
    const auth = await requireAuth(req);
    const server = createTwiggyMcpServer(auth.userId);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    reply.raw.on("close", () => {
      void transport.close();
      void server.close();
    });

    reply.hijack();
    await server.connect(transport);
    await transport.handleRequest(req.raw, reply.raw, req.body);
  });

  app.get("/mcp", async (_req, reply) => {
    return reply.status(405).send({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed. Use POST /mcp for Streamable HTTP requests." },
      id: null,
    });
  });

  app.delete("/mcp", async (_req, reply) => {
    return reply.status(405).send({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Stateless MCP endpoint does not maintain server sessions." },
      id: null,
    });
  });

  return app;
}

function formatUser(user: {
  id: string;
  email: string | null;
  name: string;
  isEvalUser: boolean;
  profile: {
    diet: string;
    allergens: string[];
    city: string;
    defaultBudgetPaise: number | null;
    preferredSpiceLevel: number | null;
  } | null;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isEvalUser: user.isEvalUser,
    profile: user.profile
      ? {
          diet: user.profile.diet,
          allergens: user.profile.allergens,
          city: user.profile.city,
          defaultBudgetRupees:
            user.profile.defaultBudgetPaise != null
              ? paiseToRupees(user.profile.defaultBudgetPaise)
              : null,
          preferredSpiceLevel: user.profile.preferredSpiceLevel,
        }
      : null,
  };
}

async function hashPassword(password: string): Promise<string> {
  try {
    const argon2 = (await import("argon2")).default;
    return await argon2.hash(password, { type: argon2.argon2id });
  } catch {
    const salt = randomBytes(16).toString("hex");
    const derived = scryptSync(password, salt, 64).toString("hex");
    return `$scrypt$${salt}$${derived}`;
  }
}

async function verifyPassword(hash: string, password: string): Promise<boolean> {
  if (hash.startsWith("$scrypt$")) {
    const parts = hash.split("$");
    const salt = parts[2];
    const expectedHex = parts[3];
    if (!salt || !expectedHex) return false;
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  }
  const argon2 = (await import("argon2")).default;
  return argon2.verify(hash, password);
}

let vercelAppPromise: Promise<ReturnType<typeof Fastify>> | null = null;

async function getVercelApp() {
  if (!vercelAppPromise) {
    vercelAppPromise = buildApp().then(async (instance) => {
      await instance.ready();
      return instance;
    });
  }
  return vercelAppPromise;
}

/**
 * Default serverless handler export required by Vercel's Fastify runtime
 * when it loads apps/api/app.js directly.
 */
export default async function handler(req: any, res: any) {
  try {
    if (!req.socket) {
      req.socket = { remoteAddress: "127.0.0.1" };
    }
    const instance = await getVercelApp();
    instance.server.emit("request", req, res);
  } catch (err) {
    console.error("Vercel Fastify handler error:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: {
          code: "INTERNAL_ERROR",
          message: err instanceof Error ? err.message : "API initialization failed.",
        },
      })
    );
  }
}
