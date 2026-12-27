import { randomBytes } from "node:crypto";
import { prisma, type FulfillmentType, type OrderStatus, type Prisma } from "@twiggy/db";
import {
  AppError,
  HIGH_VALUE_THRESHOLD_PAISE,
  calculateEta,
  paiseToRupees,
  rupeesToPaise,
} from "@twiggy/shared";
import { assertDishSafe, CROSS_CONTACT_DISCLAIMER } from "./safety.js";
import { computeCartTotals } from "./cart.js";
import { getUserDefaultCoords, getUserSafetyProfile } from "./restaurants.js";
import { orderSimulator } from "./simulator.js";

const DEFAULT_CONFIRMATION_TTL_SEC = Number(process.env.CONFIRMATION_TTL_SECONDS ?? "300");

const CANCELLABLE_STATUSES = new Set<OrderStatus>(["PLACED", "ACCEPTED"]);

export interface OrderPreviewResult {
  confirmationId: string;
  cartVersion: number;
  restaurant: { id: string; name: string; city: string; cuisine: string };
  fulfillmentType: FulfillmentType;
  items: Array<{
    dishId: string;
    name: string;
    quantity: number;
    unitPricePaise: number;
    unitPriceRupees: number;
    lineTotalPaise: number;
    lineTotalRupees: number;
  }>;
  subtotalPaise: number;
  subtotalRupees: number;
  gstPaise: number;
  gstRupees: number;
  deliveryFeePaise: number;
  deliveryFeeRupees: number;
  totalPaise: number;
  totalRupees: number;
  etaMinutes: number;
  requiresHighValueApproval: boolean;
  highValueApproved: boolean;
  deliveryAddress: Record<string, unknown> | null;
  warnings: string[];
  expiresAt: string;
  isSimulated: true;
}

