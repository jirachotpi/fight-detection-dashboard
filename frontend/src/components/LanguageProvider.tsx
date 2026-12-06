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
  login_username_placeholder: string;
  login_password_placeholder: string;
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

  // Welcome / Landing Page
  welcome_badge: string;
  welcome_title_line1: string;
  welcome_title_line2: string;
  welcome_desc: string;
  welcome_accuracy_label: string;
  welcome_auc_label: string;
  welcome_latency_label: string;
  welcome_cta_soc: string;
  welcome_cta_start: string;
  welcome_cta_test: string;
  welcome_sys_overview: string;
  welcome_sys_online: string;
  welcome_ai_neural_engine: string;
  welcome_pose_engine: string;
  welcome_event_gateway: string;
  welcome_monitoring_stats: string;
  welcome_cctv_fleet: string;
  welcome_total_audit: string;
  welcome_architecture_title: string;
  welcome_architecture_sub: string;
  welcome_card1_title: string;
  welcome_card1_desc: string;
  welcome_card2_title: string;
  welcome_card2_desc: string;
  welcome_card3_title: string;
  welcome_card3_desc: string;
  welcome_card4_title: string;
  welcome_card4_desc: string;
  welcome_footer_title: string;
  welcome_footer_sub: string;

  // Incidents Source Tabs & Actions
  incidents_tab_all: string;
  incidents_tab_camera: string;
  incidents_tab_test: string;
  incidents_badge_camera: string;
  incidents_badge_test: string;
  incidents_btn_delete: string;
  incidents_btn_clear_test: string;
  incidents_confirm_delete: string;
  incidents_confirm_clear_test: string;
  incidents_deleted_success: string;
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
    login_username_placeholder: "กรอกชื่อผู้ใช้งาน หรืออีเมล",
    login_password_placeholder: "กรอกรหัสผ่านเพื่อเข้าสู่ระบบ",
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
    lang_label: "เปลี่ยนภาษา (TH / EN)",

    // Welcome / Landing Page
    welcome_badge: "แพลตฟอร์มวิเคราะห์วิดีโอปัญญาประดิษฐ์แบบเรียลไทม์",
    welcome_title_line1: "ระบบเฝ้าระวังและตรวจจับการทะเลาะวิวาท",
    welcome_title_line2: "ผ่านกล้องวงจรปิดแบบเรียลไทม์",
    welcome_desc: "นวัตกรรมระบบรักษาความปลอดภัยอัจฉริยะ วิเคราะห์พฤติกรรมและความรุนแรงในกล้อง CCTV อัตโนมัติด้วยโครงข่ายประสาทเทียมแบบอนุกรมเวลา (YOLO11 Pose Estimation + BiGRU Fight Detection Neural Engine) ประมวลผลความเร็วสูงระดับ Sub-Millisecond เพื่อการตรวจจับแม่นยำและแจ้งเตือนระงับเหตุได้ทันที",
    welcome_accuracy_label: "ความแม่นยำโมเดล",
    welcome_auc_label: "คะแนน AUC-ROC",
    welcome_latency_label: "ความหน่วง GPU / คู่บุคคล",
    welcome_cta_soc: "เข้าสู่ศูนย์ควบคุมการเฝ้าระวัง",
    welcome_cta_start: "เข้าสู่ระบบเพื่อเริ่มต้นใช้งาน",
    welcome_cta_test: "ทดสอบวิดีโอสด",
    welcome_sys_overview: "ภาพรวมสถานะระบบและการเฝ้าระวัง",
    welcome_sys_online: "ออนไลน์",
    welcome_ai_neural_engine: "โมเดลปัญญาประดิษฐ์ AI (พร้อมใช้งาน)",
    welcome_pose_engine: "ระบบตรวจจับท่าทางและโครงกระดูก",
    welcome_event_gateway: "ช่องทางส่งสัญญาณเหตุการณ์แบบเรียลไทม์",
    welcome_monitoring_stats: "สถิติการเฝ้าระวังสด",
    welcome_cctv_fleet: "กล้องออนไลน์",
    welcome_total_audit: "เหตุการณ์ที่บันทึก",
    welcome_architecture_title: "สถาปัตยกรรมและเทคโนโลยีหลักของระบบ",
    welcome_architecture_sub: "SYSTEM ARCHITECTURE & CORE AI ENGINES",
    welcome_card1_title: "YOLO11 Pose Extractor",
    welcome_card1_desc: "สกัดตำแหน่งข้อต่อร่างกาย 17 จุด ของตัวบุคคลในวิดีโอแบบเรียลไทม์บน GPU พร้อมคำนวณจุดศูนย์ถ่วงร่างกายเพื่อติดตามคู่เป้าหมาย",
    welcome_card2_title: "9-Physics Kinematics",
    welcome_card2_desc: "คำนวณฟีเจอร์ทางพลศาสตร์การเคลื่อนไหว ได้แก่ ความเร็ว ความเร่ง ทิศทางการพุ่งเข้าหากัน และระยะห่างสัมพัทธ์ระหว่างคู่กรณีอย่างแม่นยำ",
    welcome_card3_title: "2-Layer BiGRU Classifier",
    welcome_card3_desc: "โครงข่ายประสาทเทียมสองทิศทาง (~85K พารามิเตอร์) ร่วมกับตัวกรอง Moving Average (W=7) ประมวลผลบน GPU ในเวลา 1.5 ms (46–100+ FPS) พร้อมสลับโมเดลแบบ Hot-Swap",
    welcome_card4_title: "Real-Time SOC Event Bus",
    welcome_card4_desc: "ระบบกระจายสัญญาณแจ้งเตือนผ่าน Redis Pub/Sub สู่หน้าเว็บผ่าน WebSocket ถ่ายภาพ Snapshot และตัดคลิปวิดีโอหลักฐานอัตโนมัติ",
    welcome_footer_title: "FIGHT DETECTION SURVEILLANCE SYSTEM",
    welcome_footer_sub: "POWERED BY DEEP LEARNING & FASTAPI DASHBOARD",

    // Incidents Source Tabs & Actions
    incidents_tab_all: "ทั้งหมด",
    incidents_tab_camera: "กล้องวงจรปิดจริง",
    incidents_tab_test: "วิดีโอทดสอบ",
    incidents_badge_camera: "กล้องวงจรปิด CCTV",
    incidents_badge_test: "วิดีโอทดสอบ (Test Lab)",
    incidents_btn_delete: "ลบรายการนี้",
    incidents_btn_clear_test: "ล้างประวัติการทดสอบทั้งหมด",
    incidents_confirm_delete: "ต้องการลบข้อมูลเหตุการณ์นี้พร้อมไฟล์หลักฐานที่เกี่ยวข้อง ใช่หรือไม่?",
    incidents_confirm_clear_test: "ต้องการลบประวัติการทดสอบทั้งหมด ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้",
    incidents_deleted_success: "ลบข้อมูลเหตุการณ์เรียบร้อยแล้ว"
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
    login_username_placeholder: "Enter username or email",
    login_password_placeholder: "Enter your password",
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
    lang_label: "Switch Language (TH / EN)",

    // Welcome / Landing Page
    welcome_badge: "REAL-TIME AI VIDEO ANALYTICS PLATFORM",
    welcome_title_line1: "Real-time AI Video Surveillance",
    welcome_title_line2: "Automated Fight & Violence Detection",
    welcome_desc: "State-of-the-art surveillance intelligence for automated violence detection in CCTV streams powered by spatiotemporal neural networks (YOLO11 Pose Estimation + BiGRU Fight Classifier Engine). Delivers sub-millisecond GPU inference for immediate threat containment and automated dispatch.",
    welcome_accuracy_label: "Model Accuracy",
    welcome_auc_label: "AUC-ROC Score",
    welcome_latency_label: "GPU Latency / Pair",
    welcome_cta_soc: "Access Operations Dashboard",
    welcome_cta_start: "Sign In to Get Started",
    welcome_cta_test: "Live Video Testing",
    welcome_sys_overview: "SYSTEM OVERVIEW & MONITORING",
    welcome_sys_online: "ONLINE",
    welcome_ai_neural_engine: "AI Neural Engine (Active)",
    welcome_pose_engine: "Pose Tracking Engine",
    welcome_event_gateway: "Real-Time Event Gateway",
    welcome_monitoring_stats: "Live Monitoring Stats",
    welcome_cctv_fleet: "Cameras Online",
    welcome_total_audit: "Total Audit Logs",
    welcome_architecture_title: "System Architecture & Core Technologies",
    welcome_architecture_sub: "SYSTEM ARCHITECTURE & CORE AI ENGINES",
    welcome_card1_title: "YOLO11 Pose Extractor",
    welcome_card1_desc: "Extracts 17 skeletal joint keypoints per individual in real-time on GPU, with centroid trajectory tracking across frames.",
    welcome_card2_title: "9-Physics Kinematics",
    welcome_card2_desc: "Computes motion kinematics including relative velocities, closing accelerations, directional vectors, and inter-person proximity.",
    welcome_card3_title: "2-Layer BiGRU Classifier",
    welcome_card3_desc: "Lightweight bidirectional recurrent classifier (~85K params) with Moving Average (W=7) smoothing, achieving 1.5 ms GPU inference (46–100+ FPS) and hot-swappable weights.",
    welcome_card4_title: "Real-Time SOC Event Bus",
    welcome_card4_desc: "Distributed event signaling via Redis Pub/Sub, live WebSocket delivery, automated evidence snapshots, and incident video clipping.",
    welcome_footer_title: "FIGHT DETECTION SURVEILLANCE SYSTEM",
    welcome_footer_sub: "POWERED BY DEEP LEARNING & FASTAPI DASHBOARD",

    // Incidents Source Tabs & Actions
    incidents_tab_all: "All Incidents",
    incidents_tab_camera: "Real CCTV Cameras",
    incidents_tab_test: "Test Lab Videos",
    incidents_badge_camera: "CCTV Camera",
    incidents_badge_test: "Test Lab",
    incidents_btn_delete: "Delete Incident",
    incidents_btn_clear_test: "Clear All Test Logs",
    incidents_confirm_delete: "Are you sure you want to delete this incident and its media evidence files?",
    incidents_confirm_clear_test: "Are you sure you want to permanently clear all test incident records? This action cannot be undone.",
    incidents_deleted_success: "Incident deleted successfully"
  }
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: translations.en
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("preferred_lang") as Language;
      if (saved === "th" || saved === "en") {
        setLanguageState(saved);
        document.documentElement.lang = saved;
      } else {
        document.documentElement.lang = "en";
      }
    } catch {}
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem("preferred_lang", lang);
      document.documentElement.lang = lang;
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
