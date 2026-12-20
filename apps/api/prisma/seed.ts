import "dotenv/config";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${key}`;
}

async function main() {
  console.log("Cleaning legacy hardcoded demo family/users and seeding service providers...");

  await prisma.family.deleteMany({
    where: { id: "fam_sharma" },
  });
  await prisma.user.deleteMany({
    where: {
      id: { in: ["user_meera", "user_aarav", "user_priya", "user_rohan"] },
    },
  });

  // Remove legacy sample provider if unused
  await prisma.provider.deleteMany({
    where: { id: "prov_harbor_care", tasks: { none: {} } },
  });

  // 4 Real Service-Tagged Provider Contacts (preserving user-provided phone numbers & emails, without personal names)
  const demoProviderPasswordHash = hashPassword("DailyHelpz@2026");
  const serviceProviders = [
    {
      id: "prov_greenwood_clinic",
      name: "Greenwood Community Clinic",
      email: "vivekchaurasiya9589@gmail.com",
      passwordHash: demoProviderPasswordHash,
      category: "MEDICAL_VISIT_COORDINATION",
      serviceTag: "Medical & Clinic",
      addressLabel: "142 Oakridge Ave, Sector 14",
      phoneLabel: "+919589062061",
      serviceArea: "Sector 10 - 18 (5 km radius)",
      operatingHours: "8:00 AM - 8:00 PM",
      hourlyRateLabel: "Consultation from Rs. 300",
      bio: "Step-free community clinic supporting senior checkups and morning visits.",
      latitude: 28.6139,
      longitude: 77.209,
      isDemoData: false,
      availabilityLabel: "Morning & afternoon slots · SMS booking",
    },
    {
      id: "prov_care_ride",
      name: "CareRide Mobility Partner",
      email: "aringupta2244@gmail.com",
      passwordHash: demoProviderPasswordHash,
      category: "TRANSPORT_ASSISTANCE",
      serviceTag: "Transport & Rides",
      addressLabel: "Metro Gate 2 Stand, Sector 12",
      phoneLabel: "+917389979488",
      serviceArea: "Citywide pickup & clinic drops",
      operatingHours: "6:00 AM - 11:00 PM",
      hourlyRateLabel: "Base fare Rs. 150 + Rs. 15/km",
      bio: "Assisted local cab & senior-friendly pickup service.",
      latitude: 28.6165,
      longitude: 77.212,
      isDemoData: false,
      availabilityLabel: "Pickup within 15 mins · SMS + Call",
    },
    {
      id: "prov_home_assist",
      name: "HomeAssist Household Care",
      email: "dargarkrish@gmail.com",
      passwordHash: demoProviderPasswordHash,
      category: "HOUSEHOLD_HELP",
      serviceTag: "Household & Repairs",
      addressLabel: "24 Market Lane, Block B",
      phoneLabel: "+919039750460",
      serviceArea: "Sectors 1 - 20",
      operatingHours: "8:00 AM - 9:00 PM",
      hourlyRateLabel: "Visit charge Rs. 250",
      bio: "Verified plumbing, electrical, grocery, and home maintenance support.",
      latitude: 28.6115,
      longitude: 77.2055,
      isDemoData: false,
      availabilityLabel: "Plumbing, electrical & home help",
    },
    {
      id: "prov_rapid_aid",
      name: "RapidAid Urgent Support",
      email: "om31batham10@gmail.com",
      passwordHash: demoProviderPasswordHash,
      category: "URGENT_CONCERN",
      serviceTag: "Urgent & Emergency",
      addressLabel: "City Care Hub, Ring Road",
      phoneLabel: "+919424316742",
      serviceArea: "24/7 Rapid Response Zone",
      operatingHours: "24/7",
      hourlyRateLabel: "Priority dispatch",
      bio: "Immediate coordination & local urgent response partner.",
      latitude: 28.618,
      longitude: 77.215,
      isDemoData: false,
      availabilityLabel: "24/7 Urgent response contact",
    },
  ];

  for (const provider of serviceProviders) {
    await prisma.provider.upsert({
      where: { id: provider.id },
      update: provider,
      create: provider,
    });
  }

  console.log("DailyHelpz service providers seed completed.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
