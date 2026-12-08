"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { clearToken, api, getApiBaseUrl, withAuthToken } from "@/lib/api";
import { IS_DEMO_MODE, DEMO_USER } from "@/lib/demoData";
import { localizeEntityText } from "@/lib/i18nUtils";
import { useWebSocket } from "@/lib/useWebSocket";
import type { WSEvent } from "@/types";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ShieldAlert,
  LayoutDashboard,
  ClipboardList,
  Video,
  FlaskConical,
  Sliders,
  LogOut,
  Bell,
  User,
  AlertTriangle,
  ExternalLink,
  X,
  Activity,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Languages,
  Search,
  Menu,
  CheckCircle2,
  ChevronRight
} from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();
  const [user, setUser] = useState<{ username: string; role: string } | null>(null);
  const [alerts, setAlerts] = useState<Array<{ id: number; camera_name: string; confidence: number; incident_id: string; timestamp: string }>>([]);
  const [unread, setUnread] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    camera_name: string;
    confidence: number;
    timestamp: string;
    thumbnail_path?: string | null;
    reviewed?: boolean;
    source_type?: string;
  }>>([]);
  const notifRef = useRef<HTMLDivElement>(null);
  const [currentTime, setCurrentTime] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const NAV = [
    { href: "/dashboard", label: t.nav_dashboard,    icon: LayoutDashboard, roles: ["admin", "viewer"] },
    { href: "/search",    label: t.nav_search,       icon: Search,          roles: ["admin", "viewer"] },
    { href: "/incidents", label: t.nav_incidents,    icon: ClipboardList,   roles: ["admin", "viewer"] },
    { href: "/cameras",   label: t.nav_cameras,      icon: Video,           roles: ["admin"] },
    { href: "/test",      label: t.nav_test,         icon: FlaskConical,    roles: ["admin", "viewer"] },
    { href: "/settings",  label: t.nav_settings,     icon: Sliders,         roles: ["admin"] },
  ];

  useEffect(() => {
    const savedSound = localStorage.getItem("sound_enabled");
    if (savedSound !== null) {
      setSoundEnabled(savedSound === "true");
    }
  }, []);

  const playAlertSound = useCallback(() => {
    const isMuted = localStorage.getItem("sound_enabled") === "false";
    if (isMuted) return;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
          ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(587, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
        return;
      }
    } catch {}

    try {
      const audio = new Audio("/alert.mp3");
      audio.volume = 0.5;
      audio.play().catch(() => {});
    } catch {}
  }, []);

  const toggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    localStorage.setItem("sound_enabled", String(nextState));

    if (nextState) {
      // Test beep to immediately unlock browser audio autoplay restriction
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          gain.gain.setValueAtTime(0.15, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.1);
        }
      } catch {}
    }
  };

  useEffect(() => {
    if (pathname === "/" || pathname === "/login") return;
    const stored = localStorage.getItem("user");
    if (!stored) {
      if (IS_DEMO_MODE) {
        localStorage.setItem("token", "demo-jwt-token-portfolio");
        localStorage.setItem("user", JSON.stringify(DEMO_USER));
        setUser(DEMO_USER);
        return;
      }
      router.push("/login");
      return;
    }
    try {
      setUser(JSON.parse(stored));
    } catch {
      localStorage.removeItem("user");
      router.push("/login");
    }
  }, [router, pathname]);

  // Live Clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString("th-TH", { hour12: false }) + " THA");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // รับ Event คำสั่งเคลียร์การแจ้งเตือนของการทดสอบวิดีโอ (เมื่อผู้ใช้กด Pause หรือ Stop ในหน้า /test)
  useEffect(() => {
    const handleClearTestAlerts = () => {
      setAlerts(prev => prev.filter(a => !(a as any).is_test_stream));
    };
    window.addEventListener("clear_test_alerts", handleClearTestAlerts);
    return () => window.removeEventListener("clear_test_alerts", handleClearTestAlerts);
  }, []);

  const handleWsEvent = useCallback((event: WSEvent) => {
    if (event.type === "fight_detected") {
      // หากเหตุการณ์มาจากการทดสอบวิดีโอ (test stream) และผู้ใช้อยู่ที่หน้า /test อยู่แล้ว
      // หน้า /test มีแบนเนอร์แจ้งเตือนเฉพาะของตนเองอยู่แล้ว จึงไม่ต้องแสดง Toast ซ้ำซ้อนที่มุมจอ
      if ((event as any).is_test_stream && pathname === "/test") {
        return;
      }

      const formattedTime = new Date(event.timestamp).toLocaleTimeString("th-TH", { hour12: false });
      const camName = event.camera_name || (language === "th" ? "ตรวจพบเหตุการณ์" : "Incident Detected");

      setAlerts(prev => {
        // Smart Deduplication: หากมีแถบแจ้งเตือนของกล้อง/วิดีโอนี้อยู่แล้ว ให้อัปเดตข้อมูลในการ์ดเดิมแทนการสร้างการ์ดซ้ำซ้อน
        const existingIndex = prev.findIndex(a => 
          a.camera_name === camName || (event.incident_id && a.incident_id === event.incident_id)
        );

        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            confidence: Math.max(updated[existingIndex].confidence, event.confidence),
            timestamp: formattedTime,
            incident_id: event.incident_id || updated[existingIndex].incident_id
          };
          return updated;
        }

        // เพิ่มแถบแจ้งเตือนด้านข้าง (จำกัดสูงสุด 3 การ์ด เพื่อความสบายตา)
        const newAlert = {
          id: Date.now(),
          camera_name: camName,
          confidence: event.confidence,
          incident_id: event.incident_id,
          timestamp: formattedTime,
          is_test_stream: !!(event as any).is_test_stream
        };

        // ซ่อนแถบแจ้งเตือนอัตโนมัติใน 10 วินาที
        setTimeout(() => {
          setAlerts(curr => curr.filter(a => a.id !== newAlert.id));
        }, 10000);

        return [newAlert, ...prev.slice(0, 2)];
      });

      setNotifications(prev => {
        const notifId = event.incident_id || `temp-${Date.now()}`;
        const newNotif = {
          id: notifId,
          camera_name: camName,
          confidence: event.confidence,
          timestamp: event.timestamp || new Date().toISOString(),
          thumbnail_path: (event as any).thumbnail_path,
          reviewed: false,
          source_type: (event as any).is_test_stream ? "test_video" : "live_camera",
        };
        return [newNotif, ...prev.filter(n => n.id !== notifId)].slice(0, 15);
      });

      setUnread(u => u + 1);
      playAlertSound();
    }
  }, [playAlertSound, pathname, language]);

  useWebSocket(handleWsEvent);

  const fetchRecentNotifications = useCallback(async () => {
    try {
      const res = await api.incidents.list({ limit: 10, page: 1 });
      if (res && res.items) {
        setNotifications(res.items.map(item => ({
          id: item.id,
          camera_name: item.camera_name,
          confidence: item.confidence,
          timestamp: item.timestamp,
          thumbnail_path: item.thumbnail_path,
          reviewed: item.reviewed,
          source_type: item.source_type,
        })));
        const unreviewedCount = res.items.filter(item => !item.reviewed).length;
        setUnread(unreviewedCount);
      }
    } catch {
      // Ignored if offline or unauthenticated
    }
  }, []);

  useEffect(() => {
    if (pathname === "/" || pathname === "/login") return;
    fetchRecentNotifications();
    const interval = setInterval(fetchRecentNotifications, 25000);
    return () => clearInterval(interval);
  }, [fetchRecentNotifications, pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotifications]);

  function logout() {
    clearToken();
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    router.push("/");
  }

  function dismissAlert(id: number) {
    setAlerts(prev => prev.filter(a => a.id !== id));
  }

  if (pathname === "/" || pathname === "/login") {
    return <>{children}</>;
  }

  // H-02 Fix: ป้องกัน Flash of Unauthenticated Content
  // แสดง Loading แทนการ render Dashboard ก่อนที่จะตรวจสอบ session เสร็จ
  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-black">
        <div className="flex flex-col items-center gap-3">
          <ShieldAlert className="w-8 h-8 text-red-500 animate-pulse" />
          <span className="text-xs font-mono text-slate-500 dark:text-zinc-500">{t.nav_authenticating}</span>
        </div>
      </div>
    );
  }

  const filteredNav = NAV.filter(n => user && n.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-slate-100 dark:bg-black text-slate-900 dark:text-zinc-100 overflow-hidden font-sans transition-colors duration-200">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden transition-opacity"
        />
      )}

      {/* Mobile Sidebar Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white/95 dark:bg-[#050505] border-r border-slate-200/90 dark:border-zinc-800/80 flex flex-col backdrop-blur-xl shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 border-b border-slate-200/90 dark:border-zinc-800/80 flex items-center justify-between">
          <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/40 flex items-center justify-center text-red-600 dark:text-red-500 shadow-sm shadow-red-500/10">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-xs text-slate-900 dark:text-white tracking-wide">FIGHT DETECTION</div>
              <div className="text-[9px] text-red-600 dark:text-red-500 font-mono tracking-wider uppercase flex items-center gap-1">
                <Activity className="w-2.5 h-2.5 animate-pulse" /> SOC MONITORING
              </div>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 dark:text-zinc-500 px-3 mb-2">
            {t.nav_main_ops}
          </div>
          {filteredNav.map(item => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all group relative ${
                  isActive
                    ? "bg-red-50/90 dark:bg-red-950/50 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-600/50 shadow-sm shadow-red-500/5 font-semibold"
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? "text-red-600 dark:text-red-500" : "text-slate-400 dark:text-zinc-500"}`} />
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute right-2 w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-500 shadow-sm shadow-red-500"></span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200/90 dark:border-zinc-800/80 bg-slate-50/80 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5 px-2 py-1.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-slate-200/80 dark:bg-zinc-900 border border-slate-300/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300">
              <User className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-slate-900 dark:text-white truncate">{user?.username}</div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400 uppercase font-mono">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={() => { setMobileOpen(false); logout(); }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.nav_logout}</span>
          </button>
        </div>
      </aside>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 bg-white/95 dark:bg-[#050505] border-r border-slate-200/90 dark:border-zinc-800/80 flex-col shrink-0 backdrop-blur-xl z-20 shadow-md shadow-slate-200/30 dark:shadow-none">
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-200/90 dark:border-zinc-800/80">
          <Link href="/dashboard" className="flex items-center gap-3 group cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-600/40 group-hover:border-red-600 flex items-center justify-center text-red-600 dark:text-red-500 shadow-sm shadow-red-500/10 transition-all">
              <ShieldAlert className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-500 transition-colors tracking-wide">FIGHT DETECTION</div>
              <div className="text-[10px] text-red-600 dark:text-red-500 font-mono tracking-wider uppercase flex items-center gap-1">
                <Activity className="w-3 h-3 animate-pulse" /> SOC MONITORING
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 dark:text-zinc-500 px-3 mb-2">
            {t.nav_main_ops}
          </div>
          {filteredNav.map(item => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all group relative ${
                  isActive
                    ? "bg-red-50/90 dark:bg-red-950/50 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-600/50 shadow-sm shadow-red-500/5 font-semibold"
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? "text-red-600 dark:text-red-500" : "text-slate-400 dark:text-zinc-500"}`} />
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute right-2 w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-500 shadow-sm shadow-red-500"></span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-3 border-t border-slate-200/90 dark:border-zinc-800/80 bg-slate-50/80 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5 px-2 py-1.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-slate-200/80 dark:bg-zinc-900 border border-slate-300/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300">
              <User className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-slate-900 dark:text-white truncate">{user?.username}</div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400 uppercase font-mono">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.nav_logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="h-14 bg-white/90 dark:bg-[#050505] border-b border-slate-200/90 dark:border-zinc-800/80 flex items-center justify-between px-3 sm:px-6 shrink-0 backdrop-blur-md z-10 shadow-sm shadow-slate-200/20 dark:shadow-none">
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Mobile Hamburger Menu Button */}
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 -ml-1 rounded-xl text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              title="Open Navigation Menu"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 dark:bg-zinc-950 border border-emerald-200 dark:border-zinc-800 text-[10px] sm:text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              {t.nav_system_live}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 hidden lg:block">
              {currentTime}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Audio Alarm Siren Toggle */}
            <button
              onClick={toggleSound}
              className={`px-2 sm:px-2.5 py-1.5 rounded-xl border text-xs transition-all shadow-sm flex items-center gap-1.5 ${
                soundEnabled
                  ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 font-medium"
                  : "bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200"
              }`}
              title={soundEnabled ? t.nav_siren_on : t.nav_siren_off}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span className="text-[10px] font-mono font-semibold hidden sm:inline">
                {soundEnabled ? "SIREN ON" : "MUTED"}
              </span>
            </button>

            {/* Language Switcher Button (TH / EN) */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 transition-all shadow-sm font-mono text-xs cursor-pointer"
              title={language === "th" ? "Switch to English" : "Switch to Thai"}
            >
              <Languages className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span className={language === "th" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-500 dark:text-zinc-400"}>TH</span>
              <span className="text-slate-400 dark:text-zinc-600">/</span>
              <span className={language === "en" ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-500 dark:text-zinc-400"}>EN</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-amber-500 dark:hover:text-amber-400 transition-all shadow-sm cursor-pointer"
              title={theme === "dark" ? t.theme_light : t.theme_dark}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Bell & Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setShowNotifications(prev => !prev);
                  if (!showNotifications) {
                    fetchRecentNotifications();
                  }
                }}
                className={`relative p-1.5 sm:p-2 rounded-xl border transition-all shadow-sm cursor-pointer ${
                  showNotifications
                    ? "bg-red-500/10 border-red-500/40 text-red-600 dark:text-red-400"
                    : "bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
                }`}
                title={t.nav_notifications}
              >
                <Bell className="w-4 h-4" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-mono w-4 h-4 rounded-full flex items-center justify-center animate-pulse shadow-md shadow-red-600/50">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Panel */}
              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl z-[9999] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  {/* Header */}
                  <div className="p-3.5 px-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/70 dark:bg-zinc-950/60">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-red-500" />
                      <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white">
                        {language === "th" ? "การแจ้งเตือนเหตุการณ์" : "Incident Alerts"}
                      </span>
                      {unread > 0 && (
                        <span className="text-[10px] font-mono bg-red-500/10 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded-full font-bold border border-red-500/20">
                          {unread} {language === "th" ? "ใหม่" : "new"}
                        </span>
                      )}
                    </div>
                    {unread > 0 && (
                      <button
                        onClick={() => {
                          setUnread(0);
                          setNotifications(prev => prev.map(n => ({ ...n, reviewed: true })));
                        }}
                        className="text-[11px] text-slate-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 flex items-center gap-1 font-medium transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {language === "th" ? "อ่านแล้วทั้งหมด" : "Mark all read"}
                      </button>
                    )}
                  </div>

                  {/* Incident Items */}
                  <div className="max-h-80 sm:max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/60">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 dark:text-zinc-500 text-xs flex flex-col items-center gap-2">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500/60 stroke-1" />
                        <span>{language === "th" ? "ยังไม่มีการแจ้งเตือนเหตุการณ์" : "No recent incident alerts"}</span>
                      </div>
                    ) : (
                      notifications.map(notif => {
                        const cleanIso = notif.timestamp ? (notif.timestamp.includes("Z") ? notif.timestamp : (notif.timestamp.includes("T") ? `${notif.timestamp}Z` : `${notif.timestamp.replace(" ", "T")}Z`)) : "";
                        const dateObj = cleanIso ? new Date(cleanIso) : null;
                        const timeStr = dateObj && !isNaN(dateObj.getTime())
                          ? dateObj.toLocaleTimeString(language === "th" ? "th-TH" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
                          : notif.timestamp;

                        const thumbUrl = notif.thumbnail_path
                          ? (notif.thumbnail_path.startsWith("http") || notif.thumbnail_path.startsWith("/images/")
                              ? notif.thumbnail_path
                              : withAuthToken(`${getApiBaseUrl()}${notif.thumbnail_path.startsWith('/') ? '' : '/'}${notif.thumbnail_path}`))
                          : null;

                        return (
                          <div
                            key={notif.id}
                            onClick={() => {
                              setShowNotifications(false);
                              if (!notif.reviewed) {
                                setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, reviewed: true } : n));
                                setUnread(u => Math.max(0, u - 1));
                              }
                              router.push(`/incidents/${notif.id}`);
                            }}
                            className="p-3 sm:p-3.5 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer group relative"
                          >
                            {/* Unread Indicator Bar */}
                            {!notif.reviewed && (
                              <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-600"></div>
                            )}

                            {/* Thumbnail Preview */}
                            <div className="relative w-14 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-zinc-800 flex-shrink-0 border border-slate-200 dark:border-zinc-700/80">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt="Preview"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-red-500/10 text-red-500">
                                  <AlertTriangle className="w-5 h-5" />
                                </div>
                              )}
                              {notif.source_type === "test_video" && (
                                <span className="absolute bottom-0.5 right-0.5 text-[8px] font-mono px-1 rounded bg-amber-500 text-white font-bold">
                                  TEST
                                </span>
                              )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate group-hover:text-red-500 dark:group-hover:text-red-400 transition-colors">
                                  {localizeEntityText(notif.camera_name, language) || (language === "th" ? "ตรวจพบเหตุวิวาท" : "Fight Detected")}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 shrink-0">
                                  {timeStr}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
                                  notif.confidence >= 0.8
                                    ? "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20"
                                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                }`}>
                                  AI {(notif.confidence * 100).toFixed(0)}%
                                </span>
                                {!notif.reviewed ? (
                                  <span className="text-[10px] text-red-600 dark:text-red-400 flex items-center gap-1 font-medium">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse"></span>
                                    {language === "th" ? "ยังไม่ตรวจสอบ" : "Unreviewed"}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                                    {language === "th" ? "ตรวจสอบแล้ว" : "Reviewed"}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Arrow */}
                            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-600 group-hover:text-slate-600 dark:group-hover:text-zinc-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Footer */}
                  <div className="p-2.5 px-4 bg-slate-50/80 dark:bg-zinc-950/80 border-t border-slate-100 dark:border-zinc-800 text-center">
                    <button
                      onClick={() => {
                        setShowNotifications(false);
                        router.push("/incidents");
                      }}
                      className="text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center gap-1.5 w-full py-1 transition-colors"
                    >
                      <span>{language === "th" ? "ดูประวัติเหตุการณ์ทั้งหมด" : "View all incidents"}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 overflow-auto p-3.5 sm:p-6 bg-slate-100/70 dark:bg-black text-slate-900 dark:text-zinc-100 transition-colors duration-200">
          {IS_DEMO_MODE && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {language === "th"
                    ? "โหมดสาธิตระบบบนคลาวด์ (Interactive UI Demo) — จำลองสตรีมกล้องและคลิปหลักฐาน ส่วน Edge AI จริงรันบน GPU ในเครื่อง"
                    : "Interactive Cloud UI Demo — Simulated live CCTV feeds & forensic clips. Full Edge AI Engine (YOLO11-Pose + 2-Layer BiGRU) runs on local GPU."}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono">
                <a
                  href="https://github.com/jirachotpi/fight-detection-dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-amber-950 dark:hover:text-amber-100"
                >
                  Dashboard Repo
                </a>
                <span className="opacity-50">•</span>
                <a
                  href="https://github.com/jirachotpi/fight-detection-ml-pipeline"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-amber-950 dark:hover:text-amber-100"
                >
                  ML Pipeline
                </a>
                <span className="opacity-50">•</span>
                <a
                  href="https://github.com/jirachotpi"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline hover:text-amber-950 dark:hover:text-amber-100"
                >
                  {language === "th" ? "โปรเจกต์อื่นๆ (@jirachotpi) →" : "All Projects (@jirachotpi) →"}
                </a>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Alert Banner Container (Crimson SOC Banners) */}
      <div className="fixed top-16 right-3 sm:right-6 left-3 sm:left-auto z-[9999] pointer-events-auto space-y-3 max-w-sm">
        {alerts.map(alert => (
          <div
            key={alert.id}
            className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-red-500/50 rounded-2xl p-4 shadow-xl shadow-red-500/10 dark:shadow-red-950/60 animate-in slide-in-from-right duration-300 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-red-600"></div>

            <div className="flex items-start justify-between gap-2 pl-2">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 animate-bounce" />
                <span>{t.alert_fight_detected}</span>
              </div>
              <button
                onClick={() => dismissAlert(alert.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-2 pl-2 space-y-1 text-xs">
              <div className="text-slate-900 dark:text-slate-200 font-medium">{localizeEntityText(alert.camera_name, language)}</div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                <span>{t.alert_confidence}</span>
                <span className="text-red-600 dark:text-red-400 font-bold">{(alert.confidence * 100).toFixed(1)}%</span>
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{alert.timestamp}</div>
            </div>

            <div className="mt-3 pl-2">
              <Link
                href={`/incidents/${alert.incident_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium transition-colors"
              >
                <span>{t.alert_view_incident}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
