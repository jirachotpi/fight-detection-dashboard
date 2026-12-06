import type { Metadata } from "next";
import { Prompt } from "next/font/google";
import "./globals.css";
import DashboardLayout from "@/components/DashboardLayout";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";

const promptFont = Prompt({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-prompt",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://fight-detection-dashboard.vercel.app"),
  title: "Fight Detection Platform — Real-Time CCTV AI Surveillance",
  description:
    "Three-Tier Hybrid Edge-Cloud Surveillance Platform with YOLO11-Pose, 2-Layer BiGRU (97.35% Accuracy, 0.9805 AUC-ROC), FastAPI, Redis, MongoDB, Multilingual CLIP & Next.js 16 — by Jirachot Pimpalia.",
  authors: [{ name: "Jirachot Pimpalia", url: "https://github.com/jirachotpi" }],
  openGraph: {
    title: "Real-Time CCTV Fight Detection Platform — Hybrid Edge-Cloud SOC",
    description:
      "Interactive AI Surveillance Dashboard powered by YOLO11-Pose + 2-Layer BiGRU (1.5 ms GPU inference), Multimodal CLIP Semantic Search & Automated Forensic Clipping.",
    url: "https://fight-detection-dashboard.vercel.app",
    siteName: "Fight Detection Platform",
    images: [
      {
        url: "/og-preview.png",
        width: 1200,
        height: 630,
        alt: "Real-Time CCTV Fight Detection Platform — Live SOC Dashboard",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Real-Time CCTV Fight Detection Platform — Hybrid Edge-Cloud SOC",
    description:
      "YOLO11-Pose + 2-Layer BiGRU (97.35% Accuracy) Surveillance & Forensic Dashboard by Jirachot Pimpalia (@jirachotpi).",
    images: ["/og-preview.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${promptFont.variable} font-sans h-full antialiased dark`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          (function() {
            try {
              var theme = localStorage.getItem('theme');
              if (theme === 'light') {
                document.documentElement.classList.remove('dark');
              } else {
                document.documentElement.classList.add('dark');
              }
              var lang = localStorage.getItem('preferred_lang');
              document.documentElement.lang = (lang === 'th') ? 'th' : 'en';
            } catch(e) {}
          })();
        `}} />
      </head>
      <body
        suppressHydrationWarning
        className={`${promptFont.className} min-h-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-red-500 selection:text-white transition-colors duration-200`}
      >
        <ThemeProvider>
          <LanguageProvider>
            <DashboardLayout>{children}</DashboardLayout>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
