import { prisma, type FulfillmentType } from "@twiggy/db";
import {
  AppError,
  DEFAULT_DELIVERY_FEE_PAISE,
  FREE_DELIVERY_THRESHOLD_PAISE,
  GST_RATE_BPS,
  HIGH_VALUE_THRESHOLD_PAISE,
  calculateEta,
  calculateGstPaise,
  paiseToRupees,
} from "@twiggy/shared";
import { assertDishSafe, CROSS_CONTACT_DISCLAIMER } from "./safety.js";
import { getUserDefaultCoords, getUserSafetyProfile } from "./restaurants.js";

export interface CartView {
  cartId: string;
  version: number;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    rating: number;
  } | null;
  items: Array<{
    id: string;
    dishId: string;
    name: string;
    quantity: number;
    unitPricePaise: number;
    unitPriceRupees: number;
    lineTotalPaise: number;
    lineTotalRupees: number;
    vegType: string;
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string[];
    prepMinutes: number;
  }>;
  itemCount: number;
  subtotalPaise: number;
  subtotalRupees: number;
  gstPaise: number;
  gstRupees: number;
  deliveryFeePaise: number;
  deliveryFeeRupees: number;
  totalPaise: number;
  totalRupees: number;
  etaMinutes: number | null;
  requiresHighValueApproval: boolean;
  warnings: string[];
}

export function computeCartTotals(params: {
  subtotalPaise: number;
  fulfillmentType?: FulfillmentType;
}): {
  subtotalPaise: number;
  gstPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  requiresHighValueApproval: boolean;
} {
  const { subtotalPaise, fulfillmentType = "DELIVERY" } = params;
  if (subtotalPaise <= 0) {
    return {
      subtotalPaise: 0,
      gstPaise: 0,
      deliveryFeePaise: 0,
      totalPaise: 0,
      requiresHighValueApproval: false,
    };
  }
  const gstPaise = calculateGstPaise(subtotalPaise, GST_RATE_BPS);
  const deliveryFeePaise =
    fulfillmentType !== "DELIVERY" || subtotalPaise >= FREE_DELIVERY_THRESHOLD_PAISE
      ? 0
      : DEFAULT_DELIVERY_FEE_PAISE;
  const totalPaise = subtotalPaise + gstPaise + deliveryFeePaise;
  return {
    subtotalPaise,
    gstPaise,
    deliveryFeePaise,
    totalPaise,
    requiresHighValueApproval: totalPaise > HIGH_VALUE_THRESHOLD_PAISE,
  };
}

export async function ensureCart(userId: string) {
  let cart = await prisma.cart.findUnique({ where: { userId } });
  if (!cart) {
    cart = await prisma.cart.create({ data: { userId } });
  }
  return cart;
}

export async function getCart(
  userId: string,
  fulfillmentType: FulfillmentType = "DELIVERY"
): Promise<CartView> {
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

  if (!cart || cart.items.length === 0) {
    const ensured = cart ?? (await ensureCart(userId));
    return {
      cartId: ensured.id,
      version: ensured.version,
      restaurant: null,
      items: [],
      itemCount: 0,
      subtotalPaise: 0,
      subtotalRupees: 0,
      gstPaise: 0,
      gstRupees: 0,
      deliveryFeePaise: 0,
      deliveryFeeRupees: 0,
      totalPaise: 0,
      totalRupees: 0,
      etaMinutes: null,
      requiresHighValueApproval: false,
      warnings: [],
    };
  }

  const profile = await getUserSafetyProfile(userId);
  const warnings: string[] = [];
  if (profile.allergens.length > 0) {
    warnings.push(CROSS_CONTACT_DISCLAIMER);
  }
  if (cart.restaurant && !cart.restaurant.isOpen) {
    warnings.push(`${cart.restaurant.name} is currently closed and cannot accept orders.`);
  }

  let subtotalPaise = 0;
  let itemCount = 0;
  let maxPrep = 10;

  const items = cart.items.map((ci) => {
    const lineTotalPaise = ci.dish.pricePaise * ci.quantity;
    subtotalPaise += lineTotalPaise;
    itemCount += ci.quantity;
    if (ci.dish.prepMinutes > maxPrep) maxPrep = ci.dish.prepMinutes;
    return {
      id: ci.id,
      dishId: ci.dishId,
      name: ci.dish.name,
      quantity: ci.quantity,
      unitPricePaise: ci.dish.pricePaise,
      unitPriceRupees: paiseToRupees(ci.dish.pricePaise),
      lineTotalPaise,
      lineTotalRupees: paiseToRupees(lineTotalPaise),
      vegType: ci.dish.vegType,
      jainFriendly: ci.dish.jainFriendly,
      spiceLevel: ci.dish.spiceLevel,
      allergens: ci.dish.allergens,
      prepMinutes: ci.dish.prepMinutes,
    };
  });

  const totals = computeCartTotals({ subtotalPaise, fulfillmentType });
  if (totals.requiresHighValueApproval) {
    warnings.push(
      "This order exceeds INR 2,000 and requires an explicit high-value confirmation step before placing."
    );
  }

  let etaMinutes: number | null = null;
  if (cart.restaurant) {
    const loc = await getUserDefaultCoords(userId);
    const eta = calculateEta({
      prepMinutes: maxPrep,
      restaurantCoords: { lat: cart.restaurant.latitude, lng: cart.restaurant.longitude },
      userCoords: loc.coords,
      city: cart.restaurant.city,
    });
    etaMinutes = eta.totalMinutes;
  }

  return {
    cartId: cart.id,
    version: cart.version,
    restaurant: cart.restaurant
      ? {
          id: cart.restaurant.id,
          name: cart.restaurant.name,
          city: cart.restaurant.city,
          cuisine: cart.restaurant.cuisine,
          isOpen: cart.restaurant.isOpen,
          rating: cart.restaurant.rating,
        }
      : null,
    items,
    itemCount,
    subtotalPaise: totals.subtotalPaise,
    subtotalRupees: paiseToRupees(totals.subtotalPaise),
    gstPaise: totals.gstPaise,
    gstRupees: paiseToRupees(totals.gstPaise),
    deliveryFeePaise: totals.deliveryFeePaise,
    deliveryFeeRupees: paiseToRupees(totals.deliveryFeePaise),
    totalPaise: totals.totalPaise,
    totalRupees: paiseToRupees(totals.totalPaise),
    etaMinutes,
    requiresHighValueApproval: totals.requiresHighValueApproval,
    warnings,
  };
}

