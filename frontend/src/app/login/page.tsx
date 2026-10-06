"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, setToken } from "@/lib/api";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ShieldAlert,
  User,
  Lock,
  ArrowRight,
  Loader2,
  AlertCircle,
  Sun,
  Moon,
  Languages,
  Eye,
  EyeOff,
  Activity,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ChevronLeft
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleQuickFill(user: string, pass: string) {
    setUsername(user);
    setPassword(pass);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError(language === "th" ? "กรุณากรอกชื่อผู้ใช้งาน หรืออีเมล" : "Please enter your username or email");
      return;
    }

    if (!password) {
      setError(language === "th" ? "กรุณากรอกรหัสผ่าน" : "Please enter your password");
      return;
    }

    setLoading(true);
    try {
      const res = await api.auth.login(cleanUsername, password);
      setToken(res.access_token);
      localStorage.setItem("user", JSON.stringify(res.user));
      router.push("/dashboard");
    } catch (err: unknown) {
      if (err instanceof Error) {
        if (err.message.includes("Failed to fetch") || err.message.includes("NetworkError")) {
          setError(
            language === "th"
              ? "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Backend ได้ กรุณาตรวจสอบว่าเปิดเซิร์ฟเวอร์ (Port 8000) แล้วหรือยัง"
              : "Cannot reach backend server. Please ensure backend service is running on Port 8000."
          );
        } else {
          setError(err.message);
        }
      } else {
        setError(language === "th" ? "การยืนยันตัวตนล้มเหลว กรุณาลองใหม่อีกครั้ง" : "Authentication failed. Please check credentials.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-black text-slate-900 dark:text-zinc-100 flex flex-col items-center justify-center p-4 relative overflow-hidden transition-colors duration-200">
      {/* High-Tech Background Glows & Dot Grid */}
      <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] opacity-60 pointer-events-none" />
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[450px] bg-red-600/10 dark:bg-red-600/15 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute -bottom-40 right-10 w-[500px] h-[350px] bg-blue-600/5 dark:bg-blue-600/10 blur-[100px] rounded-full pointer-events-none" />

      {/* Top Navigation Toolbar */}
      <div className="absolute top-6 left-6 right-6 flex items-center justify-between z-20">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800 text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white backdrop-blur-md transition-all shadow-sm group"
        >
          <ChevronLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
          <span>{t.login_back_home}</span>
        </Link>

        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 backdrop-blur-md transition-all shadow-sm font-mono text-xs"
            title={language === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
          >
            <Languages className="w-3.5 h-3.5 text-slate-400" />
            <span className={language === "th" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}>TH</span>
            <span className="text-slate-300 dark:text-zinc-700">/</span>
            <span className={language === "en" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400"}>EN</span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-white/80 dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 backdrop-blur-md transition-all shadow-sm"
            title={theme === "dark" ? t.theme_light : t.theme_dark}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="w-full max-w-md space-y-6 relative z-10 pt-10 sm:pt-0">
        {/* Header Branding */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-zinc-900 border border-red-500/40 dark:border-red-600/40 text-red-600 dark:text-red-500 shadow-xl shadow-red-500/10 dark:shadow-none relative group">
            <ShieldAlert className="w-8 h-8 group-hover:scale-110 transition-transform" />
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500"></span>
            </span>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center justify-center gap-2">
              <span>{t.login_brand_title}</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 uppercase tracking-widest font-mono flex items-center justify-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-red-500 animate-pulse" />
              <span>{t.login_brand_subtitle}</span>
            </p>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-white/90 dark:bg-zinc-950/90 backdrop-blur-2xl border border-slate-200/90 dark:border-zinc-800 rounded-3xl p-7 sm:p-8 shadow-2xl shadow-slate-200/60 dark:shadow-black/80 relative overflow-hidden">
          {/* Top glowing accent bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 via-rose-500 to-amber-500" />

          {/* Heading */}
          <div className="mb-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t.login_heading}</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>ONLINE</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">{t.login_subheading}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 tracking-wide">
                {t.login_username}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 rounded-xl text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 tracking-wide">
                {t.login_password}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 rounded-xl text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition-colors"
                  title={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Quick Demo Fill Shortcut Pills */}
            <div className="pt-1">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>{t.login_quick_fill}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill("admin", "admin123")}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 dark:bg-zinc-900 dark:hover:bg-red-950/40 border border-slate-200 hover:border-red-300 dark:border-zinc-800 dark:hover:border-red-800/60 text-slate-700 hover:text-red-700 dark:text-zinc-300 dark:hover:text-red-300 text-[11px] font-medium transition-all text-left flex items-center justify-between group"
                >
                  <span>{t.login_demo_admin}</span>
                  <span className="text-[9px] font-mono text-slate-400 group-hover:text-red-500">admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill("viewer", "viewer123")}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-[11px] font-medium transition-all text-left flex items-center justify-between group"
                >
                  <span>{t.login_demo_viewer}</span>
                  <span className="text-[9px] font-mono text-slate-400">viewer</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-semibold text-sm rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-500/20 hover:shadow-red-500/30 flex items-center justify-center gap-2 group cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.login_submitting}</span>
                </>
              ) : (
                <>
                  <span>{t.login_submit}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Security Features Badge Footer */}
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-zinc-900 flex items-center justify-between text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>{t.login_badge_encrypted}</span>
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-red-500" />
              <span>{t.login_badge_ai_ready}</span>
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center space-y-1.5">
          <p className="text-[11px] text-slate-500 dark:text-zinc-600 font-mono tracking-wider">{t.login_footer}</p>
        </div>
      </div>
    </div>
  );
}
