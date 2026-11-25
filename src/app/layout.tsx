import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { connection } from "next/server";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "Företagsportal",
  description: "Intern administration av anställda och utrustning",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Render every page per request: the CSP nonce from the proxy only reaches
  // scripts in dynamically rendered pages, and a prerendered page would be blocked.
  await connection();

  return (
    <html lang="sv" className={cn("font-sans", geist.variable)}>
      <body>{children}</body>
    </html>
  );
}
