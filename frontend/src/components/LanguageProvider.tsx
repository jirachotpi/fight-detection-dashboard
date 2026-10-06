"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export type Language = "th" | "en";

export interface Translations {
  // Navigation & Shell
  nav_dashboard: string;
  nav_incidents: string;
  nav_cameras: string;
  nav_test: string;
  nav_search: string;
  nav_settings: string;
  nav_main_ops: string;
  nav_logout: string;
  nav_system_live: string;
  nav_siren_on: string;
  nav_siren_off: string;
  nav_notifications: string;
  nav_brand_title: string;
  nav_brand_subtitle: string;
  nav_authenticating: string;

  // Semantic Search
  search_title: string;
  search_subtitle: string;
  search_placeholder: string;
  search_btn: string;
  search_quick_suggestions: string;
  search_all_videos: string;
  search_results_found: string;
  search_no_results: string;
  search_jump_to_time: string;
  search_index_now: string;
  search_indexing: string;
  search_indexed: string;
  search_not_indexed: string;
  search_people_count: string;

  // Alerts
  alert_fight_detected: string;
  alert_confidence: string;
  alert_view_incident: string;

  // Dashboard
  dash_title: string;
  dash_subtitle: string;
  dash_today_incidents: string;
  dash_pending_review: string;
  dash_cameras_online: string;
  dash_total_incidents: string;
  dash_cctv_units: string;
  dash_manage_cameras: string;
  dash_no_cameras: string;
  dash_add_first_cam: string;
  dash_add_new_cam: string;
  dash_open_stream: string;
  dash_live_badge: string;
  dash_click_preview: string;
  dash_recent_incidents: string;
  dash_view_all_history: string;
  dash_no_recent_incidents: string;
  dash_col_datetime: string;
  dash_col_camera: string;
  dash_col_confidence: string;
  dash_col_status: string;
  dash_col_actions: string;
  dash_status_reviewed: string;
  dash_status_pending: string;
  dash_btn_view_details: string;
  dash_modal_live_stream: string;
  dash_modal_ai_active: string;
  dash_modal_goto_test: string;

  // Login
  login_brand_title: string;
  login_brand_subtitle: string;
  login_heading: string;
  login_subheading: string;
  login_username: string;
  login_password: string;
  login_submit: string;
  login_submitting: string;
  login_back_home: string;
  login_footer: string;
  login_demo_admin: string;
  login_demo_viewer: string;
  login_quick_fill: string;
  login_badge_encrypted: string;
  login_badge_ai_ready: string;

  // System Health
  health_title: string;
  health_subtitle: string;
  health_ai_engine: string;
  health_gpu_vram: string;
  health_ram: string;
  health_cpu: string;
  health_storage: string;
  health_throughput: string;
  health_latency: string;
  health_device: string;
  health_active_model: string;
  health_status_healthy: string;
  health_status_warning: string;
  health_status_normal: string;
  health_auto_refresh: string;
  health_refresh_now: string;
  health_clips_size: string;
  health_uptime: string;
  health_sessions_active: string;
  health_pipeline_fps: string;
  health_view_toggle_show: string;
  health_view_toggle_hide: string;

  // General & Common
  btn_save: string;
  btn_cancel: string;
  btn_delete: string;
  btn_retry: string;
  loading: string;
  theme_light: string;
  theme_dark: string;
  lang_label: string;
}

