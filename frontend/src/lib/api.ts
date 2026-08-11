// API client with JWT token management

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token: string) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearToken();
    // M-02 Fix: ตรวจสอบ typeof window ก่อนเข้าถึง เพื่อรองรับ SSR
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    // M-01 Fix: FastAPI 422 Validation Error มี detail เป็น Array of Objects
    const errorMessage = Array.isArray(err.detail)
      ? err.detail.map((e: any) => e.msg).join(", ")
      : err.detail || "Request failed";
    throw new Error(errorMessage);
  }

  if (res.status === 204) return null as T;
  return res.json();
}

// ─── Auth ──────────────────────────────────────────
export const api = {
  auth: {
    login: (username: string, password: string) => {
      // H-01 Fix: ส่งเป็น form-urlencoded ตามมาตรฐาน OAuth2PasswordBearer
      const formData = new URLSearchParams();
      formData.append("username", username);
      formData.append("password", password);
      return request<{ access_token: string; user: import("@/types").User }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData,
      });
    },
    me: () => request<import("@/types").User>("/api/auth/me"),
  },

  // ─── Cameras ──────────────────────────────────────
  cameras: {
    list: () => request<import("@/types").Camera[]>("/api/cameras"),
    get: (id: string) => request<import("@/types").Camera>(`/api/cameras/${id}`),
    create: (data: Partial<import("@/types").Camera>) =>
      request<import("@/types").Camera>("/api/cameras", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<import("@/types").Camera>) =>
      request<import("@/types").Camera>(`/api/cameras/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<null>(`/api/cameras/${id}`, { method: "DELETE" }),
  },

  // ─── Incidents ─────────────────────────────────────
  incidents: {
    list: (params?: {
      page?: number;
      limit?: number;
      camera_id?: string;
      start_date?: string;
      end_date?: string;
      reviewed?: boolean;
    }) => {
      const qs = new URLSearchParams();
      if (params?.page) qs.set("page", String(params.page));
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.camera_id) qs.set("camera_id", params.camera_id);
      if (params?.start_date) qs.set("start_date", params.start_date);
      if (params?.end_date) qs.set("end_date", params.end_date);
      if (params?.reviewed !== undefined) qs.set("reviewed", String(params.reviewed));
      return request<import("@/types").IncidentListResponse>(`/api/incidents?${qs}`);
    },
    get: (id: string) => request<import("@/types").Incident>(`/api/incidents/${id}`),
    stats: () => request<import("@/types").Stats>("/api/incidents/stats"),
    review: (id: string, reviewed: boolean, note?: string) =>
      request<import("@/types").Incident>(`/api/incidents/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ reviewed, review_note: note }),
      }),
    testVideo: (file: File, modelId?: string, threshold?: number) => {
      const form = new FormData();
      form.append("file", file);
      if (modelId) form.append("model_id", modelId);
      if (threshold) form.append("threshold", String(threshold));
      return request<{ total_fights: number; detections: unknown[]; duration_seconds: number }>(
        "/api/incidents/test",
        { method: "POST", body: form }
      );
    },
  },

  // ─── AI Models ────────────────────────────────────
  models: {
    list: () => request<import("@/types").AIModel[]>("/api/models"),
    active: () => request<import("@/types").AIModel>("/api/models/active"),
    activate: (id: string) =>
      request<import("@/types").AIModel>(`/api/models/${id}/activate`, { method: "POST" }),
    delete: (id: string) =>
      request<null>(`/api/models/${id}`, { method: "DELETE" }),
    // H-06 Fix: เพิ่มฟังก์ชัน upload เพื่อใช้ API client กลางแทน fetch ตรงๆ
    upload: (file: File, name: string, architecture: string) => {
      const form = new FormData();
      form.append("file", file);
      form.append("name", name);
      form.append("architecture", architecture);
      return request<import("@/types").AIModel>("/api/models/upload", {
        method: "POST",
        body: form,
      });
    },
  },
};
