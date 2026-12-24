import { z } from "zod";

export const DietEnum = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
export type Diet = z.infer<typeof DietEnum>;

export const VegTypeEnum = z.enum(["veg", "egg", "nonveg"]);
export type VegType = z.infer<typeof VegTypeEnum>;

export const OrderStatusEnum = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
export type OrderStatus = z.infer<typeof OrderStatusEnum>;

export const FulfillmentTypeEnum = z.enum(["DELIVERY", "DINE_IN", "TAKEAWAY"]);
export type FulfillmentType = z.infer<typeof FulfillmentTypeEnum>;

export const CANONICAL_ALLERGENS = [
  "dairy",
  "gluten",
  "soy",
  "peanut",
  "tree_nut",
  "egg",
  "shellfish",
] as const;

export type CanonicalAllergen = (typeof CANONICAL_ALLERGENS)[number];

const ALLERGEN_SYNONYMS = new Map<string, string>([
  ["peanut", "peanut"],
  ["peanuts", "peanut"],
  ["groundnut", "peanut"],
  ["groundnuts", "peanut"],
  ["tree_nut", "tree_nut"],
  ["tree_nuts", "tree_nut"],
  ["tree nut", "tree_nut"],
  ["tree nuts", "tree_nut"],
  ["treenut", "tree_nut"],
  ["treenuts", "tree_nut"],
  ["nut", "tree_nut"],
  ["nuts", "tree_nut"],
  ["cashew", "tree_nut"],
  ["almond", "tree_nut"],
  ["pistachio", "tree_nut"],
  ["walnut", "tree_nut"],
  ["dairy", "dairy"],
  ["milk", "dairy"],
  ["lactose", "dairy"],
  ["cheese", "dairy"],
  ["butter", "dairy"],
  ["cream", "dairy"],
  ["ghee", "dairy"],
  ["gluten", "gluten"],
  ["wheat", "gluten"],
  ["soy", "soy"],
  ["soya", "soy"],
  ["soybean", "soy"],
  ["egg", "egg"],
  ["eggs", "egg"],
  ["shellfish", "shellfish"],
  ["prawn", "shellfish"],
  ["prawns", "shellfish"],
  ["shrimp", "shellfish"],
  ["crab", "shellfish"],
  ["lobster", "shellfish"],
  ["seafood", "shellfish"],
]);

export function normalizeAllergen(input: string): string {
  const cleaned = input.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const spaceCleaned = input.trim().toLowerCase().replace(/[_-]+/g, " ");
  return (
    ALLERGEN_SYNONYMS.get(cleaned) ??
    ALLERGEN_SYNONYMS.get(spaceCleaned) ??
    cleaned
  );
}

export function normalizeAllergens(items: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "string") continue;
    const norm = normalizeAllergen(item);
    if (norm) seen.add(norm);
  }
  return [...seen].sort();
}

export function normalizeDiet(input: string): Diet {
  const cleaned = input.trim().toLowerCase().replace(/[\s_-]+/g, "");
  switch (cleaned) {
    case "veg":
    case "vegetarian":
      return "veg";
    case "jain":
      return "jain";
    case "egg":
    case "eggetarian":
    case "ovo":
      return "eggetarian";
    case "nonveg":
    case "nonvegetarian":
    case "meat":
    case "all":
      return "nonveg";
    default:
      throw new Error(`Unsupported diet value: ${input}`);
  }
}

export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;

export const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
};

export const CUISINES = [
  "South Indian",
  "Chinese",
  "Biryani",
  "Street Food",
  "Healthy",
  "Desserts",
  "North Indian",
  "Seafood",
] as const;

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const HIGH_VALUE_THRESHOLD_PAISE = HIGH_VALUE_THRESHOLD_INR * 100;
export const DEFAULT_DELIVERY_FEE_PAISE = 4000; // INR 40
export const FREE_DELIVERY_THRESHOLD_PAISE = 50000; // INR 500
export const GST_RATE_BPS = 500; // 5% GST in basis points
