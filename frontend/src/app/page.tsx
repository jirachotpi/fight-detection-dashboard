"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, getApiBaseUrl } from "@/lib/api";
import { IS_DEMO_MODE, DEMO_USER, DEMO_PUBLIC_STATS } from "@/lib/demoData";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ShieldAlert,
  Lock,
  User,
  FlaskConical,
  Activity,
  Radio,
  Sliders,
  ChevronRight,
  Cpu,
  Zap,
  Bell,
  ArrowRight,
  CheckCircle2,
  Tv,
  LayoutDashboard,
  Sun,
  Moon,
  Languages,
  ExternalLink
} from "lucide-react";

export default function WelcomePage() {
  const router = useRouter();
  const { language, toggleLanguage, t } = useLanguage();
  // In demo mode the user is signed in from the first render, so the effect below does not need to set state.
  const [isLoggedIn, setIsLoggedIn] = useState(IS_DEMO_MODE);
  const [userRole, setUserRole] = useState(IS_DEMO_MODE ? DEMO_USER.role : "");
  const [checkingAuth, setCheckingAuth] = useState(!IS_DEMO_MODE);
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
  } | null>(IS_DEMO_MODE ? DEMO_PUBLIC_STATS : null);

  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    let isMounted = true;

    if (IS_DEMO_MODE) {
      if (typeof window !== "undefined") {
        localStorage.setItem("token", "demo-jwt-token-portfolio");
        localStorage.setItem("user", JSON.stringify(DEMO_USER));
      }
      return;
    }

    async function checkAuth() {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("token");
      if (!token) {
        if (isMounted) {
          setIsLoggedIn(false);
          setCheckingAuth(false);
        }
        return;
      }

      try {
        const user = await api.auth.me();
        if (isMounted) {
          setIsLoggedIn(true);
          setUserRole(user.role || "");
        }
      } catch {
        if (isMounted) {
          setIsLoggedIn(false);
          localStorage.removeItem("token");
          localStorage.removeItem("user");
        }
      } finally {
        if (isMounted) setCheckingAuth(false);
      }
    }

    checkAuth();

    const apiUrl = getApiBaseUrl();
    fetch(`${apiUrl}/api/public-stats`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && isMounted) setStats(data);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-black text-slate-900 dark:text-zinc-100 font-sans selection:bg-red-500 selection:text-white relative overflow-x-hidden transition-colors duration-200">
      {/* Background Radial Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-[radial-gradient(ellipse_50%_50%_at_50%_0%,rgba(220,38,38,0.08),rgba(255,255,255,0))] dark:bg-[radial-gradient(ellipse_50%_50%_at_50%_0%,rgba(220,38,38,0.1),rgba(0,0,0,0))] pointer-events-none z-0" />

      {/* Navigation Header */}
      <header className="relative z-10 border-b border-slate-200 dark:border-zinc-800 bg-white/80 dark:bg-black/80 backdrop-blur-xl">
        <div className="w-full px-6 md:px-12 lg:px-16 h-16 flex items-center justify-between">
          <Link href={isLoggedIn ? "/dashboard" : "/"} className="flex items-center gap-3 group cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-red-500/40 group-hover:border-red-500 flex items-center justify-center text-red-500 shadow-md shadow-red-500/10 dark:shadow-none transition-all">
              <ShieldAlert className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-red-500 transition-colors tracking-wide">
                FIGHT DETECTION PLATFORM
              </div>
              <div className="text-[10px] text-red-500 font-mono tracking-wider uppercase flex items-center gap-1">
                <Activity className="w-3 h-3 animate-pulse" /> AI SURVEILLANCE SYSTEM
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            {/* Author GitHub Portfolio Link (public demo only) */}
            {IS_DEMO_MODE && (
            <a
              href="https://github.com/jirachotpi"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-all shadow-sm font-mono text-xs"
              title={language === "th" ? "ดูโปรเจกต์ทั้งหมดบน GitHub (@jirachotpi)" : "Explore all projects on GitHub (@jirachotpi)"}
            >
              <span>@jirachotpi</span>
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>
            )}

            {/* Language Switcher Button (TH / EN) */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-all shadow-sm font-mono text-xs cursor-pointer"
              title={language === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
            >
              <Languages className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span className={language === "th" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-500 dark:text-zinc-400"}>TH</span>
              <span className="text-slate-400 dark:text-zinc-600">/</span>
              <span className={language === "en" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-500 dark:text-zinc-400"}>EN</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 transition-all shadow-sm cursor-pointer"
              title={theme === "dark" ? t.theme_light : t.theme_dark}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isLoggedIn ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/test"
                  className="px-2.5 sm:px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-300 dark:border-zinc-800 text-slate-800 dark:text-zinc-200 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <FlaskConical className="w-4 h-4 text-red-500" />
                  <span className="hidden xs:inline sm:inline">{t.nav_test}</span>
                </Link>
                <Link
                  href="/dashboard"
                  className="px-3 sm:px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-md"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span className="hidden xs:inline sm:inline">{t.nav_dashboard}</span>
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="px-3 sm:px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-2 shadow-md"
              >
                <Lock className="w-4 h-4" />
                <span>{t.login_submit}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Hero & Content (Original Natural Proportions) */}
      <main className="relative z-10 w-full px-6 md:px-12 lg:px-16 pt-12 pb-20 space-y-16">
        {/* Hero Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Title & Information */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-100/90 dark:bg-red-950/50 border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-400 text-xs font-mono font-semibold shadow-sm shadow-red-500/5">
              <span className="w-2 h-2 rounded-full bg-red-600 dark:bg-red-500 animate-ping" />
              <span>{t.welcome_badge}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
              {t.welcome_title_line1} <br />
              <span className="bg-gradient-to-r from-red-600 via-red-500 to-amber-500 bg-clip-text text-transparent">
                {t.welcome_title_line2}
              </span>
            </h1>

            <p className="text-slate-600 dark:text-zinc-400 text-sm sm:text-base leading-relaxed max-w-2xl">
              {t.welcome_desc}
            </p>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-2">
              <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-4 text-center shadow-sm shadow-slate-200/50 dark:shadow-none">
                <div className="text-xl sm:text-2xl font-bold font-mono text-red-600 dark:text-red-400">
                  {stats?.active_model?.metrics?.accuracy
                    ? `${(stats.active_model.metrics.accuracy * 100).toFixed(2)}%`
                    : "96.79%"}
                </div>
                <div className="text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-1 uppercase">
                  {t.welcome_accuracy_label}
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-4 text-center shadow-sm shadow-slate-200/50 dark:shadow-none">
                <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {stats?.active_model?.metrics?.auc_roc
                    ? stats.active_model.metrics.auc_roc.toFixed(4)
                    : "0.9807"}
                </div>
                <div className="text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-1 uppercase">
                  {t.welcome_auc_label}
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-4 text-center shadow-sm shadow-slate-200/50 dark:shadow-none">
                <div className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
                  1.5 ms
                </div>
                <div className="text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-1 uppercase">
                  {t.welcome_latency_label}
                </div>
              </div>
            </div>

            {/* Hero CTA Actions */}
            <div className="flex flex-wrap items-center gap-4 pt-4">
              <Link
                href={isLoggedIn ? "/dashboard" : "/login"}
                className="px-6 py-3.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-semibold text-sm rounded-xl transition-all shadow-md flex items-center gap-2"
              >
                <span>{isLoggedIn ? t.welcome_cta_soc : t.welcome_cta_start}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {isLoggedIn && (
                <Link
                  href="/test"
                  className="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-300 dark:border-zinc-800 text-slate-800 dark:text-zinc-200 font-semibold text-sm rounded-xl transition-all flex items-center gap-2 shadow-sm"
                >
                  <FlaskConical className="w-4 h-4 text-red-500" />
                  <span>{t.welcome_cta_test}</span>
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Live System Status Showcase Panel */}
          <div className="lg:col-span-5">
            <div className="bg-white/90 dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-3xl p-6 shadow-xl shadow-slate-200/50 dark:shadow-none space-y-5 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-3">
                <div className="text-xs font-mono text-red-600 dark:text-red-400 uppercase tracking-widest flex items-center gap-1.5 font-bold">
                  <Activity className="w-3.5 h-3.5 animate-pulse" /> {t.welcome_sys_overview}
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-600/40 text-emerald-600 dark:text-emerald-400 font-bold">
                  {t.welcome_sys_online}
                </span>
              </div>

              {/* Active System Modules */}
              <div className="space-y-3">
                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-zinc-950 border border-red-500/30 text-red-500 dark:text-red-400 flex items-center justify-center shrink-0">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-white truncate">
                        {t.welcome_ai_neural_engine}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate max-w-[200px]" title={stats?.active_model?.display_name}>
                        {stats?.active_model?.display_name || "2-Layer BiGRU + Moving Average (W=7)"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {stats?.active_model?.metrics?.f1_fight 
                        ? `F1 ${(stats.active_model.metrics.f1_fight).toFixed(4)}` 
                        : "1.5 ms GPU"}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                      {stats?.active_model?.architecture || "2-Layer BiGRU"}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-zinc-950 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Tv className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-white">
                        {t.welcome_pose_engine}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">YOLO11n-Pose GPU</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-slate-800 dark:text-white">17 Joints</div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">Centroid Kinematics</div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-zinc-950 border border-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Radio className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-white">
                        {t.welcome_event_gateway}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">Redis Pub/Sub + WebSocket</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">LIVE</div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">Auto Snapshot</div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-zinc-950 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-white">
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
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                      {t.welcome_total_audit}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Cards Grid (Original Proportion & Spacing) */}
        <div className="space-y-6 pt-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              {t.welcome_architecture_title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-mono">
              {t.welcome_architecture_sub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
              <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/30 text-red-500 dark:text-red-400 flex items-center justify-center">
                <Cpu className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {t.welcome_card1_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card1_desc}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-600/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {t.welcome_card2_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card2_desc}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-600/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {t.welcome_card3_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card3_desc}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-3 shadow-sm shadow-slate-200/50 dark:shadow-none">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-600/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Bell className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {t.welcome_card4_title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {t.welcome_card4_desc}
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-black py-8 px-6 text-center text-xs text-slate-600 dark:text-zinc-400 font-mono space-y-3">
        <div>
          <div className="font-semibold text-slate-800 dark:text-zinc-200">{t.welcome_footer_title} &copy; {new Date().getFullYear()}</div>
          <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-1">
            {t.welcome_footer_sub} • Developed by <span className="text-slate-700 dark:text-zinc-300 font-semibold">Jirachot Pimpalia</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px]">
          <a
            href="https://github.com/jirachotpi/fight-detection-dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors inline-flex items-center gap-1"
          >
            <span>Dashboard Repo</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="text-slate-300 dark:text-zinc-700">•</span>
          <a
            href="https://github.com/jirachotpi/fight-detection-ml-pipeline"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors inline-flex items-center gap-1"
          >
            <span>ML &amp; Research Pipeline</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="text-slate-300 dark:text-zinc-700">•</span>
          <a
            href="https://github.com/jirachotpi"
            target="_blank"
            rel="noopener noreferrer"
            className="text-red-600 dark:text-red-400 hover:text-red-500 dark:hover:text-red-300 font-semibold transition-colors inline-flex items-center gap-1"
          >
            <span>{language === "th" ? "ดูโปรเจกต์อื่นๆ บน GitHub (@jirachotpi)" : "More Projects on GitHub (@jirachotpi)"}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </footer>
    </div>
  );
}
