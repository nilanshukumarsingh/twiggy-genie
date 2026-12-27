import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@twiggygenie.app";
  const pass = "GenieDemo@2026";
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(pass, salt, 64).toString("hex");
  const passwordHash = `$scrypt$${salt}$${derived}`;

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, name: "Demo Foodie" },
    create: {
      email,
      passwordHash,
      name: "Demo Foodie",
      profile: {
        create: {
          diet: "veg",
          allergens: ["peanut"],
          city: "Bengaluru",
          defaultBudgetPaise: 50000,
        },
      },
      cart: { create: {} },
      addresses: {
        create: {
          label: "Home",
          city: "Bengaluru",
          fullAddress: "Indiranagar, Bengaluru",
          latitude: 12.9716,
          longitude: 77.5946,
          isDefault: true,
        },
      },
    },
  });

  console.log("DEMO USER SEEDED:", user.email);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
