import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pranko Video Pipeline",
  description: "Create viral TikTok prank videos from any image",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}