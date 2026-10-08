"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { api, clearToken } from "@/lib/api";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ShieldAlert,
  Lock,
  FlaskConical,
  Activity,
  Radio,
  Cpu,
  Zap,
  Bell,
  ArrowRight,
  Tv,
  LayoutDashboard,
  Sun,
  Moon,
  Languages
} from "lucide-react";

export default function WelcomePage() {
  const { language, toggleLanguage, t } = useLanguage();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [stats, setStats] = useState<{
    status: string;
    total_incidents: number;
    cameras_online: number;
    cameras_total: number;
    active_model: {
      display_name: string;
      architecture: string;
      metrics: {
        accuracy?: number;
        auc_roc?: number;
        recall_fight?: number;
        f1_fight?: number;
      };
      filename: string;
    } | null;
  } | null>(null);

  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    let isMounted = true;

    // ตรวจสอบสิทธิ์กับ Backend อย่างแม่นยำ ไม่เชื่อแค่ค่า localStorage เก่า
    async function checkAuth() {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("token");
      if (!token) {
        if (isMounted) setIsLoggedIn(false);
        return;
      }

      try {
        await api.auth.me();
        if (isMounted) setIsLoggedIn(true);
      } catch {
        clearToken();
        if (isMounted) setIsLoggedIn(false);
      }
    }

    checkAuth();

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    fetch(`${apiUrl}/api/public-stats`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (isMounted && data) setStats(data);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-black text-slate-900 dark:text-zinc-100 font-sans selection:bg-red-500 selection:text-white relative overflow-x-hidden transition-colors duration-200">
      {/* Background Radial Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_50%_50%_at_50%_0%,rgba(220,38,38,0.06),rgba(255,255,255,0))] dark:bg-[radial-gradient(ellipse_50%_50%_at_50%_0%,rgba(220,38,38,0.08),rgba(0,0,0,0))] pointer-events-none z-0" />

      {/* Navigation Header */}
      <header className="relative z-10 border-b border-slate-200 dark:border-zinc-800 bg-white/90 dark:bg-black/90 backdrop-blur-xl">
        <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-8 lg:px-12 h-14 flex items-center justify-between">
          <Link href={isLoggedIn ? "/dashboard" : "/"} className="flex items-center gap-2.5 group cursor-pointer">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-red-500/40 group-hover:border-red-500 flex items-center justify-center text-red-500 shadow-xs transition-all">
              <ShieldAlert className="w-5 h-5 group-hover:scale-105 transition-transform" />
            </div>
            <div>
              <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-red-500 transition-colors tracking-wide">
                FIGHT DETECTION PLATFORM
              </div>
              <div className="text-[9.5px] text-red-600 dark:text-red-400 font-mono tracking-wider uppercase flex items-center gap-1">
                <Activity className="w-2.5 h-2.5 animate-pulse" /> AI SURVEILLANCE SYSTEM
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {/* Language Switcher Button (TH / EN) */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-all shadow-xs font-mono text-xs cursor-pointer"
              title={language === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
            >
              <Languages className="w-3.5 h-3.5 text-slate-400" />
              <span className={language === "th" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}>TH</span>
              <span className="text-slate-300 dark:text-zinc-700">/</span>
              <span className={language === "en" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}>EN</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 transition-all shadow-xs cursor-pointer"
              title={theme === "dark" ? t.theme_light : t.theme_dark}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isLoggedIn ? (
              <div className="flex items-center gap-1.5 ml-1">
                <Link
                  href="/test"
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-red-500" />
                  <span>{t.nav_test}</span>
                </Link>
                <Link
                  href="/dashboard"
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>{t.nav_dashboard}</span>
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="px-3.5 py-1.5 ml-1 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{t.login_submit}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Hero & Content (Compact Spacing & Optimized Screen Width) */}
      <main className="relative z-10 w-full max-w-[1480px] mx-auto px-4 sm:px-8 lg:px-12 py-8 space-y-8">
        {/* Hero Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Title & Information */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/30 text-red-700 dark:text-red-400 text-xs font-mono font-semibold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-red-600 dark:bg-red-500 animate-ping" />
              <span>{t.welcome_badge}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
              {t.welcome_title_line1} <br />
              <span className="bg-gradient-to-r from-red-600 via-red-500 to-amber-500 bg-clip-text text-transparent">
                {t.welcome_title_line2}
              </span>
            </h1>

            <p className="text-slate-600 dark:text-zinc-400 text-xs sm:text-sm leading-relaxed max-w-2xl">
              {t.welcome_desc}
            </p>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-center shadow-xs">
                <div className="text-xl sm:text-2xl font-bold font-mono text-red-600 dark:text-red-400">
                  {stats?.active_model?.metrics?.accuracy
                    ? `${(stats.active_model.metrics.accuracy * 100).toFixed(1)}%`
                    : "97.1%"}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 uppercase">
                  {t.welcome_accuracy_label}
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-center shadow-xs">
                <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {stats?.active_model?.metrics?.auc_roc
                    ? stats.active_model.metrics.auc_roc.toFixed(4)
                    : "0.9923"}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 uppercase">
                  {t.welcome_auc_label}
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 text-center shadow-xs">
                <div className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
                  &lt; 0.5 ms
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 uppercase">
                  {t.welcome_latency_label}
                </div>
              </div>
            </div>

            {/* Hero CTA Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={isLoggedIn ? "/dashboard" : "/login"}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-semibold text-xs sm:text-sm rounded-xl transition-all shadow-xs flex items-center gap-2"
              >
                <span>{isLoggedIn ? t.welcome_cta_soc : t.welcome_cta_start}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {isLoggedIn && (
                <Link
                  href="/test"
                  className="px-5 py-2.5 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-800 dark:text-zinc-200 font-semibold text-xs sm:text-sm rounded-xl transition-all flex items-center gap-2 shadow-xs"
                >
                  <FlaskConical className="w-4 h-4 text-red-500" />
                  <span>{t.welcome_cta_test}</span>
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Live System Status Showcase Panel */}
          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-2.5">
                <div className="text-xs font-mono text-red-600 dark:text-red-400 uppercase tracking-wider flex items-center gap-1.5 font-bold">
                  <Activity className="w-3.5 h-3.5 animate-pulse" /> {t.welcome_sys_overview}
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-600/40 text-emerald-700 dark:text-emerald-400 font-bold">
                  {t.welcome_sys_online}
                </span>
              </div>

              {/* Active System Modules */}
              <div className="space-y-2.5">
                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-950 border border-red-500/30 text-red-500 flex items-center justify-center shrink-0">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {t.welcome_ai_neural_engine}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate max-w-[180px]" title={stats?.active_model?.display_name}>
                        {stats?.active_model?.display_name || "BiGRU v2.0 PyTorch SOTA + Moving Avg"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {stats?.active_model?.metrics?.recall_fight 
                        ? `Recall ${(stats.active_model.metrics.recall_fight * 100).toFixed(1)}%` 
                        : "0.2 ms / pair"}
                    </div>
                    <div className="text-[9.5px] font-mono text-slate-500 dark:text-zinc-400">
                      {stats?.active_model?.architecture || "PyTorch Engine"}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-950 border border-emerald-500/30 text-emerald-600 flex items-center justify-center shrink-0">
                      <Tv className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {t.welcome_pose_engine}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">YOLO11n-Pose GPU</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">17 Joints</div>
                    <div className="text-[9.5px] font-mono text-slate-500 dark:text-zinc-400">Centroid Kinematics</div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-950 border border-blue-500/30 text-blue-600 flex items-center justify-center shrink-0">
                      <Radio className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {t.welcome_event_gateway}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">Redis Pub/Sub + WebSocket</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">LIVE</div>
                    <div className="text-[9.5px] font-mono text-slate-500 dark:text-zinc-400">Auto Snapshot</div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-950 border border-amber-500/30 text-amber-600 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {t.welcome_monitoring_stats}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                        {stats ? `${stats.cameras_online} / ${stats.cameras_total} ${t.welcome_cctv_fleet}` : "CCTV Fleet Active"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-red-600 dark:text-red-400">
                      {stats ? `${stats.total_incidents} Logs` : "SOC READY"}
                    </div>
                    <div className="text-[9.5px] font-mono text-slate-500 dark:text-zinc-400">
                      {t.welcome_total_audit}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Cards Grid (Compact Spacing) */}
        <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-zinc-800">
          <div className="text-center space-y-1 max-w-xl mx-auto">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-wide">
              {t.welcome_architecture_title}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
              {t.welcome_architecture_sub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-4 space-y-2 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/30 text-red-600 dark:text-red-400 flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {t.welcome_card1_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card1_desc}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-4 space-y-2 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-600/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {t.welcome_card2_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card2_desc}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-4 space-y-2 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-600/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {t.welcome_card3_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card3_desc}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-4 space-y-2 shadow-xs">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-600/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                {t.welcome_card4_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card4_desc}
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer (Compact) */}
      <footer className="border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-black py-4 text-center text-xs text-slate-500 dark:text-zinc-500 font-mono">
        <div>{t.welcome_footer_title} &copy; {new Date().getFullYear()}</div>
        <div className="text-[10px] text-slate-400 dark:text-zinc-600 mt-0.5">{t.welcome_footer_sub}</div>
      </footer>
    </div>
  );
}