export async function addToCart(
  userId: string,
  input: {
    dishId: string;
    quantity?: number;
    replaceCart?: boolean;
    setQuantity?: boolean;
  }
): Promise<CartView> {
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Quantity must be a whole number between 1 and 50.",
      400
    );
  }

  const dish = await prisma.dish.findUnique({
    where: { id: input.dishId },
    include: { restaurant: true },
  });
  if (!dish) {
    throw new AppError("DISH_NOT_FOUND", `Dish "${input.dishId}" was not found.`, 404);
  }

  if (!dish.restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      `${dish.restaurant.name} is currently closed and cannot accept orders.`,
      409,
      { restaurantId: dish.restaurant.id, restaurantName: dish.restaurant.name }
    );
  }

  // Enforce server-side diet & allergen policy BEFORE mutating cart
  const profile = await getUserSafetyProfile(userId);
  assertDishSafe(dish, profile);

  await prisma.$transaction(async (tx) => {
    let cart = await tx.cart.findUnique({
      where: { userId },
      include: { items: true },
    });
    if (!cart) {
      cart = await tx.cart.create({
        data: { userId },
        include: { items: true },
      });
    }

    if (
      cart.restaurantId &&
      cart.restaurantId !== dish.restaurantId &&
      cart.items.length > 0
    ) {
      if (!input.replaceCart) {
        throw new AppError(
          "RESTAURANT_MISMATCH",
          "Your cart currently contains items from another restaurant. Confirm replacing the cart to switch restaurants.",
          409,
          {
            currentRestaurantId: cart.restaurantId,
            requestedRestaurantId: dish.restaurantId,
          }
        );
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    const existing = await tx.cartItem.findUnique({
      where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
    });

    if (existing) {
      const nextQty = input.setQuantity ? quantity : existing.quantity + quantity;
      if (nextQty > 50) {
        throw new AppError("VALIDATION_ERROR", "Maximum quantity per dish is 50.", 400);
      }
      await tx.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQty },
      });
    } else {
      await tx.cartItem.create({
        data: { cartId: cart.id, dishId: dish.id, quantity },
      });
    }

    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurantId: dish.restaurantId,
        version: { increment: 1 },
      },
    });
  });

  return getCart(userId);
}

export async function updateCartItemQuantity(
  userId: string,
  cartItemId: string,
  quantity: number
): Promise<CartView> {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Quantity must be a whole number between 0 and 50.",
      400
    );
  }

  await prisma.$transaction(async (tx) => {
    const item = await tx.cartItem.findUnique({
      where: { id: cartItemId },
      include: { cart: true, dish: { include: { restaurant: true } } },
    });
    if (!item || item.cart.userId !== userId) {
      throw new AppError("NOT_FOUND", "Cart item not found.", 404);
    }

    if (quantity === 0) {
      await tx.cartItem.delete({ where: { id: cartItemId } });
      const remaining = await tx.cartItem.count({ where: { cartId: item.cartId } });
      await tx.cart.update({
        where: { id: item.cartId },
        data: {
          version: { increment: 1 },
          ...(remaining === 0 ? { restaurantId: null } : {}),
        },
      });
    } else {
      const profile = await getUserSafetyProfile(userId);
      assertDishSafe(item.dish, profile);
      await tx.cartItem.update({
        where: { id: cartItemId },
        data: { quantity },
      });
      await tx.cart.update({
        where: { id: item.cartId },
        data: { version: { increment: 1 } },
      });
    }
  });

  return getCart(userId);
}

export async function removeCartItem(userId: string, cartItemId: string): Promise<CartView> {
  return updateCartItemQuantity(userId, cartItemId, 0);
}

export async function clearCart(userId: string): Promise<CartView> {
  const cart = await prisma.cart.findUnique({ where: { userId } });
  if (cart) {
    await prisma.$transaction([
      prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
      prisma.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null, version: { increment: 1 } },
      }),
    ]);
  }
  return getCart(userId);
}
