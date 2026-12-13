import type { Metadata } from "next";
import { Outfit, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AlterEgo AI — Adaptive Multi-Persona AI Chat",
  description:
    "Defy typical AI conversations with adaptive personalities, dynamic UI theming, modulated voice output, and multi-server AI redundancy.",
  icons: {
    icon: "/AlterEgoLogo.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${jetbrainsMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-primary-500/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
