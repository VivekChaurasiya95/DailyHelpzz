import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  icons: { icon: "/icon.svg" },
  title: "DailyHelpz — Autonomous Family Care Coordinator",
  description:
    "Coordinate consent-first, human-approved family assistance with clear activity tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

