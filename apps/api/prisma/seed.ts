import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { DEMO_FAMILY_ID, DEMO_USERS } from "@dailyhelpz/shared";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding DailyHelpz demo data...");

  // 1. Users (fictional demo personas)
  const meera = await prisma.user.upsert({
    where: { id: DEMO_USERS.MEERA },
    update: {},
    create: {
      id: DEMO_USERS.MEERA,
      displayName: "Meera Sharma",
      email: "meera.sharma@demo.dailyhelpz.local",
    },
  });

  const aarav = await prisma.user.upsert({
    where: { id: DEMO_USERS.AARAV },
    update: {},
    create: {
      id: DEMO_USERS.AARAV,
      displayName: "Aarav Sharma",
      email: "aarav.sharma@demo.dailyhelpz.local",
    },
  });

  const priya = await prisma.user.upsert({
    where: { id: DEMO_USERS.PRIYA },
    update: {},
    create: {
      id: DEMO_USERS.PRIYA,
      displayName: "Priya Nair",
      email: "priya.nair@demo.dailyhelpz.local",
    },
  });

  const rohan = await prisma.user.upsert({
    where: { id: DEMO_USERS.ROHAN },
    update: {},
    create: {
      id: DEMO_USERS.ROHAN,
      displayName: "Rohan Sharma",
      email: "rohan.sharma@demo.dailyhelpz.local",
    },
  });

  // 2. Family
  const family = await prisma.family.upsert({
    where: { id: DEMO_FAMILY_ID },
    update: {},
    create: {
      id: DEMO_FAMILY_ID,
      name: "Sharma Family",
    },
  });

  // 3. Memberships
  await prisma.familyMembership.upsert({
    where: { familyId_userId: { familyId: family.id, userId: aarav.id } },
    update: {},
    create: {
      familyId: family.id,
      userId: aarav.id,
      role: "COORDINATOR",
      status: "ACTIVE",
    },
  });

  await prisma.familyMembership.upsert({
    where: { familyId_userId: { familyId: family.id, userId: meera.id } },
    update: {},
    create: {
      familyId: family.id,
      userId: meera.id,
      role: "MEMBER",
      status: "ACTIVE",
    },
  });

  await prisma.familyMembership.upsert({
    where: { familyId_userId: { familyId: family.id, userId: priya.id } },
    update: {},
    create: {
      familyId: family.id,
      userId: priya.id,
      role: "TRUSTED_CONTACT",
      status: "ACTIVE",
    },
  });

  await prisma.familyMembership.upsert({
    where: { familyId_userId: { familyId: family.id, userId: rohan.id } },
    update: {},
    create: {
      familyId: family.id,
      userId: rohan.id,
      role: "MEMBER",
      status: "ACTIVE",
    },
  });

  // 4. Member Profiles
  const meeraProfile = await prisma.memberProfile.upsert({
    where: { id: "prof_meera" },
    update: {
      preferredClinicLabel: "Greenwood Community Clinic (Demo)",
      accessibilityNeeds: "Step-free ground-floor access",
      preferredTimeWindow: "9:00 AM - 11:30 AM",
    },
    create: {
      id: "prof_meera",
      familyId: family.id,
      userId: meera.id,
      displayName: "Meera Sharma",
      relationshipLabel: "Parent (Mother)",
      preferredContactMethod: "Phone call or large-text app alert",
      assistanceNotes:
        "Prefers morning clinic visits (9:00 AM - 11:30 AM) and step-free ground-floor access.",
      preferredClinicLabel: "Greenwood Community Clinic (Demo)",
      accessibilityNeeds: "Step-free ground-floor access",
      preferredTimeWindow: "9:00 AM - 11:30 AM",
      emergencyContactPhone: "+1-555-0101 (Demo)",
    },
  });

  await prisma.memberProfile.upsert({
    where: { id: "prof_aarav" },
    update: {},
    create: {
      id: "prof_aarav",
      familyId: family.id,
      userId: aarav.id,
      displayName: "Aarav Sharma",
      relationshipLabel: "Adult Child (Coordinator)",
      preferredContactMethod: "In-app notification",
      emergencyContactPhone: "+1-555-0102 (Demo)",
    },
  });

  await prisma.memberProfile.upsert({
    where: { id: "prof_priya" },
    update: {},
    create: {
      id: "prof_priya",
      familyId: family.id,
      userId: priya.id,
      displayName: "Priya Nair",
      relationshipLabel: "Trusted Neighbor",
      preferredContactMethod: "SMS / In-app alert",
      emergencyContactPhone: "+91-98100-00103",
    },
  });

  const rohanProfile = await prisma.memberProfile.upsert({
    where: { id: "prof_rohan" },
    update: {},
    create: {
      id: "prof_rohan",
      familyId: family.id,
      userId: rohan.id,
      displayName: "Rohan Sharma",
      relationshipLabel: "Adult Child (Member)",
      preferredContactMethod: "SMS / Phone call",
      assistanceNotes: "Handles household repairs and evening errands.",
      preferredTimeWindow: "6:00 PM - 8:30 PM",
      emergencyContactPhone: "+91-98100-00104",
    },
  });

  // Ensure Rohan has CONTACT_COORDINATION so he can also book services
  const rohanConsents = await prisma.consentGrant.count({
    where: { familyId: family.id, subjectProfileId: rohanProfile.id },
  });
  if (rohanConsents === 0) {
    await prisma.consentGrant.createMany({
      data: [
        {
          familyId: family.id,
          subjectProfileId: rohanProfile.id,
          granteeUserId: aarav.id,
          scope: "CONTACT_COORDINATION",
          purpose:
            "Allow DailyHelpz to coordinate household and transport requests for Rohan.",
          status: "GRANTED",
        },
        {
          familyId: family.id,
          subjectProfileId: rohanProfile.id,
          granteeUserId: aarav.id,
          scope: "ASSISTANCE_NOTES",
          purpose: "Allow planner to read Rohan's evening scheduling preference.",
          status: "GRANTED",
        },
      ],
    });
  }

  // 5. Scoped Consent Grants for Meera -> Aarav
  const existingConsents = await prisma.consentGrant.count({
    where: { familyId: family.id, subjectProfileId: meeraProfile.id },
  });

  if (existingConsents === 0) {
    await prisma.consentGrant.createMany({
      data: [
        {
          familyId: family.id,
          subjectProfileId: meeraProfile.id,
          granteeUserId: aarav.id,
          scope: "ASSISTANCE_NOTES",
          purpose:
            "Allow Aarav and the coordinator planner to read Meera's scheduling and accessibility preferences.",
          status: "GRANTED",
        },
        {
          familyId: family.id,
          subjectProfileId: meeraProfile.id,
          granteeUserId: aarav.id,
          scope: "CONTACT_COORDINATION",
          purpose:
            "Allow DailyHelpz to notify Aarav when Meera approves a family coordination step.",
          status: "GRANTED",
        },
        {
          familyId: family.id,
          subjectProfileId: meeraProfile.id,
          granteeUserId: aarav.id,
          scope: "LOCATION_SHARE",
          purpose:
            "Share approximate pickup neighborhood only during an explicitly approved transport or urgent simulation.",
          status: "REVOKED",
          revokedAt: new Date(),
        },
      ],
    });
  }

  // 6. Seeded 4 Service-Tagged Provider Contacts
  await prisma.provider.deleteMany({
    where: { id: "prov_harbor_care", tasks: { none: {} } },
  });

  const demoProviders = [
    {
      id: "prov_greenwood_clinic",
      name: "Greenwood Community Clinic",
      email: "clinic@service.dailyhelpz.local",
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
      email: "transport@service.dailyhelpz.local",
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
      email: "household@service.dailyhelpz.local",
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
      email: "urgent@service.dailyhelpz.local",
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

  for (const provider of demoProviders) {
    await prisma.provider.upsert({
      where: { id: provider.id },
      update: provider,
      create: provider,
    });
  }

  // 7. Initial Activity Event
  const existingEvents = await prisma.activityEvent.count({
    where: { familyId: family.id },
  });

  if (existingEvents === 0) {
    await prisma.activityEvent.create({
      data: {
        familyId: family.id,
        actorUserId: meera.id,
        eventType: "CONSENT_GRANTED",
        summary:
          "Meera Sharma granted scoped assistance notes and coordination contact permissions to Aarav Sharma.",
        metadata: {
          scopes: ["ASSISTANCE_NOTES", "CONTACT_COORDINATION"],
          isSeedData: true,
        },
      },
    });
  }

  console.log("DailyHelpz demo seed completed.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