export async function previewOrder(
  userId: string,
  input?: {
    addressId?: string;
    fulfillmentType?: FulfillmentType;
    maxBudgetRupees?: number;
  }
): Promise<OrderPreviewResult> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: true,
      items: {
        include: { dish: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!cart || cart.items.length === 0 || !cart.restaurant) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Your cart is empty. Add at least one item before previewing an order.",
      400
    );
  }

  if (!cart.restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      `${cart.restaurant.name} is currently closed and cannot accept orders.`,
      409,
      { restaurantId: cart.restaurant.id }
    );
  }

  const profile = await getUserSafetyProfile(userId);
  const warnings: string[] = [];
  let subtotalPaise = 0;
  let maxPrep = 10;

  const itemSnapshots = cart.items.map((ci) => {
    const itemWarnings = assertDishSafe(ci.dish, profile);
    for (const w of itemWarnings) {
      if (!warnings.includes(w)) warnings.push(w);
    }
    const lineTotalPaise = ci.dish.pricePaise * ci.quantity;
    subtotalPaise += lineTotalPaise;
    if (ci.dish.prepMinutes > maxPrep) maxPrep = ci.dish.prepMinutes;
    return {
      dishId: ci.dishId,
      name: ci.dish.name,
      quantity: ci.quantity,
      unitPricePaise: ci.dish.pricePaise,
      unitPriceRupees: paiseToRupees(ci.dish.pricePaise),
      lineTotalPaise,
      lineTotalRupees: paiseToRupees(lineTotalPaise),
    };
  });

  const fulfillmentType = input?.fulfillmentType ?? "DELIVERY";
  const totals = computeCartTotals({ subtotalPaise, fulfillmentType });

  if (
    input?.maxBudgetRupees !== undefined &&
    totals.totalPaise > rupeesToPaise(input.maxBudgetRupees)
  ) {
    throw new AppError(
      "OUT_OF_BUDGET",
      `Order total (INR ${paiseToRupees(totals.totalPaise)}) exceeds your requested budget of INR ${input.maxBudgetRupees}.`,
      422,
      {
        totalPaise: totals.totalPaise,
        totalRupees: paiseToRupees(totals.totalPaise),
        budgetRupees: input.maxBudgetRupees,
      }
    );
  }

  if (totals.requiresHighValueApproval) {
    warnings.push(
      `This order total (INR ${paiseToRupees(totals.totalPaise)}) exceeds INR 2,000. A separate explicit high-value confirmation is required before placing the order.`
    );
  }

  if (profile.allergens.length > 0 && !warnings.includes(CROSS_CONTACT_DISCLAIMER)) {
    warnings.push(CROSS_CONTACT_DISCLAIMER);
  }

  // Resolve delivery address
  let deliveryAddressSnapshot: Record<string, unknown> | null = null;
  let userCoords: { lat: number; lng: number } | null = null;

  if (input?.addressId) {
    const addr = await prisma.address.findUnique({ where: { id: input.addressId } });
    if (!addr || addr.userId !== userId) {
      throw new AppError("FORBIDDEN", "Delivery address not found for this user.", 403);
    }
    deliveryAddressSnapshot = {
      id: addr.id,
      label: addr.label,
      city: addr.city,
      fullAddress: addr.fullAddress,
      latitude: addr.latitude,
      longitude: addr.longitude,
    };
    if (addr.latitude != null && addr.longitude != null) {
      userCoords = { lat: addr.latitude, lng: addr.longitude };
    }
  } else {
    const defaultAddr = await prisma.address.findFirst({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    if (defaultAddr) {
      deliveryAddressSnapshot = {
        id: defaultAddr.id,
        label: defaultAddr.label,
        city: defaultAddr.city,
        fullAddress: defaultAddr.fullAddress,
        latitude: defaultAddr.latitude,
        longitude: defaultAddr.longitude,
      };
      if (defaultAddr.latitude != null && defaultAddr.longitude != null) {
        userCoords = { lat: defaultAddr.latitude, lng: defaultAddr.longitude };
      }
    } else {
      const loc = await getUserDefaultCoords(userId);
      userCoords = loc.coords;
    }
  }

  const eta = calculateEta({
    prepMinutes: maxPrep,
    restaurantCoords: { lat: cart.restaurant.latitude, lng: cart.restaurant.longitude },
    userCoords,
    city: cart.restaurant.city,
  });

  const confirmationId = `cfm_${randomBytes(18).toString("base64url")}`;
  const expiresAt = new Date(Date.now() + DEFAULT_CONFIRMATION_TTL_SEC * 1000);

  await prisma.orderPreview.create({
    data: {
      confirmationId,
      userId,
      cartId: cart.id,
      cartVersion: cart.version,
      restaurantId: cart.restaurant.id,
      fulfillmentType,
      cartSnapshot: itemSnapshots as unknown as Prisma.InputJsonValue,
      pricingSnapshot: {
        subtotalPaise: totals.subtotalPaise,
        gstPaise: totals.gstPaise,
        deliveryFeePaise: totals.deliveryFeePaise,
        totalPaise: totals.totalPaise,
      } as Prisma.InputJsonValue,
      deliveryAddressSnapshot: deliveryAddressSnapshot
        ? (deliveryAddressSnapshot as Prisma.InputJsonValue)
        : undefined,
      etaMinutes: eta.totalMinutes,
      subtotalPaise: totals.subtotalPaise,
      gstPaise: totals.gstPaise,
      deliveryFeePaise: totals.deliveryFeePaise,
      totalAmountPaise: totals.totalPaise,
      requiresHighValueApproval: totals.requiresHighValueApproval,
      warnings,
      expiresAt,
    },
  });

  return {
    confirmationId,
    cartVersion: cart.version,
    restaurant: {
      id: cart.restaurant.id,
      name: cart.restaurant.name,
      city: cart.restaurant.city,
      cuisine: cart.restaurant.cuisine,
    },
    fulfillmentType,
    items: itemSnapshots,
    subtotalPaise: totals.subtotalPaise,
    subtotalRupees: paiseToRupees(totals.subtotalPaise),
    gstPaise: totals.gstPaise,
    gstRupees: paiseToRupees(totals.gstPaise),
    deliveryFeePaise: totals.deliveryFeePaise,
    deliveryFeeRupees: paiseToRupees(totals.deliveryFeePaise),
    totalPaise: totals.totalPaise,
    totalRupees: paiseToRupees(totals.totalPaise),
    etaMinutes: eta.totalMinutes,
    requiresHighValueApproval: totals.requiresHighValueApproval,
    highValueApproved: false,
    deliveryAddress: deliveryAddressSnapshot,
    warnings,
    expiresAt: expiresAt.toISOString(),
    isSimulated: true,
  };
}

export async function approveHighValuePreview(
  userId: string,
  confirmationId: string
): Promise<{ confirmationId: string; highValueApprovedAt: string }> {
  const preview = await prisma.orderPreview.findUnique({ where: { confirmationId } });
  if (!preview || preview.userId !== userId) {
    throw new AppError(
      "INSUFFICIENT_ORDER_CONFIRMATION",
      "Confirmation preview not found for this user.",
      403
    );
  }
  if (preview.consumedAt) {
    throw new AppError(
      "INSUFFICIENT_ORDER_CONFIRMATION",
      "This order confirmation has already been used.",
      409
    );
  }
  if (preview.expiresAt.getTime() < Date.now()) {
    throw new AppError(
      "CONFIRMATION_EXPIRED",
      "This order confirmation has expired. Please preview your order again.",
      410
    );
  }
  const now = new Date();
  await prisma.orderPreview.update({
    where: { id: preview.id },
    data: { highValueApprovedAt: now },
  });
  return { confirmationId, highValueApprovedAt: now.toISOString() };
}

export interface PlaceOrderResult {
  orderId: string;
  status: OrderStatus;
  restaurantId: string;
  restaurantName: string;
  fulfillmentType: FulfillmentType;
  subtotalPaise: number;
  gstPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  totalRupees: number;
  etaMinutes: number;
  isSimulated: true;
  createdAt: string;
  idempotentReplay?: boolean;
}

export async function placeOrder(
  userId: string,
  input: {
    confirmationId?: string;
    idempotencyKey?: string;
  }
): Promise<PlaceOrderResult> {
  if (!input.confirmationId || !input.confirmationId.trim()) {
    throw new AppError(
      "INSUFFICIENT_ORDER_CONFIRMATION",
      "A valid confirmationId from preview_order is required before placing an order.",
      400
    );
  }

  // Idempotency shortcut if already placed by this user with same key
  if (input.idempotencyKey) {
    const existingByKey = await prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { restaurant: true },
    });
    if (existingByKey) {
      if (existingByKey.userId !== userId) {
        throw new AppError("FORBIDDEN", "Idempotency key belongs to another user.", 403);
      }
      return {
        orderId: existingByKey.id,
        status: existingByKey.status,
        restaurantId: existingByKey.restaurantId,
        restaurantName: existingByKey.restaurant.name,
        fulfillmentType: existingByKey.fulfillmentType,
        subtotalPaise: existingByKey.subtotalPaise,
        gstPaise: existingByKey.gstPaise,
        deliveryFeePaise: existingByKey.deliveryFeePaise,
        totalPaise: existingByKey.totalAmountPaise,
        totalRupees: paiseToRupees(existingByKey.totalAmountPaise),
        etaMinutes: existingByKey.etaMinutes,
        isSimulated: true,
        createdAt: existingByKey.createdAt.toISOString(),
        idempotentReplay: true,
      };
    }
  }

  const profile = await getUserSafetyProfile(userId);

  const order = await prisma.$transaction(
    async (tx) => {
      const preview = await tx.orderPreview.findUnique({
        where: { confirmationId: input.confirmationId },
      });

      if (!preview) {
        throw new AppError(
          "INSUFFICIENT_ORDER_CONFIRMATION",
          "Invalid confirmationId. Call preview_order first to generate a valid confirmation.",
          400
        );
      }

      if (preview.userId !== userId) {
        throw new AppError(
          "FORBIDDEN",
          "This confirmationId does not belong to the authenticated user.",
          403
        );
      }

      if (preview.consumedAt) {
        throw new AppError(
          "INSUFFICIENT_ORDER_CONFIRMATION",
          "This confirmationId has already been used. Preview the order again to place a new order.",
          409
        );
      }

      if (preview.expiresAt.getTime() < Date.now()) {
        throw new AppError(
          "CONFIRMATION_EXPIRED",
          "This confirmationId has expired. Call preview_order to generate a fresh confirmation.",
          410
        );
      }

      const cart = await tx.cart.findUnique({
        where: { id: preview.cartId },
        include: {
          restaurant: true,
          items: { include: { dish: true } },
        },
      });

      if (!cart || cart.userId !== userId || cart.items.length === 0 || !cart.restaurant) {
        throw new AppError(
          "CART_VERSION_MISMATCH",
          "Your cart has changed or is empty since the preview was created. Please preview again.",
          409
        );
      }

      if (cart.version !== preview.cartVersion) {
        throw new AppError(
          "CART_VERSION_MISMATCH",
          "Your cart was modified after the preview was created. Please request a new order preview.",
          409,
          { expectedVersion: preview.cartVersion, currentVersion: cart.version }
        );
      }

      if (!cart.restaurant.isOpen) {
        throw new AppError(
          "RESTAURANT_CLOSED",
          `${cart.restaurant.name} is currently closed and cannot accept orders.`,
          409
        );
      }

      // Revalidate every dish's safety & authoritative price immediately before order creation
      let subtotalPaise = 0;
      for (const ci of cart.items) {
        assertDishSafe(ci.dish, profile);
        subtotalPaise += ci.dish.pricePaise * ci.quantity;
      }

      const recomputed = computeCartTotals({
        subtotalPaise,
        fulfillmentType: preview.fulfillmentType,
      });

      if (recomputed.totalPaise !== preview.totalAmountPaise) {
        throw new AppError(
          "CART_VERSION_MISMATCH",
          "Item prices changed since your preview was created. Please preview the order again to review the updated total.",
          409,
          {
            previewTotalPaise: preview.totalAmountPaise,
            currentTotalPaise: recomputed.totalPaise,
          }
        );
      }

      if (
        (preview.requiresHighValueApproval ||
          recomputed.totalPaise > HIGH_VALUE_THRESHOLD_PAISE) &&
        !preview.highValueApprovedAt
      ) {
        throw new AppError(
          "HIGH_VALUE_APPROVAL_REQUIRED",
          "Orders above INR 2,000 require an explicit high-value approval step before placing.",
          409,
          {
            confirmationId: preview.confirmationId,
            totalRupees: paiseToRupees(recomputed.totalPaise),
          }
        );
      }

      // Atomic compare-and-swap to consume the confirmation exactly once
      const claimed = await tx.orderPreview.updateMany({
        where: { id: preview.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      if (claimed.count !== 1) {
        throw new AppError(
          "INSUFFICIENT_ORDER_CONFIRMATION",
          "This confirmationId has already been consumed by another request.",
          409
        );
      }

      const created = await tx.order.create({
        data: {
          userId,
          restaurantId: cart.restaurant.id,
          orderPreviewId: preview.id,
          idempotencyKey: input.idempotencyKey ?? null,
          status: "PLACED",
          fulfillmentType: preview.fulfillmentType,
          subtotalPaise: recomputed.subtotalPaise,
          gstPaise: recomputed.gstPaise,
          deliveryFeePaise: recomputed.deliveryFeePaise,
          totalAmountPaise: recomputed.totalPaise,
          etaMinutes: preview.etaMinutes,
          deliveryAddressSnapshot: preview.deliveryAddressSnapshot ?? undefined,
          isSimulated: true,
          items: {
            create: cart.items.map((ci) => ({
              dishId: ci.dishId,
              dishName: ci.dish.name,
              unitPricePaise: ci.dish.pricePaise,
              quantity: ci.quantity,
            })),
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "PLACED",
              note: "Simulated order placed with verified confirmation.",
            },
          },
        },
        include: { restaurant: true },
      });

      // Clear cart and bump version
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null, version: { increment: 1 } },
      });

      // Update user preference memory (non-blocking metadata)
      await tx.userPreferenceMemory.upsert({
        where: {
          userId_prefType_value: {
            userId,
            prefType: "favorite_restaurant",
            value: cart.restaurant.name,
          },
        },
        update: { count: { increment: 1 } },
        create: {
          userId,
          prefType: "favorite_restaurant",
          value: cart.restaurant.name,
          source: "order_history",
          count: 1,
        },
      });

      if (cart.items[0]) {
        await tx.userPreferenceMemory.upsert({
          where: {
            userId_prefType_value: {
              userId,
              prefType: "usual_dish",
              value: `${cart.items[0].dish.name} (${cart.items[0].dish.id})`,
            },
          },
          update: { count: { increment: 1 } },
          create: {
            userId,
            prefType: "usual_dish",
            value: `${cart.items[0].dish.name} (${cart.items[0].dish.id})`,
            source: "order_history",
            count: 1,
          },
        });
      }

      return created;
    },
    { isolationLevel: "Serializable", maxWait: 10000, timeout: 25000 }
  );

  return {
    orderId: order.id,
    status: order.status,
    restaurantId: order.restaurantId,
    restaurantName: order.restaurant.name,
    fulfillmentType: order.fulfillmentType,
    subtotalPaise: order.subtotalPaise,
    gstPaise: order.gstPaise,
    deliveryFeePaise: order.deliveryFeePaise,
    totalPaise: order.totalAmountPaise,
    totalRupees: paiseToRupees(order.totalAmountPaise),
    etaMinutes: order.etaMinutes,
    isSimulated: true,
    createdAt: order.createdAt.toISOString(),
  };
}

