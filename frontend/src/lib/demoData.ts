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
  username: "demo_admin",
  email: "portfolio-demo@fight-detection.ai",
  role: "admin",
  is_active: true,
  created_at: "2026-03-01T08:00:00Z",
};

export const DEMO_PUBLIC_STATS = {
  status: "online",
  total_incidents: 142,
  cameras_online: 4,
  cameras_total: 4,
  active_model: {
    display_name: "2-Layer BiGRU (BEST_NOW2 + Moving Avg W=7)",
    architecture: "BiGRU (2-Layer + 9 Physics Features)",
    metrics: {
      accuracy: 0.9735,
      auc_roc: 0.9805,
      recall_fight: 0.8777,
      f1_fight: 0.8914,
    },
    filename: "fight_detection_final_BiGRU.keras",
  },
};

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

let demoCameras: Camera[] = [
  {
    id: "cam-01",
    name: "CAM-01: Main Gate Entrance",
    source_type: "rtsp",
    source_url: "rtsp://192.168.1.101:554/live/stream1",
    location: "East Campus Security Checkpoint",
    status: "online",
    threshold: 0.5,
    is_active: true,
    last_seen: minsAgo(0),
    created_at: "2026-03-01T09:00:00Z",
  },
  {
    id: "cam-02",
    name: "CAM-02: South Courtyard",
    source_type: "rtsp",
    source_url: "rtsp://192.168.1.102:554/live/stream1",
    location: "South Pedestrian Plaza",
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
    location: "Building A — Ground Floor",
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
    location: "Level 2 Skywalk Connector",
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
    camera_id: "cam-01",
    camera_name: "CAM-01: Main Gate Entrance",
    location: "East Campus Security Checkpoint",
    confidence: 0.942,
    track_ids: [14, 19],
    thumbnail_path: "/images/demo/incident_1.jpg",
    clip_path: null,
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: true,
    reviewed: false,
    reviewed_by: null,
    review_note: null,
    timestamp: minsAgo(6),
    duration_seconds: 9.2,
    source_type: "camera",
  },
  {
    id: "inc-demo-002",
    camera_id: "cam-02",
    camera_name: "CAM-02: South Courtyard",
    location: "South Pedestrian Plaza",
    confidence: 0.887,
    track_ids: [52, 57],
    thumbnail_path: "/images/demo/incident_2.jpg",
    clip_path: null,
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: true,
    reviewed: true,
    reviewed_by: "demo_admin",
    review_note: "Security officer dispatched and resolved altercation.",
    timestamp: minsAgo(38),
    duration_seconds: 8.5,
    source_type: "camera",
  },
  {
    id: "inc-demo-003",
    camera_id: "cam-03",
    camera_name: "CAM-03: Building A Lobby",
    location: "Building A — Ground Floor",
    confidence: 0.824,
    track_ids: [103, 108],
    thumbnail_path: "/images/demo/incident_3.jpg",
    clip_path: null,
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: true,
    reviewed: false,
    reviewed_by: null,
    review_note: null,
    timestamp: minsAgo(95),
    duration_seconds: 10.0,
    source_type: "camera",
  },
  {
    id: "inc-demo-004",
    camera_id: "test-lab",
    camera_name: "Test Lab (RWF-2000 Sample)",
    location: "Interactive Video Test Lab",
    confidence: 0.961,
    track_ids: [7, 11],
    thumbnail_path: "/images/demo/incident_1.jpg",
    clip_path: null,
    model_used: "fight_detection_final_BiGRU.keras",
    alert_sent: false,
    reviewed: true,
    reviewed_by: "demo_admin",
    review_note: "Benchmark validation sample verified.",
    timestamp: minsAgo(180),
    duration_seconds: 8.0,
    source_type: "test",
  },
];

