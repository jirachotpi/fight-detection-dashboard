import type {
  User,
  Camera,
  Incident,
  IncidentListResponse,
  AIModel,
  Stats,
  SystemSettings,
  SystemHealth,
  SemanticVideo,
  SemanticSegment,
  SemanticSearchResponse,
} from "@/types";

export const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export const DEMO_USER: User = {
  id: "demo-admin-001",
  username: "admin",
  email: "jirachot.pim@gmail.com",
  role: "admin",
  is_active: true,
  created_at: "2026-03-01T08:00:00Z",
};

export const DEMO_PUBLIC_STATS = {
  status: "online",
  total_incidents: 4,
  cameras_online: 4,
  cameras_total: 4,
  active_model: {
    display_name: "2-Layer BiGRU + causal Moving Average (W=7)",
    architecture: "2-Layer BiGRU (9 Physics Features)",
    metrics: {
      accuracy: 0.9679,
      auc_roc: 0.9807,
      recall_fight: 0.8691,
      f1_fight: 0.8702,
    },
    filename: "fight_detection_final_BiGRU.keras",
  },
};

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

export const DEMO_CAMERA_FEEDS: Record<string, { video: string; poster: string }> = {
  "cam-01": { video: "/videos/demo/incident_2.mp4", poster: "/images/demo/incident_2.jpg" },
  "cam-02": { video: "/videos/demo/incident_1.mp4", poster: "/images/demo/incident_1.jpg" },
  "cam-03": { video: "/videos/demo/cam_03.mp4", poster: "/images/demo/cam_03.jpg" },
  "cam-04": { video: "/videos/demo/cam_04.mp4", poster: "/images/demo/cam_04.jpg" },
};

export function getDemoCameraFeed(cameraId?: string) {
  if (cameraId && DEMO_CAMERA_FEEDS[cameraId]) {
    return DEMO_CAMERA_FEEDS[cameraId];
  }
  return DEMO_CAMERA_FEEDS["cam-03"];
}

let demoCameras: Camera[] = [
  {
    id: "cam-01",
    name: "CAM-01: Perimeter Gate (Camera 1)",
    source_type: "rtsp",
    source_url: "rtsp://192.168.1.101:554/live/stream1",
    location: "East Gate Driveway & Fence",
    status: "online",
    threshold: 0.5,
    is_active: true,
    last_seen: minsAgo(0),
    created_at: "2026-03-01T09:00:00Z",
  },
  {
    id: "cam-02",
    name: "CAM-02: Parking Lot Zone B",
    source_type: "rtsp",
    source_url: "rtsp://192.168.1.102:554/live/stream1",
    location: "Outdoor Vehicle Parking Area",
    status: "online",
    threshold: 0.5,
    is_active: true,
    last_seen: minsAgo(0),
    created_at: "2026-03-01T09:05:00Z",
  },
  {
    id: "cam-03",
    name: "CAM-03: Building A Lobby",
    source_type: "rtsp",
    source_url: "rtsp://192.168.1.103:554/live/stream1",
    location: "Building A — Ground Floor Reception",
    status: "online",
    threshold: 0.55,
    is_active: true,
    last_seen: minsAgo(0),
    created_at: "2026-03-01T09:10:00Z",
  },
  {
    id: "cam-04",
    name: "CAM-04: Skywalk C-D Corridor",
    source_type: "http",
    source_url: "http://192.168.1.104:8080/mjpeg",
    location: "Level 2 Pedestrian Skywalk",
    status: "online",
    threshold: 0.6,
    is_active: true,
    last_seen: minsAgo(1),
    created_at: "2026-03-01T09:15:00Z",
  },
];

