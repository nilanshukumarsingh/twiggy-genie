import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient, VegType } from "@prisma/client";
import { z } from "zod";
import { normalizeAllergens, rupeesToPaise } from "@twiggy/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const rawDir = path.join(repoRoot, "data/raw");

const RawRestaurantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  cuisine: z.string().min(1),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number().min(0).max(5),
  open_hours: z.string().min(1),
  is_open: z.boolean(),
  price_band: z.number().int().min(1).max(4),
});

const RawDishSchema = z.object({
  id: z.string().min(1),
  restaurant_id: z.string().min(1),
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  price: z.number().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
});

const prisma = new PrismaClient();

async function main() {
  const restaurantsPath = path.join(rawDir, "restaurants.json");
  const dishesPath = path.join(rawDir, "dishes.json");

  if (!fs.existsSync(restaurantsPath) || !fs.existsSync(dishesPath)) {
    throw new Error(
      `Dataset files not found in ${rawDir}. Place restaurants.json and dishes.json in data/raw/.`
    );
  }

  const restaurantsRaw = z
    .array(RawRestaurantSchema)
    .parse(JSON.parse(fs.readFileSync(restaurantsPath, "utf8")));
  const dishesRaw = z
    .array(RawDishSchema)
    .parse(JSON.parse(fs.readFileSync(dishesPath, "utf8")));

  console.log(
    `Seeding ${restaurantsRaw.length} restaurants and ${dishesRaw.length} dishes (idempotent)...`
  );

  // Batch upsert restaurants
  for (const r of restaurantsRaw) {
    await prisma.restaurant.upsert({
      where: { id: r.id },
      update: {
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        latitude: r.lat,
        longitude: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
      },
      create: {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        latitude: r.lat,
        longitude: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
      },
    });
  }

  // Validate restaurant references before inserting dishes
  const validRestaurantIds = new Set(restaurantsRaw.map((r) => r.id));
  for (const d of dishesRaw) {
    if (!validRestaurantIds.has(d.restaurant_id)) {
      throw new Error(`Orphan dish ${d.id} references unknown restaurant ${d.restaurant_id}`);
    }
  }

  // Upsert dishes in chunks for speed and stability
  const chunkSize = 100;
  for (let i = 0; i < dishesRaw.length; i += chunkSize) {
    const chunk = dishesRaw.slice(i, i + chunkSize);
    await prisma.$transaction(
      chunk.map((d) => {
        const allergens = normalizeAllergens(d.allergens);
        return prisma.dish.upsert({
          where: { id: d.id },
          update: {
            restaurantId: d.restaurant_id,
            name: d.name,
            pricePaise: rupeesToPaise(d.price),
            vegType: d.veg_type as VegType,
            jainFriendly: d.jain_friendly,
            spiceLevel: d.spice_level,
            allergens,
            allergenKnown: true,
            prepMinutes: d.prep_minutes,
            rating: d.rating,
          },
          create: {
            id: d.id,
            restaurantId: d.restaurant_id,
            name: d.name,
            description: "",
            pricePaise: rupeesToPaise(d.price),
            vegType: d.veg_type as VegType,
            jainFriendly: d.jain_friendly,
            spiceLevel: d.spice_level,
            allergens,
            allergenKnown: true,
            prepMinutes: d.prep_minutes,
            rating: d.rating,
          },
        });
      })
    );
  }

  const [rCount, dCount] = await Promise.all([
    prisma.restaurant.count(),
    prisma.dish.count(),
  ]);
  console.log(`Seed complete: ${rCount} restaurants, ${dCount} dishes in database.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
