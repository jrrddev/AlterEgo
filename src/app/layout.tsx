import type { Metadata } from "next";
import { Outfit, JetBrains_Mono, Doto } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const doto = Doto({
  variable: "--font-doto",
  subsets: ["latin"],
  axes: ["ROND"],
});

export const metadata: Metadata = {
  title: {
    default: "AlterEgo AI | Distinct AI Personas",
    template: "%s | AlterEgo AI",
  },
  description:
    "Chat with distinct AI personalities, matching color themes, spoken voice replies, and reliable backup servers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${jetbrainsMono.variable} ${doto.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-primary-500/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
