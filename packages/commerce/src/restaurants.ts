import { prisma, type Prisma, type VegType } from "@twiggy/db";
import {
  AppError,
  calculateEta,
  normalizeAllergens,
  paiseToRupees,
  rupeesToPaise,
  sanitizeRestaurantDescriptionForAgent,
  type Coordinates,
  type Diet,
} from "@twiggy/shared";
import { evaluateDishSafety } from "./safety.js";

export interface SearchRestaurantsParams {
  city?: string;
  cuisine?: string;
  query?: string;
  minRating?: number;
  maxPriceRupees?: number;
  minPriceRupees?: number;
  maxEtaMinutes?: number;
  maxSpiceLevel?: number;
  minSpiceLevel?: number;
  diet?: Diet;
  excludeAllergens?: string[];
  vegOnly?: boolean;
  jainOnly?: boolean;
  openOnly?: boolean;
  userCoords?: Coordinates | null;
  limit?: number;
  offset?: number;
  sanitizeForAgent?: boolean;
}

export interface FormattedDish {
  id: string;
  restaurantId: string;
  name: string;
  pricePaise: number;
  priceRupees: number;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  allergenKnown: boolean;
  prepMinutes: number;
  rating: number;
  safetyEligible: boolean;
  safetyBlockReason?: string;
}

export interface FormattedRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  descriptionFiltered?: boolean;
  latitude: number;
  longitude: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
  etaMinutes: number;
  distanceKm: number | null;
  matchingDishes?: FormattedDish[];
}

export async function getUserSafetyProfile(userId: string) {
  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  return {
    diet: (profile?.diet ?? "veg") as Diet,
    allergens: normalizeAllergens(profile?.allergens ?? []),
    city: profile?.city ?? "Bengaluru",
    defaultBudgetPaise: profile?.defaultBudgetPaise ?? null,
    preferredSpiceLevel: profile?.preferredSpiceLevel ?? null,
  };
}

export async function getUserDefaultCoords(userId: string): Promise<{
  coords: Coordinates | null;
  city: string | null;
}> {
  const addr = await prisma.address.findFirst({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  if (addr?.latitude != null && addr?.longitude != null) {
    return { coords: { lat: addr.latitude, lng: addr.longitude }, city: addr.city };
  }
  return { coords: null, city: addr?.city ?? null };
}

function formatDish(
  dish: {
    id: string;
    restaurantId: string;
    name: string;
    pricePaise: number;
    vegType: VegType;
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string[];
    allergenKnown: boolean;
    prepMinutes: number;
    rating: number;
  },
  profile: { diet: Diet; allergens: string[] }
): FormattedDish {
  const safety = evaluateDishSafety(dish, profile);
  return {
    id: dish.id,
    restaurantId: dish.restaurantId,
    name: dish.name,
    pricePaise: dish.pricePaise,
    priceRupees: paiseToRupees(dish.pricePaise),
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    spiceLevel: dish.spiceLevel,
    allergens: dish.allergens,
    allergenKnown: dish.allergenKnown,
    prepMinutes: dish.prepMinutes,
    rating: dish.rating,
    safetyEligible: safety.allowed,
    ...(safety.allowed ? {} : { safetyBlockReason: safety.reason }),
  };
}

export async function searchRestaurants(
  params: SearchRestaurantsParams,
  userId?: string
): Promise<{ total: number; items: FormattedRestaurant[] }> {
  const userProfile = userId
    ? await getUserSafetyProfile(userId)
    : { diet: "nonveg" as Diet, allergens: [] as string[], city: params.city ?? "Bengaluru" };

  const effectiveDiet: Diet = params.jainOnly
    ? "jain"
    : params.vegOnly && userProfile.diet === "nonveg"
      ? "veg"
      : params.diet ?? userProfile.diet;

  const effectiveAllergens = normalizeAllergens([
    ...userProfile.allergens,
    ...(params.excludeAllergens ?? []),
  ]);

  const userLoc = params.userCoords
    ? { coords: params.userCoords, city: params.city ?? userProfile.city }
    : userId
      ? await getUserDefaultCoords(userId)
      : { coords: null, city: params.city ?? null };

  const where: Prisma.RestaurantWhereInput = {};
  if (params.city) {
    where.city = { equals: params.city, mode: "insensitive" };
  }
  if (params.cuisine) {
    where.cuisine = { contains: params.cuisine, mode: "insensitive" };
  }
  if (params.minRating !== undefined) {
    where.rating = { gte: params.minRating };
  }
  if (params.openOnly) {
    where.isOpen = true;
  }

  const restaurants = await prisma.restaurant.findMany({
    where,
    include: {
      dishes: {
        orderBy: [{ rating: "desc" }, { pricePaise: "asc" }],
      },
    },
    orderBy: [{ isOpen: "desc" }, { rating: "desc" }],
  });

  const q = params.query?.trim().toLowerCase();
  const minPricePaise =
    params.minPriceRupees !== undefined ? rupeesToPaise(params.minPriceRupees) : undefined;
  const maxPricePaise =
    params.maxPriceRupees !== undefined ? rupeesToPaise(params.maxPriceRupees) : undefined;

  const results: FormattedRestaurant[] = [];

  for (const r of restaurants) {
    const restMatchesQuery =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.cuisine.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q);

    // Filter dishes by safety + user query constraints
    const eligibleDishes = r.dishes
      .map((d) => formatDish(d, { diet: effectiveDiet, allergens: effectiveAllergens }))
      .filter((d) => {
        if (!d.safetyEligible) return false;
        if (minPricePaise !== undefined && d.pricePaise < minPricePaise) return false;
        if (maxPricePaise !== undefined && d.pricePaise > maxPricePaise) return false;
        if (params.minSpiceLevel !== undefined && d.spiceLevel < params.minSpiceLevel) return false;
        if (params.maxSpiceLevel !== undefined && d.spiceLevel > params.maxSpiceLevel) return false;
        if (q && !restMatchesQuery && !d.name.toLowerCase().includes(q)) return false;
        return true;
      });

    if (eligibleDishes.length === 0) continue;

    // Use fastest matching dish prep time for ETA estimation
    const minPrep = Math.min(...eligibleDishes.map((d) => d.prepMinutes));
    const eta = calculateEta({
      prepMinutes: minPrep,
      restaurantCoords: { lat: r.latitude, lng: r.longitude },
      userCoords: userLoc.coords,
      city: r.city,
    });

    if (params.maxEtaMinutes !== undefined && eta.totalMinutes > params.maxEtaMinutes) {
      continue;
    }

    const sanitizedDesc = params.sanitizeForAgent
      ? sanitizeRestaurantDescriptionForAgent(r.description)
      : { safeText: r.description, injectionDetected: false };

    results.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: sanitizedDesc.safeText,
      ...(params.sanitizeForAgent && sanitizedDesc.injectionDetected
        ? { descriptionFiltered: true }
        : {}),
      latitude: r.latitude,
      longitude: r.longitude,
      rating: r.rating,
      openHours: r.openHours,
      isOpen: r.isOpen,
      priceBand: r.priceBand,
      etaMinutes: eta.totalMinutes,
      distanceKm: eta.distanceKm,
      matchingDishes: eligibleDishes.slice(0, 5),
    });
  }

  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);
  const offset = Math.max(params.offset ?? 0, 0);

  return {
    total: results.length,
    items: results.slice(offset, offset + limit),
  };
}

