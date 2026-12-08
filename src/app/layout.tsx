import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LOOPHOLE — Bounded Formal Model Checker for Transaction Policies",
  description:
    "Deterministic BFS + Karp-Miller dominance verifier for countable transaction policies, promos, loyalty rules, and game economies.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F6F5F0] text-[#141413] font-sans selection:bg-[#FEF08A] selection:text-[#141413]">
        {children}
      </body>
    </html>
  );
}
