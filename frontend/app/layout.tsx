import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { ClayBackdrop } from "@/components/clay";
import { ResearchRunProvider } from "@/contexts/ResearchRunContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Research Agent · Clay Console",
  description: "Template-first grounded research reports",
};

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-body min-h-screen bg-clay-canvas text-clay-text antialiased">
        <ClayBackdrop />
        <ResearchRunProvider>
          <AppShell>{children}</AppShell>
        </ResearchRunProvider>
      </body>
    </html>
  );
}
