import type { Metadata } from "next";
import {
  Archivo,
  Archivo_Narrow,
  Fraunces,
  Space_Mono,
} from "next/font/google";
import { GlobalHeader } from "@/components/GlobalHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { PLATFORM_INIT_SCRIPT } from "@/lib/listen-platform";
import "./globals.css";

// D-10: exactly the 400 / 700 / 900 weights. Archivo and Archivo Narrow are
// variable fonts, so the weight is a range / single value; Space Mono is a
// static family and needs an explicit weight.
const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "900"],
  variable: "--font-archivo",
  display: "swap",
});
const archivoNarrow = Archivo_Narrow({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-archivo-narrow",
  display: "swap",
});
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});
const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-space-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Warwick Massive Tunage",
  description: "31 sessions of curated music",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} ${archivoNarrow.variable} ${fraunces.variable} ${spaceMono.variable}`}
    >
      <body className="font-sans bg-background text-foreground antialiased">
        {/* Blocking pre-paint script: mirrors the stored listening platform
            onto <html data-listen> before the header and deck paint. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: PLATFORM_INIT_SCRIPT is a repo constant with no request or user data */}
        <script dangerouslySetInnerHTML={{ __html: PLATFORM_INIT_SCRIPT }} />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <GlobalHeader />
          {children}
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
