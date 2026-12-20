import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Removing legacy demo/seed records...");

  await prisma.family.deleteMany({
    where: { id: "fam_sharma" },
  });
  await prisma.user.deleteMany({
    where: {
      id: { in: ["user_meera", "user_aarav", "user_priya", "user_rohan"] },
    },
  });
  await prisma.provider.deleteMany({
    where: {
      id: {
        in: [
          "prov_harbor_care",
          "prov_greenwood_clinic",
          "prov_care_ride",
          "prov_home_assist",
          "prov_rapid_aid",
        ],
      },
      tasks: { none: {} },
    },
  });

  console.log("Database cleaned of hardcoded seed data. Real accounts & providers can be created via /auth.");
}

main()
  .catch((err) => {
    console.error("Seed cleanup error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
