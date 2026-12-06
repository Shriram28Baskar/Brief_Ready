import type { Metadata } from "next";
import { preload } from "react-dom";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady",
  description: "Turn a client's project request into a checked brief and the questions to ask next.",
};

// The latin subsets the first screen paints with (body, labels, headings, the italic
// "To be confirmed", the ruled request sheet). Fetched alongside the CSS instead of after
// layout, so the text does not reflow when they arrive (Lighthouse CLS 0.288 → see TESTING.md).
const FIRST_PAINT_FONTS = [
  "/fonts/mukta-400-latin.woff2",
  "/fonts/mukta-600-latin.woff2",
  "/fonts/tiro-devanagari-hindi-400-latin.woff2",
  "/fonts/tiro-devanagari-hindi-400-italic-latin.woff2",
  "/fonts/courier-prime-400-latin.woff2",
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  for (const href of FIRST_PAINT_FONTS) preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="en" className="antialiased">
      <body>{children}</body>
    </html>
  );
}
