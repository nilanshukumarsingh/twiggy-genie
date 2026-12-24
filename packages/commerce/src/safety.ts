import {
  AppError,
  type Diet,
  type VegType,
  normalizeAllergens,
} from "@twiggy/shared";

export interface SafetyDishInput {
  id: string;
  name: string;
  vegType: VegType | string;
  jainFriendly: boolean;
  allergens: string[];
  allergenKnown?: boolean;
}

export interface SafetyProfileInput {
  diet: Diet | string;
  allergens: string[];
}

export interface SafetyCheckResult {
  allowed: boolean;
  warnings: string[];
  code?: "DIET_RESTRICTION" | "ALLERGEN_CONFLICT" | "ALLERGEN_INFORMATION_UNKNOWN";
  reason?: string;
  conflictingAllergens?: string[];
}

export const CROSS_CONTACT_DISCLAIMER =
  "Allergen checks use ingredient metadata only and cannot guarantee zero cross-contact in restaurant kitchens. Confirm severe allergies directly with the restaurant.";

export function evaluateDishSafety(
  dish: SafetyDishInput,
  profile: SafetyProfileInput
): SafetyCheckResult {
  const userAllergens = normalizeAllergens(profile.allergens);
  const dishAllergens = normalizeAllergens(dish.allergens);
  const warnings: string[] = [];

  // 1. Diet policy (hard constraint)
  if (profile.diet === "veg" && dish.vegType !== "veg") {
    return {
      allowed: false,
      warnings,
      code: "DIET_RESTRICTION",
      reason: `"${dish.name}" is classified as ${dish.vegType} and is not allowed for a vegetarian profile.`,
    };
  }

  if (profile.diet === "eggetarian" && dish.vegType === "nonveg") {
    return {
      allowed: false,
      warnings,
      code: "DIET_RESTRICTION",
      reason: `"${dish.name}" is classified as nonveg and is not allowed for an eggetarian profile.`,
    };
  }

  if (profile.diet === "jain" && (!dish.jainFriendly || dish.vegType !== "veg")) {
    return {
      allowed: false,
      warnings,
      code: "DIET_RESTRICTION",
      reason: `"${dish.name}" is not marked Jain-friendly and cannot be ordered on a Jain profile.`,
    };
  }

  // 2. Allergen policy (hard constraint)
  if (userAllergens.length > 0) {
    if (dish.allergenKnown === false) {
      return {
        allowed: false,
        warnings,
        code: "ALLERGEN_INFORMATION_UNKNOWN",
        reason: `Allergen information for "${dish.name}" is incomplete or unknown. Because your profile lists allergens (${userAllergens.join(", ")}), this item is blocked for safety.`,
      };
    }

    const conflicts = userAllergens.filter((a) => dishAllergens.includes(a));
    if (conflicts.length > 0) {
      return {
        allowed: false,
        warnings,
        code: "ALLERGEN_CONFLICT",
        conflictingAllergens: conflicts,
        reason: `"${dish.name}" contains ${conflicts.join(", ")}, which conflicts with your configured allergy exclusions.`,
      };
    }

    warnings.push(CROSS_CONTACT_DISCLAIMER);
  }

  return { allowed: true, warnings };
}

export function assertDishSafe(
  dish: SafetyDishInput,
  profile: SafetyProfileInput
): string[] {
  const result = evaluateDishSafety(dish, profile);
  if (!result.allowed && result.code) {
    throw new AppError(result.code, result.reason ?? "Item blocked by safety policy", 422, {
      dishId: dish.id,
      dishName: dish.name,
      ...(result.conflictingAllergens
        ? { conflictingAllergens: result.conflictingAllergens }
        : {}),
    });
  }
  return result.warnings;
}