const translations: Record<Language, Translations> = {
  th: {
    // Navigation & Shell
    nav_dashboard: "แดชบอร์ดสด",
    nav_incidents: "ประวัติเหตุการณ์",
    nav_cameras: "จัดการกล้อง",
    nav_test: "ทดสอบวิดีโอ",
    nav_search: "สืบค้นวิดีโอ",
    nav_settings: "ตั้งค่าระบบ",
    nav_main_ops: "ศูนย์ปฏิบัติการหลัก",
    nav_logout: "ออกจากระบบ",
    nav_system_live: "ระบบออนไลน์",
    nav_siren_on: "เปิดเสียงเตือน",
    nav_siren_off: "ปิดเสียงเตือน",
    nav_notifications: "การแจ้งเตือน",
    nav_brand_title: "FIGHT DETECTION",
    nav_brand_subtitle: "SOC MONITORING",
    nav_authenticating: "กำลังตรวจสอบสิทธิ์...",

    // Semantic Search
    search_title: "ระบบสืบค้นวิดีโอเชิงความหมาย (Semantic Video Search)",
    search_subtitle: "VLM-POWERED NATURAL LANGUAGE VIDEO RETRIEVAL",
    search_placeholder: "พิมพ์ค้นหา เช่น 'เสื้อแดง', 'เสื้อดำ', 'กางเกงยีนส์', 'วิ่ง', '2 คน'...",
    search_btn: "ค้นหา",
    search_quick_suggestions: "คำค้นหายอดนิยม:",
    search_all_videos: "ทุกวิดีโอในระบบ",
    search_results_found: "พบช่วงเวลาที่ตรงกัน",
    search_no_results: "ไม่พบช่วงเวลาที่ตรงกับคำค้นหา",
    search_jump_to_time: "คลิกเพื่อกระโดดไปดูช่วงเวลานี้",
    search_index_now: "ประมวลผลวิดีโอเพื่อการสืบค้น",
    search_indexing: "กำลังวิเคราะห์ VLM...",
    search_indexed: "พร้อมสืบค้นแล้ว",
    search_not_indexed: "ยังไม่ได้ Index",
    search_people_count: "จำนวนคน",

    // Alerts
    alert_fight_detected: "ตรวจพบการทะเลาะวิวาท!",
    alert_confidence: "ความมั่นใจ",
    alert_view_incident: "ดูรายละเอียดเหตุการณ์",

    // Dashboard
    dash_title: "ศูนย์ควบคุมระบบเฝ้าระวังแบบเรียลไทม์",
    dash_subtitle: "SOC LIVE OPERATIONS & MONITORING",
    dash_today_incidents: "เหตุการณ์วันนี้",
    dash_pending_review: "รอการตรวจสอบ",
    dash_cameras_online: "สถานะกล้องออนไลน์",
    dash_total_incidents: "เหตุการณ์สะสมทั้งหมด",
    dash_cctv_units: "กล้อง CCTV ในระบบ",
    dash_manage_cameras: "จัดการกล้องทั้งหมด",
    dash_no_cameras: "ยังไม่มีการลงทะเบียนกล้อง CCTV ในระบบ",
    dash_add_first_cam: "เพิ่มกล้องแรก",
    dash_add_new_cam: "เพิ่มกล้องใหม่",
    dash_open_stream: "เปิดสตรีมสด",
    dash_live_badge: "สด",
    dash_click_preview: "คลิกเพื่อดูภาพสด & AI",
    dash_recent_incidents: "บันทึกการตรวจพบเหตุการณ์ล่าสุด",
    dash_view_all_history: "ดูประวัติทั้งหมด",
    dash_no_recent_incidents: "ไม่พบเหตุการณ์ทะเลาะวิวาทในช่วงเวลานี้",
    dash_col_datetime: "วันและเวลา",
    dash_col_camera: "กล้องและสถานที่",
    dash_col_confidence: "ค่าความมั่นใจ (Confidence)",
    dash_col_status: "สถานะการตรวจสอบ",
    dash_col_actions: "ดำเนินการ",
    dash_status_reviewed: "ตรวจสอบแล้ว",
    dash_status_pending: "รอการตรวจสอบ",
    dash_btn_view_details: "ดูรายละเอียด",
    dash_modal_live_stream: "LIVE AI STREAM",
    dash_modal_ai_active: "ระบบ POSE ESTIMATION & FIGHT CLASSIFIER ทำงานอยู่",
    dash_modal_goto_test: "ไปที่ห้องทดสอบเชิงลึก",

    // Login
    login_brand_title: "FIGHT DETECTION",
    login_brand_subtitle: "Real-time CCTV Monitoring System",
    login_heading: "เข้าสู่ระบบปฏิบัติการ",
    login_subheading: "กรุณาระบุข้อมูลประจำตัวเจ้าหน้าที่เพื่อเข้าใช้งาน",
    login_username: "ชื่อผู้ใช้งาน (Username)",
    login_password: "รหัสผ่าน (Password)",
    login_submit: "เข้าสู่ระบบ",
    login_submitting: "กำลังยืนยันตัวตน...",
    login_back_home: "ย้อนกลับสู่หน้าหลัก (Welcome Page)",
    login_footer: "SOC VERSION 1.0.0 — RESTRICTED ACCESS",
    login_demo_admin: "สิทธิ์ผู้ดูแล (Admin)",
    login_demo_viewer: "สิทธิ์ผู้สังเกตการณ์ (Viewer)",
    login_quick_fill: "ทดสอบเข้าสู่ระบบแบบด่วน:",
    login_badge_encrypted: "เข้ารหัสระดับ SHA-256 / AES Token",
    login_badge_ai_ready: "AI BiGRU + YOLO11n-Pose ออนไลน์",

    // System Health
    health_title: "แผงตรวจวัดสุขภาพระบบ & ฮาร์ดแวร์",
    health_subtitle: "HARDWARE TELEMETRY & AI ENGINE STATUS",
    health_ai_engine: "สถานะ AI Engine",
    health_gpu_vram: "หน่วยความจำการ์ดจอ (GPU VRAM)",
    health_ram: "หน่วยความจำระบบ (RAM)",
    health_cpu: "ภาระงานประมวลผล (CPU)",
    health_storage: "พื้นที่จัดเก็บข้อมูล (Storage)",
    health_throughput: "Throughput การสตรีม",
    health_latency: "ความเร็ววิเคราะห์ (Latency)",
    health_device: "ชิปประมวลผล",
    health_active_model: "โมเดลที่ใช้งานอยู่",
    health_status_healthy: "สมบูรณ์ (Healthy)",
    health_status_warning: "ภาระงานสูง (High Load)",
    health_status_normal: "ปกติ (Normal)",
    health_auto_refresh: "รีเฟรชอัตโนมัติ (10s)",
    health_refresh_now: "รีเฟรชทันที",
    health_clips_size: "พื้นที่จัดเก็บคลิปเหตุการณ์",
    health_uptime: "ระยะเวลาเปิดทำงาน",
    health_sessions_active: "สตรีมที่กำลังรัน",
    health_pipeline_fps: "เฟรมเรตสตรีมมิ่ง",
    health_view_toggle_show: "แสดงสถานะสุขภาพระบบ",
    health_view_toggle_hide: "ซ่อนสถานะสุขภาพระบบ",

    // General
    btn_save: "บันทึกข้อมูล",
    btn_cancel: "ยกเลิก",
    btn_delete: "ลบ",
    btn_retry: "ลองใหม่ (Retry)",
    loading: "กำลังโหลดข้อมูล...",
    theme_light: "เปลี่ยนเป็นโหมดสว่าง (Light Mode)",
    theme_dark: "เปลี่ยนเป็นโหมดมืด (Dark Mode)",
    lang_label: "เปลี่ยนภาษา (TH / EN)"
  },
  en: {
    // Navigation & Shell
    nav_dashboard: "Live Dashboard",
    nav_incidents: "Incident History",
    nav_cameras: "Camera Management",
    nav_test: "Video Testing",
    nav_search: "Semantic Search",
    nav_settings: "System Settings",
    nav_main_ops: "Main Operations",
    nav_logout: "Sign Out",
    nav_system_live: "SYSTEM LIVE",
    nav_siren_on: "SIREN ON",
    nav_siren_off: "MUTED",
    nav_notifications: "Notifications",
    nav_brand_title: "FIGHT DETECTION",
    nav_brand_subtitle: "SOC MONITORING",
    nav_authenticating: "Authenticating...",

    // Semantic Search
    search_title: "Semantic Video Search",
    search_subtitle: "VLM-POWERED NATURAL LANGUAGE VIDEO RETRIEVAL",
    search_placeholder: "Search e.g. 'red shirt', 'black shirt', 'blue jeans', 'running', '2 people'...",
    search_btn: "Search",
    search_quick_suggestions: "Popular Suggestions:",
    search_all_videos: "All System Videos",
    search_results_found: "Matching Segments Found",
    search_no_results: "No segments match your search query",
    search_jump_to_time: "Click to jump to this timestamp",
    search_index_now: "Index Video for Retrieval",
    search_indexing: "Analyzing with VLM...",
    search_indexed: "Indexed & Ready",
    search_not_indexed: "Not Indexed",
    search_people_count: "Person Count",

    // Alerts
    alert_fight_detected: "Fight Incident Detected!",
    alert_confidence: "CONFIDENCE",
    alert_view_incident: "View Incident Details",

    // Dashboard
    dash_title: "Real-time Surveillance Operations Center",
    dash_subtitle: "SOC LIVE OPERATIONS & MONITORING",
    dash_today_incidents: "Today's Incidents",
    dash_pending_review: "Pending Review",
    dash_cameras_online: "Cameras Online",
    dash_total_incidents: "Total Incidents",
    dash_cctv_units: "CCTV Cameras in System",
    dash_manage_cameras: "Manage All Cameras",
    dash_no_cameras: "No CCTV cameras registered in the system",
    dash_add_first_cam: "Add First Camera",
    dash_add_new_cam: "Add New Camera",
    dash_open_stream: "Launch Stream",
    dash_live_badge: "LIVE",
    dash_click_preview: "Click for Live Feed & AI",
    dash_recent_incidents: "Recent Incident Detections",
    dash_view_all_history: "View Full History",
    dash_no_recent_incidents: "No fight incidents detected in this timeframe",
    dash_col_datetime: "Date & Time",
    dash_col_camera: "Camera & Location",
    dash_col_confidence: "Confidence Score",
    dash_col_status: "Review Status",
    dash_col_actions: "Action",
    dash_status_reviewed: "Reviewed",
    dash_status_pending: "Pending",
    dash_btn_view_details: "View Details",
    dash_modal_live_stream: "LIVE AI STREAM",
    dash_modal_ai_active: "REAL-TIME POSE ESTIMATION & FIGHT CLASSIFIER ACTIVE",
    dash_modal_goto_test: "Open In-Depth Video Lab",

    // Login
    login_brand_title: "FIGHT DETECTION",
    login_brand_subtitle: "Real-time CCTV Monitoring System",
    login_heading: "Operational Sign-In",
    login_subheading: "Please enter authorized security credentials to proceed",
    login_username: "Username / Email",
    login_password: "Password",
    login_submit: "Sign In",
    login_submitting: "Authenticating...",
    login_back_home: "Back to Welcome Page",
    login_footer: "SOC VERSION 1.0.0 — RESTRICTED ACCESS",
    login_demo_admin: "Admin Account",
    login_demo_viewer: "Viewer Account",
    login_quick_fill: "Quick Demo Credentials:",
    login_badge_encrypted: "SHA-256 / AES Token Security",
    login_badge_ai_ready: "BiGRU + YOLO11n-Pose Engine Online",

    // System Health
    health_title: "System Health & Hardware Telemetry",
    health_subtitle: "HARDWARE TELEMETRY & AI ENGINE STATUS",
    health_ai_engine: "AI Engine Status",
    health_gpu_vram: "GPU VRAM Usage",
    health_ram: "System RAM",
    health_cpu: "CPU Utilization",
    health_storage: "Storage Allocation",
    health_throughput: "Streaming Throughput",
    health_latency: "Inference Latency",
    health_device: "Compute Device",
    health_active_model: "Active AI Model",
    health_status_healthy: "Healthy",
    health_status_warning: "High Load",
    health_status_normal: "Normal",
    health_auto_refresh: "Auto Refresh (10s)",
    health_refresh_now: "Refresh Telemetry",
    health_clips_size: "Recorded Clips Size",
    health_uptime: "System Uptime",
    health_sessions_active: "Active Streams",
    health_pipeline_fps: "Pipeline FPS Target",
    health_view_toggle_show: "Show System Health Panel",
    health_view_toggle_hide: "Hide System Health Panel",

    // General
    btn_save: "Save Changes",
    btn_cancel: "Cancel",
    btn_delete: "Delete",
    btn_retry: "Retry Connection",
    loading: "Loading system data...",
    theme_light: "Switch to Light Mode",
    theme_dark: "Switch to Dark Mode",
    lang_label: "Switch Language (TH / EN)"
  }
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "th",
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: translations.th
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("th");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("preferred_lang") as Language;
      if (saved === "th" || saved === "en") {
        setLanguageState(saved);
      }
    } catch {}
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem("preferred_lang", lang);
    } catch {}
  };

  const toggleLanguage = () => {
    const nextLang = language === "th" ? "en" : "th";
    setLanguage(nextLang);
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t: translations[language]
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