let demoModels: AIModel[] = [
  {
    id: "model-bigru-best",
    filename: "fight_detection_final_BiGRU.keras",
    display_name: "2-Layer BiGRU (BEST_NOW2 + Moving Avg W=7)",
    architecture: "BiGRU (2-Layer, 9 Physics Features)",
    metrics: {
      accuracy: 0.9735,
      f1_fight: 0.8914,
      auc_roc: 0.9805,
      recall_fight: 0.8777,
      precision_fight: 0.9055,
    },
    is_active: true,
    sequence_length: 64,
    num_features: 9,
    file_size_mb: 1.31,
    uploaded_at: "2026-03-12T02:29:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
  {
    id: "model-bilstm-baseline",
    filename: "fight_detection_final_BiLSTM_BEST_NOW2.keras",
    display_name: "2-Layer BiLSTM (Controlled Baseline)",
    architecture: "BiLSTM (2-Layer, 9 Physics Features)",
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
    uploaded_at: "2026-03-10T14:15:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
  {
    id: "model-bigru-raw",
    filename: "fight_detection_BiGRU_raw.keras",
    display_name: "2-Layer BiGRU (Raw Unsmoothed)",
    architecture: "BiGRU (2-Layer, No Smoothing)",
    metrics: {
      accuracy: 0.9588,
      f1_fight: 0.8337,
      auc_roc: 0.9805,
      recall_fight: 0.84,
      precision_fight: 0.83,
    },
    is_active: false,
    sequence_length: 64,
    num_features: 9,
    file_size_mb: 1.31,
    uploaded_at: "2026-03-08T20:31:00Z",
    uploaded_by: "Jirachot Pimpalia",
  },
];

let demoSettings: SystemSettings = {
  smtp_host: "smtp.gmail.com",
  smtp_port: 587,
  smtp_user: "alerts@fight-detection.demo",
  smtp_from: "Fight Detection SOC <alerts@fight-detection.demo>",
  alert_emails: ["security-ops@campus.edu", "admin@fight-detection.demo"],
  has_password: true,
  dashboard_url: "https://fight-detection-dashboard.vercel.app",
  is_enabled: true,
};

const demoSemanticVideos: SemanticVideo[] = [
  {
    video_id: "vid-cam01-demo",
    filename: "CAM01_MainGate_2026_Sample.mp4",
    video_path: "/demo/CAM01_MainGate_2026_Sample.mp4",
    video_url: "",
    file_size_mb: 18.4,
    is_indexed: true,
    total_segments: 3,
    duration_seconds: 120,
    indexed_at: minsAgo(45),
    status: "indexed",
  },
  {
    video_id: "vid-cam02-demo",
    filename: "CAM02_Courtyard_2026_Sample.mp4",
    video_path: "/demo/CAM02_Courtyard_2026_Sample.mp4",
    video_url: "",
    file_size_mb: 14.2,
    is_indexed: true,
    total_segments: 2,
    duration_seconds: 90,
    indexed_at: minsAgo(90),
    status: "indexed",
  },
];

const demoSemanticSegments: SemanticSegment[] = [
  {
    id: "seg-01",
    video_id: "vid-cam01-demo",
    video_path: "/demo/CAM01_MainGate_2026_Sample.mp4",
    video_title: "CAM01_MainGate_2026_Sample.mp4",
    segment_index: 1,
    start_sec: 14,
    end_sec: 29,
    timestamp_label: "00:14 - 00:29",
    thumbnail_url: "/images/demo/incident_1.jpg",
    thumbnail_path: "/images/demo/incident_1.jpg",
    description: "Two individuals rapidly approaching and engaging in a physical altercation near the main entrance gate.",
    tags: ["fighting", "punching", "entrance", "ทะเลาะวิวาท", "ต่อยกัน", "ประตูหน้า"],
    people_count: 2,
    match_score: 0.91,
    created_at: minsAgo(45),
  },
  {
    id: "seg-02",
    video_id: "vid-cam02-demo",
    video_path: "/demo/CAM02_Courtyard_2026_Sample.mp4",
    video_title: "CAM02_Courtyard_2026_Sample.mp4",
    segment_index: 2,
    start_sec: 42,
    end_sec: 57,
    timestamp_label: "00:42 - 00:57",
    thumbnail_url: "/images/demo/incident_2.jpg",
    thumbnail_path: "/images/demo/incident_2.jpg",
    description: "Close-contact shoving and fighting between two people in dark clothing in the south courtyard.",
    tags: ["fight", "shoving", "dark shirt", "courtyard", "ผลักกัน", "เสื้อสีเข้ม", "ลานกว้าง"],
    people_count: 3,
    match_score: 0.86,
    created_at: minsAgo(90),
  },
  {
    id: "seg-03",
    video_id: "vid-cam01-demo",
    video_path: "/demo/CAM01_MainGate_2026_Sample.mp4",
    video_title: "CAM01_MainGate_2026_Sample.mp4",
    segment_index: 3,
    start_sec: 76,
    end_sec: 91,
    timestamp_label: "01:16 - 01:31",
    thumbnail_url: "/images/demo/incident_3.jpg",
    thumbnail_path: "/images/demo/incident_3.jpg",
    description: "Aggressive confrontation inside lobby corridor with bystanders nearby.",
    tags: ["confrontation", "lobby", "corridor", "โถงทางเดิน", "ทะเลาะกัน"],
    people_count: 4,
    match_score: 0.79,
    created_at: minsAgo(45),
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
        name: data.name || "New Demo Camera",
        source_type: data.source_type || "rtsp",
        source_url: data.source_url || "rtsp://192.168.1.200:554/stream",
        location: data.location || "Demo Zone",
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
            { timestamp: 3.4, confidence: 0.91 },
            { timestamp: 6.8, confidence: 0.87 },
          ],
          duration_seconds: 10.0,
        },
        600
      ),
    getClipUrl: (_clipPath?: string | null, _download: boolean = false) => null,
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
        display_name: name || "Uploaded Demo Model",
        architecture: architecture || "BiGRU",
        metrics: { accuracy: accuracy ? parseFloat(accuracy) : 0.96 },
        is_active: false,
        sequence_length: 64,
        num_features: 9,
        file_size_mb: Number(((file.size || 1350000) / (1024 * 1024)).toFixed(2)),
        uploaded_at: new Date().toISOString(),
        uploaded_by: DEMO_USER.username,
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
          name: "NVIDIA GeForce RTX 5060 (Simulated Edge Telemetry)",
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
          thumbnails_count: 142,
        },
        ai_engine: {
          status: "ready",
          active_model_name: activeModel.display_name,
          active_model_arch: activeModel.architecture,
          active_model_filename: activeModel.filename,
          pose_model: "YOLO11n-Pose",
          tracker: "ByteTrack",
          device: "CUDA:0 (RTX 5060)",
          estimated_latency_ms: 1.5,
          cached_engines: 1,
        },
        streaming: {
          active_sessions: demoCameras.length,
          target_fps: 30,
          pipeline_fps: 62.4,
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
        message: "Demo Mode: Video already indexed with Multilingual CLIP embeddings.",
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
        const matched = results.filter(
          (s) =>
            s.description.toLowerCase().includes(q) ||
            s.tags.some((t) => t.toLowerCase().includes(q)) ||
            s.video_title.toLowerCase().includes(q)
        );
        // In demo mode, if query is unique, still return top semantic matches with adjusted scores
        results = matched.length > 0 ? matched : results;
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
    getExportClipUrl: (_videoId: string, _startSec: number, _duration: number = 15) => "#",
  },
};
