import type { Metadata } from "next";
import { Cinzel, Crimson_Pro, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Toast } from "@/components/ui/Toast";
import { GameLoopProvider } from "@/components/providers/GameLoopProvider";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans-ui",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-ui",
  display: "swap",
});

const crimsonPro = Crimson_Pro({
  subsets: ["latin"],
  variable: "--font-crimson",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Necroconomics — The Dead Economy",
  description: "A dark-absurdist idle colony management simulation where death powers your economy.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} ${crimsonPro.variable}`}
    >
      <body className="bg-[#07060c] text-slate-100 antialiased selection:bg-violet-500/30 selection:text-violet-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-violet-600 focus:text-white focus:font-semibold focus:text-xs focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-violet-300"
        >
          Skip to main content
        </a>
        <GameLoopProvider />
        {children}
        <Toast />
      </body>
    </html>
  );
}
