import type { Metadata, Viewport } from "next";
import { Inter, Libre_Baskerville } from "next/font/google";
import "./globals.css";

// Libre Baskerville is the font of the Bureau Twelve wordmark (from the logo files).
const baskerville = Libre_Baskerville({
  variable: "--font-baskerville",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  style: ["normal", "italic"],
});
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Bureau Twelve · Private Client Suite",
  description: "Private Client Suite",
  robots: { index: false, follow: false },
  // Opened from the home screen: full screen, title under the icon reads "Bureau Twelve".
  appleWebApp: { capable: true, title: "Bureau Twelve", statusBarStyle: "black" },
};

// Colours the phone's status bar to match the green header.
export const viewport: Viewport = { themeColor: "#0c241d" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${baskerville.variable} ${inter.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