let demoIncidents: Incident[] = [
  {
    id: "inc-demo-001",
    camera_id: "cam-02",
    camera_name: "CAM-02: Parking Lot Zone B",
    location: "Outdoor Vehicle Parking Area",
    confidence: 0.94,
    track_ids: [3, 11],
    thumbnail_path: "/images/demo/incident_1.jpg",
    clip_path: "/videos/demo/incident_1.mp4",
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: true,
    reviewed: false,
    reviewed_by: null,
    review_note: null,
    timestamp: minsAgo(8),
    duration_seconds: 5.0,
    source_type: "camera",
  },
  {
    id: "inc-demo-002",
    camera_id: "cam-01",
    camera_name: "CAM-01: Perimeter Gate (Camera 1)",
    location: "East Gate Driveway & Fence",
    confidence: 0.81,
    track_ids: [602, 608],
    thumbnail_path: "/images/demo/incident_2.jpg",
    clip_path: "/videos/demo/incident_2.mp4",
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: true,
    reviewed: true,
    reviewed_by: "admin",
    review_note: "Verified close-range altercation near fence; security officer dispatched.",
    timestamp: minsAgo(42),
    duration_seconds: 5.0,
    source_type: "camera",
  },
  {
    id: "inc-demo-003",
    camera_id: "cam-01",
    camera_name: "CAM-01: Perimeter Gate (Camera 1)",
    location: "East Gate Driveway & Fence",
    confidence: 0.80,
    track_ids: [44, 51],
    thumbnail_path: "/images/demo/incident_3.jpg",
    clip_path: "/videos/demo/incident_3.mp4",
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: true,
    reviewed: false,
    reviewed_by: null,
    review_note: null,
    timestamp: minsAgo(105),
    duration_seconds: 5.0,
    source_type: "camera",
  },
  {
    id: "inc-demo-004",
    camera_id: "test-lab",
    camera_name: "Video Test Lab (CCTV Evaluation Clip)",
    location: "Interactive Video Test Laboratory",
    confidence: 0.94,
    track_ids: [3, 11],
    thumbnail_path: "/images/demo/incident_1.jpg",
    clip_path: "/videos/demo/incident_1.mp4",
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: false,
    reviewed: true,
    reviewed_by: "admin",
    review_note: "Dry-run test evaluation clip verified.",
    timestamp: minsAgo(190),
    duration_seconds: 5.0,
    source_type: "test",
  },
];

