// Type definitions for the application

export interface User {
  id: string;
  username: string;
  email: string;
  role: "admin" | "viewer";
  is_active: boolean;
  created_at: string;
}

export interface Camera {
  id: string;
  name: string;
  source_type: "rtsp" | "http" | "webcam" | "file";
  source_url: string;
  location: string;
  status: "online" | "offline" | "error" | "stopped";
  threshold: number;
  is_active: boolean;
  last_seen: string | null;
  created_at: string;
}

export interface Incident {
  id: string;
  camera_id: string;
  camera_name: string;
  location: string;
  confidence: number;
  track_ids: number[];
  thumbnail_path: string | null;
  clip_path: string | null;
  model_used: string;
  alert_sent: boolean;
  reviewed: boolean;
  reviewed_by: string | null;
  review_note: string | null;
  timestamp: string;
  duration_seconds: number | null;
}

export interface IncidentListResponse {
  total: number;
  page: number;
  limit: number;
  pages: number;
  items: Incident[];
}

export interface AIModel {
  id: string;
  filename: string;
  display_name: string;
  architecture: string;
  metrics: {
    accuracy?: number;
    f1_fight?: number;
    auc_roc?: number;
    recall_fight?: number;
    precision_fight?: number;
  };
  is_active: boolean;
  sequence_length: number;
  num_features: number;
  file_size_mb: number;
  uploaded_at: string;
  uploaded_by: string;
}

export interface Stats {
  total_incidents: number;
  today_incidents: number;
  unreviewed_incidents: number;
  cameras_online: number;
  cameras_total: number;
}

export interface Notification {
  id: string;
  incident_id: string;
  camera_name: string;
  location: string;
  confidence: number;
  timestamp: string;
  is_read: boolean;
}

// WebSocket event types
export type WSEvent =
  | { type: "fight_detected"; incident_id: string; camera_id: string; camera_name: string; location: string; confidence: number; timestamp: string }
  | { type: "camera_status"; camera_id: string; status: Camera["status"]; timestamp: string }
  | { type: "ping" };

export interface SystemSettings {
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_from: string;
  alert_emails: string[];
  has_password: boolean;
  dashboard_url: string;
  is_enabled: boolean;
}
