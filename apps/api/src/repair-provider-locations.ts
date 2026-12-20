import { prisma } from "./lib/prisma.js";
import { isLegacyDelhiFallback } from "@dailyhelpz/shared";

// Idempotent cleanup for records saved by the former Delhi signup fallback.
async function main() {
  const candidates = await prisma.provider.findMany({
    where: {
      OR: [
        { latitude: 28.6145, longitude: 77.21 },
        { latitude: 28.6139, longitude: 77.209 },
      ],
    },
    select: { id: true, addressLabel: true, latitude: true, longitude: true },
  });
  let repaired = 0;
  for (const provider of candidates) {
    if (!isLegacyDelhiFallback(provider.latitude, provider.longitude, provider.addressLabel)) continue;
    await prisma.provider.update({
      where: { id: provider.id },
      data: { latitude: null, longitude: null },
    });
    repaired += 1;
  }
  console.log(`Cleared ${repaired} legacy Delhi provider coordinates.`);
}

main()
  .catch((error) => {
    console.error("Provider location cleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
