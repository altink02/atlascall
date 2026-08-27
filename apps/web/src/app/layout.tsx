import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AtlasCall",
  description: "Self-hosted outbound sales call-center platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
