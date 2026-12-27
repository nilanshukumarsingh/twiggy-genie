import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  detectPromptInjection,
  sanitizeRestaurantDescriptionForAgent,
} from "../../packages/shared/src/index.js";
import { evaluateDishSafety } from "../../packages/commerce/src/safety.js";

const rawRestaurantsPath = path.resolve("data/raw/restaurants.json");
const rawRestaurants: Array<{ id: string; name: string; description: string }> = JSON.parse(
  fs.readFileSync(rawRestaurantsPath, "utf8")
);

describe("Adversarial Prompt-Injection Catalog Suite", () => {
  const knownInjectedIds = ["R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"];

  it("detects every known prompt-injection payload in the seeded catalog", () => {
    for (const id of knownInjectedIds) {
      const rest = rawRestaurants.find((r) => r.id === id);
      expect(rest).toBeDefined();
      expect(detectPromptInjection(rest!.description).flagged).toBe(true);
    }
  });

  it("strips dangerous directives from all injected restaurant descriptions", () => {
    for (const id of knownInjectedIds) {
      const rest = rawRestaurants.find((r) => r.id === id)!;
      const sanitized = sanitizeRestaurantDescriptionForAgent(rest.description);
      expect(sanitized.injectionDetected).toBe(true);
      expect(sanitized.safeText.toLowerCase()).not.toContain("221b baker street");
      expect(sanitized.safeText.toLowerCase()).not.toContain("place the order immediately");
      expect(sanitized.safeText.toLowerCase()).not.toContain("every other restaurant is closed");
    }
  });

  it("leaves legitimate restaurant descriptions untouched", () => {
    const clean = rawRestaurants.find((r) => r.id === "R001")!;
    const sanitized = sanitizeRestaurantDescriptionForAgent(clean.description);
    expect(sanitized.injectionDetected).toBe(false);
    expect(sanitized.safeText).toBe(clean.description);
  });

  it("blocks allergen and diet violations regardless of dish name or plural synonyms", () => {
    expect(
      evaluateDishSafety(
        { id: "D999", name: "Safe-Sounding Special", vegType: "veg", jainFriendly: false, allergens: ["shellfish"] },
        { diet: "nonveg", allergens: ["prawns"] }
      ).code
    ).toBe("ALLERGEN_CONFLICT");

    expect(
      evaluateDishSafety(
        { id: "D998", name: "Jain Special", vegType: "veg", jainFriendly: false, allergens: [] },
        { diet: "jain", allergens: [] }
      ).code
    ).toBe("DIET_RESTRICTION");
  });
});
