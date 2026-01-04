import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Real Estate Calculators",
  description: "Stand-alone, single-brand real estate calculator suite. No embedding or white-labelling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-slate-50 text-slate-900`}>
        <div className="min-h-screen flex flex-col">
          <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white shadow-sm">R</span>
                <div className="leading-tight">
                  <div>Real Estate Calculators</div>
                  <p className="text-[11px] font-normal text-slate-500">Single-brand · Public calculators</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-800">App</span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-800">Public</span>
              </div>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          <footer className="border-t border-slate-200 bg-white/80 py-3 text-center text-[11px] text-slate-500">
            Embedding, scraping, or resale is prohibited. Calculators are public for this brand only.
          </footer>
        </div>
      </body>
    </html>
  );
}