let demoModels: AIModel[] = [
  {
    id: "model-bigru-smoothed",
    filename: "fight_detection_final_BiGRU.keras",
    display_name: "2-Layer BiGRU + causal Moving Average (W=7)",
    architecture: "2-Layer BiGRU (108,481 params, 9 Physics Features)",
    metrics: {
      accuracy: 0.9679,
      f1_fight: 0.8702,
      auc_roc: 0.9807,
      recall_fight: 0.8691,
      precision_fight: 0.8714,
    },
    is_active: true,
    sequence_length: 64,
    num_features: 9,
    file_size_mb: 1.31,
    uploaded_at: "2026-03-12T02:29:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
  {
    id: "model-bilstm-smoothed",
    filename: "fight_detection_final_BiLSTM.keras",
    display_name: "2-Layer BiLSTM + causal Moving Average (W=7)",
    architecture: "2-Layer BiLSTM (141,889 params, 9 Physics Features)",
    metrics: {
      accuracy: 0.9641,
      f1_fight: 0.8549,
      auc_roc: 0.9763,
      recall_fight: 0.8539,
      precision_fight: 0.8559,
    },
    is_active: false,
    sequence_length: 64,
    num_features: 9,
    file_size_mb: 1.69,
    uploaded_at: "2026-03-10T14:15:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
  {
    id: "model-bigru-baseline",
    filename: "fight_detection_BiGRU_baseline.keras",
    display_name: "2-Layer BiGRU (Baseline — Unsmoothed)",
    architecture: "2-Layer BiGRU (108,481 params, 9 Physics Features)",
    metrics: {
      accuracy: 0.9567,
      f1_fight: 0.8285,
      auc_roc: 0.9807,
      recall_fight: 0.8450,
      precision_fight: 0.8126,
    },
    is_active: false,
    sequence_length: 64,
    num_features: 9,
    file_size_mb: 1.31,
    uploaded_at: "2026-03-08T20:31:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
  {
    id: "model-bilstm-baseline",
    filename: "fight_detection_BiLSTM_baseline.keras",
    display_name: "2-Layer BiLSTM (Baseline — Unsmoothed)",
    architecture: "2-Layer BiLSTM (141,889 params, 9 Physics Features)",
    metrics: {
      accuracy: 0.9508,
      f1_fight: 0.8062,
      auc_roc: 0.9763,
      recall_fight: 0.8273,
      precision_fight: 0.7862,
    },
    is_active: false,
    sequence_length: 64,
    num_features: 9,
    file_size_mb: 1.69,
    uploaded_at: "2026-03-08T18:00:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
];

let demoSettings: SystemSettings = {
  smtp_host: "smtp.gmail.com",
  smtp_port: 587,
  smtp_user: "alerts@fight-detection.demo",
  smtp_from: "Fight Detection SOC <alerts@fight-detection.demo>",
  alert_emails: ["security-ops@campus.edu"],
  has_password: true,
  dashboard_url: "https://fight-detection-dashboard.vercel.app",
  is_enabled: true,
};

const demoSemanticVideos: SemanticVideo[] = [
  {
    video_id: "vid-cam02-parking",
    filename: "CAM02_ParkingLot_Night.mp4",
    video_path: "/videos/demo/incident_1.mp4",
    video_url: "/videos/demo/incident_1.mp4",
    file_size_mb: 1.3,
    is_indexed: true,
    total_segments: 1,
    duration_seconds: 5,
    indexed_at: minsAgo(35),
    status: "indexed",
  },
  {
    video_id: "vid-cam01-gate",
    filename: "CAM01_PerimeterGate_Day.mp4",
    video_path: "/videos/demo/incident_2.mp4",
    video_url: "/videos/demo/incident_2.mp4",
    file_size_mb: 1.3,
    is_indexed: true,
    total_segments: 1,
    duration_seconds: 5,
    indexed_at: minsAgo(80),
    status: "indexed",
  },
  {
    video_id: "vid-cam01-gate-clip2",
    filename: "CAM01_PerimeterGate_Event2.mp4",
    video_path: "/videos/demo/incident_3.mp4",
    video_url: "/videos/demo/incident_3.mp4",
    file_size_mb: 1.3,
    is_indexed: true,
    total_segments: 1,
    duration_seconds: 5,
    indexed_at: minsAgo(105),
    status: "indexed",
  },
];

const demoSemanticSegments: SemanticSegment[] = [
  {
    id: "seg-01",
    video_id: "vid-cam02-parking",
    video_path: "/videos/demo/incident_1.mp4",
    video_title: "CAM02_ParkingLot_Night.mp4",
    segment_index: 1,
    start_sec: 0,
    end_sec: 5,
    timestamp_label: "00:00 - 00:05",
    thumbnail_url: "/images/demo/incident_1.jpg",
    thumbnail_path: "/images/demo/incident_1.jpg",
    description: "Two individuals (Track ID:3 and ID:11) fighting in close proximity beside a dark sedan in the parking lot at night.",
    tags: ["fighting", "parking lot", "car", "night", "2 people", "rapid movement", "ทะเลาะวิวาท", "ต่อยกัน", "ลานจอดรถ", "รถยนต์", "กลางคืน", "2 คน", "ขยับตัว"],
    people_count: 2,
    match_score: 93,
    created_at: minsAgo(35),
  },
  {
    id: "seg-02",
    video_id: "vid-cam01-gate",
    video_path: "/videos/demo/incident_2.mp4",
    video_title: "CAM01_PerimeterGate_Day.mp4",
    segment_index: 1,
    start_sec: 0,
    end_sec: 5,
    timestamp_label: "00:00 - 00:05",
    thumbnail_url: "/images/demo/incident_2.jpg",
    thumbnail_path: "/images/demo/incident_2.jpg",
    description: "Close-quarters physical altercation between two individuals (Track ID:602 and ID:608) next to the white perimeter fence on Camera 1.",
    tags: ["fighting", "white shirt", "blue jeans", "fence", "driveway", "2 people", "standing", "ทะเลาะกัน", "ผลักกัน", "เสื้อขาว", "กางเกงยีนส์", "รั้ว", "2 คน", "ยืน"],
    people_count: 2,
    match_score: 88,
    created_at: minsAgo(80),
  },
  {
    id: "seg-03",
    video_id: "vid-cam01-gate-clip2",
    video_path: "/videos/demo/incident_3.mp4",
    video_title: "CAM01_PerimeterGate_Event2.mp4",
    segment_index: 1,
    start_sec: 0,
    end_sec: 5,
    timestamp_label: "00:00 - 00:05",
    thumbnail_url: "/images/demo/incident_3.jpg",
    thumbnail_path: "/images/demo/incident_3.jpg",
    description: "Two subjects in dark clothing (Track ID:44 and ID:51) engaging in a physical confrontation with one bystander (ID:56) nearby.",
    tags: ["dark shirt", "black shirt", "fighting", "3 people", "rapid movement", "เสื้อดำ", "เสื้อสีเข้ม", "ต่อยกัน", "3 คน", "ขยับตัว"],
    people_count: 3,
    match_score: 85,
    created_at: minsAgo(105),
  },
];

function delay<T>(value: T, ms = 120): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export const demoApi = {
  auth: {
    login: async (_username: string, _password: string) =>
      delay({ access_token: "demo-jwt-token-portfolio", user: DEMO_USER }),
    me: async () => delay(DEMO_USER),
    changePassword: async (_currentPassword: string, _newPassword: string) =>
      delay({ ok: true, message: "Demo Mode: password change simulated." }),
  },

  cameras: {
    list: async () => delay([...demoCameras]),
    get: async (id: string) => {
      const found = demoCameras.find((c) => c.id === id) || demoCameras[0];
      return delay({ ...found });
    },
    create: async (data: Partial<Camera>) => {
      const created: Camera = {
        id: `cam-${Date.now()}`,
        name: data.name || "New CCTV Camera",
        source_type: data.source_type || "rtsp",
        source_url: data.source_url || "rtsp://192.168.1.200:554/stream",
        location: data.location || "Monitoring Zone",
        status: "online",
        threshold: data.threshold ?? 0.5,
        is_active: true,
        last_seen: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      demoCameras = [created, ...demoCameras];
      return delay(created);
    },
    update: async (id: string, data: Partial<Camera>) => {
      demoCameras = demoCameras.map((c) => (c.id === id ? { ...c, ...data } : c));
      const updated = demoCameras.find((c) => c.id === id) || demoCameras[0];
      return delay({ ...updated });
    },
    delete: async (id: string) => {
      demoCameras = demoCameras.filter((c) => c.id !== id);
      return delay(null);
    },
  },

  incidents: {
    list: async (params?: {
      page?: number;
      limit?: number;
      camera_id?: string;
      source_type?: string;
      start_date?: string;
      end_date?: string;
      reviewed?: boolean;
    }): Promise<IncidentListResponse> => {
      let filtered = [...demoIncidents];
      if (params?.camera_id) {
        filtered = filtered.filter((i) => i.camera_id === params.camera_id);
      }
      if (params?.source_type && params.source_type !== "all") {
        filtered = filtered.filter((i) => i.source_type === params.source_type);
      }
      if (params?.reviewed !== undefined) {
        filtered = filtered.filter((i) => i.reviewed === params.reviewed);
      }
      const page = params?.page || 1;
      const limit = params?.limit || 20;
      const start = (page - 1) * limit;
      return delay({
        total: filtered.length,
        page,
        limit,
        pages: Math.max(1, Math.ceil(filtered.length / limit)),
        items: filtered.slice(start, start + limit),
      });
    },
    get: async (id: string) => {
      const found = demoIncidents.find((i) => i.id === id) || demoIncidents[0];
      return delay({ ...found });
    },
    stats: async (): Promise<Stats> =>
      delay({
        total_incidents: demoIncidents.length,
        today_incidents: demoIncidents.filter((i) => i.source_type === "camera").length,
        unreviewed_incidents: demoIncidents.filter((i) => !i.reviewed).length,
        cameras_online: demoCameras.filter((c) => c.status === "online").length,
        cameras_total: demoCameras.length,
      }),
    review: async (id: string, reviewed: boolean, note?: string) => {
      demoIncidents = demoIncidents.map((i) =>
        i.id === id
          ? { ...i, reviewed, reviewed_by: DEMO_USER.username, review_note: note ?? i.review_note }
          : i
      );
      const updated = demoIncidents.find((i) => i.id === id) || demoIncidents[0];
      return delay({ ...updated });
    },
    delete: async (id: string) => {
      demoIncidents = demoIncidents.filter((i) => i.id !== id);
      return delay({ ok: true, message: "Deleted demo incident", id });
    },
    resendEmail: async (_id: string) =>
      delay({ ok: true, message: "Demo Mode: Email alert simulated successfully." }),
    clearTest: async () => {
      const before = demoIncidents.length;
      demoIncidents = demoIncidents.filter((i) => i.source_type !== "test");
      return delay({
        ok: true,
        message: "Cleared test incidents in Demo Mode",
        deleted_count: before - demoIncidents.length,
      });
    },
    testVideo: async (_file: File, _modelId?: string, _threshold?: number) =>
      delay(
        {
          total_fights: 2,
          detections: [
            { timestamp: 3.4, confidence: 0.94 },
            { timestamp: 6.8, confidence: 0.88 },
          ],
          duration_seconds: 10.0,
        },
        600
      ),
    getClipUrl: (clipPath?: string | null, _download: boolean = false) => clipPath || null,
  },

  models: {
    list: async () => delay([...demoModels]),
    active: async () => delay(demoModels.find((m) => m.is_active) || demoModels[0]),
    activate: async (id: string) => {
      demoModels = demoModels.map((m) => ({ ...m, is_active: m.id === id }));
      const active = demoModels.find((m) => m.is_active) || demoModels[0];
      return delay({ ...active });
    },
    delete: async (id: string) => {
      demoModels = demoModels.filter((m) => m.id !== id);
      return delay(null);
    },
    upload: async (file: File, name: string, architecture: string, accuracy?: string) => {
      const created: AIModel = {
        id: `model-${Date.now()}`,
        filename: file.name || "custom_model.keras",
        display_name: name || "Custom 2-Layer BiGRU",
        architecture: architecture || "2-Layer BiGRU",
        metrics: { accuracy: accuracy ? parseFloat(accuracy) : 0.9679 },
        is_active: false,
        sequence_length: 64,
        num_features: 9,
        file_size_mb: Number(((file.size || 1372512) / (1024 * 1024)).toFixed(2)),
        uploaded_at: new Date().toISOString(),
        uploaded_by: "Jirachot Pimpalia",
      };
      demoModels = [created, ...demoModels];
      return delay(created, 400);
    },
  },

  system: {
    getSettings: async () => delay({ ...demoSettings }),
    updateSettings: async (data: Partial<SystemSettings> & { smtp_password?: string }) => {
      demoSettings = { ...demoSettings, ...data };
      return delay({
        ok: true,
        message: "Demo Mode: Settings updated in session.",
        settings: { ...demoSettings },
      });
    },
    testEmail: async (_recipient?: string) =>
      delay({ ok: true, message: "Demo Mode: Test email alert simulated." }),
    getHealth: async (): Promise<SystemHealth> => {
      const activeModel = demoModels.find((m) => m.is_active) || demoModels[0];
      return delay({
        status: "healthy",
        timestamp: new Date().toISOString(),
        cpu: { percent: 24.5, logical_cores: 12, physical_cores: 6 },
        memory: { total_gb: 16.0, used_gb: 7.4, free_gb: 8.6, percent: 46.2 },
        gpu: {
          is_available: true,
          name: "NVIDIA GeForce RTX 5060 (8 GB GDDR7)",
          vram_total_gb: 8.0,
          vram_used_gb: 2.1,
          vram_percent: 26.3,
          gpu_utilization_percent: 38,
          status: "online",
        },
        storage: {
          total_gb: 512,
          used_gb: 184,
          free_gb: 328,
          percent: 35.9,
          clips_size_mb: 142.5,
          clips_count: 18,
          thumbnails_size_mb: 12.4,
          thumbnails_count: demoIncidents.length,
        },
        ai_engine: {
          status: "ready",
          active_model_name: activeModel.display_name,
          active_model_arch: activeModel.architecture,
          active_model_filename: activeModel.filename,
          pose_model: "YOLO11-Pose (COCO 17 Keypoints)",
          tracker: "ByteTrack",
          device: "CUDA:0 (RTX 5060)",
          estimated_latency_ms: 1.5,
          cached_engines: 1,
        },
        streaming: {
          active_sessions: demoCameras.length,
          target_fps: 30,
          pipeline_fps: 64.0,
          cameras_online: demoCameras.filter((c) => c.status === "online").length,
          cameras_total: demoCameras.length,
        },
        system: {
          uptime_seconds: 86420,
          uptime_formatted: "1d 0h 0m",
          db_status: "connected (demo)",
        },
      });
    },
  },

  semantic: {
    listVideos: async () => delay([...demoSemanticVideos]),
    indexVideo: async (data: { video_id: string }) =>
      delay({
        ok: true,
        message: "Demo Mode: Video indexed with Multimodal Multilingual CLIP (clip-ViT-B-32-multilingual-v1).",
        video_id: data.video_id,
        filename: "Demo_Video.mp4",
      }),
    getProgress: async (_videoId: string) =>
      delay({ status: "completed", progress_percent: 100, message: "Indexed (Demo Mode)" }),
    search: async (params?: { q?: string; video_id?: string; limit?: number }): Promise<SemanticSearchResponse> => {
      const q = (params?.q || "").trim().toLowerCase();
      let results = [...demoSemanticSegments];
      if (params?.video_id) {
        results = results.filter((s) => s.video_id === params.video_id);
      }
      if (q) {
        results = results.filter(
          (s) =>
            s.description.toLowerCase().includes(q) ||
            s.tags.some((t) => t.toLowerCase().includes(q)) ||
            s.video_title.toLowerCase().includes(q)
        );
      }
      return delay({
        query: params?.q || "",
        total_matches: results.length,
        results: results.slice(0, params?.limit || 10),
      });
    },
    getSegments: async (videoId: string) =>
      delay(demoSemanticSegments.filter((s) => s.video_id === videoId)),
    deleteIndex: async (_videoId: string) =>
      delay({ ok: true, message: "Demo Mode: Index reset simulated.", deleted_count: 0 }),
    getExportClipUrl: (videoId: string, _startSec: number, _duration: number = 15) => {
      const vid = demoSemanticVideos.find((v) => v.video_id === videoId);
      return vid?.video_url || "/videos/demo/incident_1.mp4";
    },
  },
};