export async function listOrders(userId: string) {
  const orders = await prisma.order.findMany({
    where: { userId },
    include: {
      restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
      items: true,
      statusHistory: { orderBy: { timestamp: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return orders.map(formatOrder);
}

export async function getOrderById(userId: string, orderId: string) {
  await orderSimulator.syncOrderIfDue(orderId).catch(() => undefined);
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
      items: true,
      statusHistory: { orderBy: { timestamp: "asc" } },
    },
  });
  if (!order) {
    throw new AppError("NOT_FOUND", `Order "${orderId}" not found.`, 404);
  }
  if (order.userId !== userId) {
    throw new AppError("FORBIDDEN", "You do not have access to this order.", 403);
  }
  return formatOrder(order);
}

export async function cancelOrder(
  userId: string,
  orderId: string,
  reason?: string
) {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new AppError("NOT_FOUND", `Order "${orderId}" not found.`, 404);
    }
    if (order.userId !== userId) {
      throw new AppError("FORBIDDEN", "You do not have access to this order.", 403);
    }
    if (order.status === "CANCELLED") {
      throw new AppError("ORDER_NOT_CANCELLABLE", "Order is already cancelled.", 409);
    }
    if (!CANCELLABLE_STATUSES.has(order.status)) {
      throw new AppError(
        "ORDER_NOT_CANCELLABLE",
        `Order in status ${order.status} can no longer be cancelled.`,
        409,
        { currentStatus: order.status }
      );
    }

    const res = await tx.order.update({
      where: { id: orderId },
      data: {
        status: "CANCELLED",
        cancellationReason: reason ?? "Cancelled by user",
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: "CANCELLED",
            note: reason ?? "Cancelled by user",
          },
        },
      },
      include: {
        restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
        items: true,
        statusHistory: { orderBy: { timestamp: "asc" } },
      },
    });
    return res;
  });

  return formatOrder(updated);
}