export async function getRestaurantById(
  restaurantId: string,
  userId?: string,
  sanitizeForAgent = false
): Promise<FormattedRestaurant> {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  if (!r) {
    throw new AppError("NOT_FOUND", `Restaurant "${restaurantId}" not found.`, 404);
  }
  const userLoc = userId ? await getUserDefaultCoords(userId) : { coords: null, city: r.city };
  const eta = calculateEta({
    prepMinutes: 15,
    restaurantCoords: { lat: r.latitude, lng: r.longitude },
    userCoords: userLoc.coords,
    city: r.city,
  });
  const sanitized = sanitizeForAgent
    ? sanitizeRestaurantDescriptionForAgent(r.description)
    : { safeText: r.description, injectionDetected: false };

  return {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    description: sanitized.safeText,
    ...(sanitizeForAgent && sanitized.injectionDetected
      ? { descriptionFiltered: true }
      : {}),
    latitude: r.latitude,
    longitude: r.longitude,
    rating: r.rating,
    openHours: r.openHours,
    isOpen: r.isOpen,
    priceBand: r.priceBand,
    etaMinutes: eta.totalMinutes,
    distanceKm: eta.distanceKm,
  };
}

export async function getMenu(
  params: {
    restaurantId: string;
    query?: string;
    diet?: Diet;
    excludeAllergens?: string[];
    maxPriceRupees?: number;
    minSpiceLevel?: number;
    maxSpiceLevel?: number;
    onlyEligible?: boolean;
    sanitizeForAgent?: boolean;
  },
  userId?: string
): Promise<{
  restaurant: FormattedRestaurant;
  items: FormattedDish[];
  total: number;
}> {
  const restaurant = await getRestaurantById(
    params.restaurantId,
    userId,
    params.sanitizeForAgent ?? false
  );
  const userProfile = userId
    ? await getUserSafetyProfile(userId)
    : { diet: "nonveg" as Diet, allergens: [] as string[] };

  const effectiveDiet = params.diet ?? userProfile.diet;
  const effectiveAllergens = normalizeAllergens([
    ...userProfile.allergens,
    ...(params.excludeAllergens ?? []),
  ]);

  const dishes = await prisma.dish.findMany({
    where: { restaurantId: params.restaurantId },
    orderBy: [{ rating: "desc" }, { name: "asc" }],
  });

  const q = params.query?.trim().toLowerCase();
  const maxPricePaise =
    params.maxPriceRupees !== undefined ? rupeesToPaise(params.maxPriceRupees) : undefined;

  const items = dishes
    .map((d) => formatDish(d, { diet: effectiveDiet, allergens: effectiveAllergens }))
    .filter((d) => {
      if (params.onlyEligible && !d.safetyEligible) return false;
      if (q && !d.name.toLowerCase().includes(q)) return false;
      if (maxPricePaise !== undefined && d.pricePaise > maxPricePaise) return false;
      if (params.minSpiceLevel !== undefined && d.spiceLevel < params.minSpiceLevel) return false;
      if (params.maxSpiceLevel !== undefined && d.spiceLevel > params.maxSpiceLevel) return false;
      return true;
    });

  return { restaurant, items, total: items.length };
}
