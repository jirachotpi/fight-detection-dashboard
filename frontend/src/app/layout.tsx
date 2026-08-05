import type { Metadata } from "next";
import { Prompt } from "next/font/google";
import "./globals.css";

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
      lang="th"
      className={`${promptFont.variable} font-sans h-full antialiased dark`}
    >
      <body className={`${promptFont.className} min-h-full flex flex-col bg-slate-950 text-slate-100 selection:bg-red-500 selection:text-white`}>
        {children}
      </body>
    </html>
  );
}
