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
      emergencyContactPhone: "+1-555-0103 (Demo)",
    },
  });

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

  // 6. Seeded Demo Providers (clearly marked isDemoData: true)
  const demoProviders = [
    {
      id: "prov_greenwood_clinic",
      name: "Greenwood Community Clinic",
      category: "MEDICAL_VISIT_COORDINATION",
      addressLabel: "142 Oakridge Ave, Suite 100 (Demo Address)",
      phoneLabel: "+1-555-0142 (Demo)",
      latitude: 37.7749,
      longitude: -122.4194,
      isDemoData: true,
      availabilityLabel: "Demo data — Morning slots typically available",
    },
    {
      id: "prov_harbor_care",
      name: "Harbor Senior Care Center",
      category: "MEDICAL_VISIT_COORDINATION",
      addressLabel: "88 Harbor Blvd, Ground Floor (Demo Address)",
      phoneLabel: "+1-555-0188 (Demo)",
      latitude: 37.779,
      longitude: -122.415,
      isDemoData: true,
      availabilityLabel: "Demo data — Step-free entrance",
    },
    {
      id: "prov_care_ride",
      name: "CareRide Community Transport",
      category: "TRANSPORT_ASSISTANCE",
      addressLabel: "Local Mobility Partner (Demo)",
      phoneLabel: "+1-555-0199 (Demo)",
      latitude: 37.771,
      longitude: -122.422,
      isDemoData: true,
      availabilityLabel: "Demo data — Advance booking required",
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