function formatOrder(order: {
  id: string;
  userId: string;
  restaurantId: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
  subtotalPaise: number;
  gstPaise: number;
  deliveryFeePaise: number;
  totalAmountPaise: number;
  etaMinutes: number;
  deliveryAddressSnapshot: Prisma.JsonValue | null;
  isSimulated: boolean;
  cancellationReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  restaurant: { id: string; name: string; city: string; cuisine: string };
  items: Array<{
    id: string;
    dishId: string;
    dishName: string;
    unitPricePaise: number;
    quantity: number;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string | null;
    timestamp: Date;
  }>;
}) {
  return {
    id: order.id,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    restaurant: order.restaurant,
    items: order.items.map((i) => ({
      id: i.id,
      dishId: i.dishId,
      name: i.dishName,
      unitPricePaise: i.unitPricePaise,
      unitPriceRupees: paiseToRupees(i.unitPricePaise),
      quantity: i.quantity,
      lineTotalPaise: i.unitPricePaise * i.quantity,
      lineTotalRupees: paiseToRupees(i.unitPricePaise * i.quantity),
    })),
    subtotalPaise: order.subtotalPaise,
    subtotalRupees: paiseToRupees(order.subtotalPaise),
    gstPaise: order.gstPaise,
    gstRupees: paiseToRupees(order.gstPaise),
    deliveryFeePaise: order.deliveryFeePaise,
    deliveryFeeRupees: paiseToRupees(order.deliveryFeePaise),
    totalPaise: order.totalAmountPaise,
    totalRupees: paiseToRupees(order.totalAmountPaise),
    etaMinutes: order.etaMinutes,
    deliveryAddress: order.deliveryAddressSnapshot,
    isSimulated: order.isSimulated,
    cancellationReason: order.cancellationReason,
    statusHistory: order.statusHistory.map((h) => ({
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      timestamp: h.timestamp.toISOString(),
    })),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}
