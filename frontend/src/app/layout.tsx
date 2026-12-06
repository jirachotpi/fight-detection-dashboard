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
  title: "Fight Detection — Security Operations Center",
  description: "Real-time CCTV Fight Detection System",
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
