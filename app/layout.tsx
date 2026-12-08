import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LitePredict — Think ahead. Predict together.",
  description: "A free-to-play prediction community for Football, Politics and Crypto. Practice points only, no real-money betting.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
