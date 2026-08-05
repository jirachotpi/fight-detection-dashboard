"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import {
  FlaskConical,
  UploadCloud,
  FileVideo,
  Play,
  CheckCircle2,
  AlertOctagon,
  Activity,
  Clock,
  Loader2,
  Sliders
} from "lucide-react";

interface Detection {
  frame: number;
  time_seconds: number;
  time_label: string;
  track_ids: number[];
  confidence: number;
  model_used: string;
}

interface TestResult {
  total_fights: number;
  detections: Detection[];
  duration_seconds: number;
  total_frames: number;
  error?: string;
}

export default function TestPage() {
  const [file, setFile] = useState<File | null>(null);
  const [threshold, setThreshold] = useState(0.5);
  const [result, setResult] = useState<TestResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await api.incidents.testVideo(file, undefined, threshold);
      setResult(res as TestResult);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการประมวลผล");
    } finally {
      setLoading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && dropped.type.startsWith("video/")) {
      setFile(dropped);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-red-500" />
          <span>ห้องทดสอบวิเคราะห์วิดีโอ (Video Test Laboratory)</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1 font-mono">OFFLINE MODEL INFERENCE & ANALYSIS</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Drop Zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => document.getElementById("video-upload")?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
            dragOver ? "border-red-500 bg-red-950/20 shadow-xl shadow-red-950/30" :
            file ? "border-emerald-500/60 bg-emerald-950/10" :
            "border-slate-800 hover:border-slate-700 bg-slate-900/40 hover:bg-slate-900/60"
          }`}
        >
          <input
            id="video-upload"
            type="file"
            accept="video/*"
            className="hidden"
            onChange={e => setFile(e.target.files?.[0] || null)}
          />

          <div className="w-14 h-14 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center mx-auto mb-3">
            {file ? (
              <FileVideo className="w-7 h-7 text-emerald-400" />
            ) : (
              <UploadCloud className="w-7 h-7 text-slate-500" />
            )}
          </div>

          {file ? (
            <div className="space-y-1">
              <p className="text-emerald-400 font-medium text-sm">{file.name}</p>
              <p className="text-slate-500 text-xs font-mono">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-slate-200 font-medium text-sm">ลากไฟล์วิดีโอมาวางที่นี่เพื่อเริ่มต้น</p>
              <p className="text-slate-500 text-xs">หรือคลิกเพื่อเลือกไฟล์วิดีโอจากเครื่อง</p>
              <p className="text-slate-600 text-[10px] font-mono pt-1">SUPPORTED FORMATS: .MP4, .AVI, .MOV, .MKV</p>
            </div>
          )}
        </div>

        {/* Options */}
        <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-slate-500" />
              <span>กำหนดเกณฑ์ตัดสิน (Confidence Threshold):</span>
            </label>
            <span className="font-mono text-red-400 font-bold text-sm">{(threshold * 100).toFixed(0)}%</span>
          </div>

          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.05}
            value={threshold}
            onChange={e => setThreshold(parseFloat(e.target.value))}
            className="w-full accent-red-500"
          />

          <div className="flex justify-between text-[10px] font-mono text-slate-500">
            <span>10% (ความไวสูง)</span>
            <span>95% (ความเข้มงวดสูง)</span>
          </div>
        </div>

        {error && (
          <div className="bg-red-950/40 border border-red-800/50 text-red-400 px-4 py-3 rounded-2xl text-xs">
            ⚠️ {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!file || loading}
          className="w-full py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-semibold text-xs rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-red-950/50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>กำลังประมวลผลวิดีโอ (อาจใช้เวลา 1-3 นาที)...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>เริ่มวิเคราะห์วิดีโอ</span>
            </>
          )}
        </button>
      </form>

      {/* Result Section */}
      {result && (
        <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
            <Activity className="w-4 h-4 text-red-500" />
            <span>รายงานผลการวิเคราะห์ (Inference Summary)</span>
          </h2>

          {result.error ? (
            <div className="text-red-400 text-xs">❌ {result.error}</div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <div className={`text-xl font-bold font-mono ${result.total_fights > 0 ? "text-red-400" : "text-emerald-400"}`}>
                    {result.total_fights}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-1">จำนวนการพบเหตุ</div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <div className="text-xl font-bold font-mono text-slate-200">
                    {result.duration_seconds?.toFixed(1)}s
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-1">ความยาววิดีโอ</div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <div className="text-xl font-bold font-mono text-slate-200">
                    {result.total_frames}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-1">จำนวนเฟรมทั้งหมด</div>
                </div>
              </div>

              {/* Status Box */}
              <div className={`rounded-xl p-4 text-center border ${
                result.total_fights > 0
                  ? "bg-red-950/30 border-red-500/40 text-red-300"
                  : "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
              }`}>
                <div className="flex items-center justify-center gap-2 font-bold text-sm">
                  {result.total_fights > 0 ? <AlertOctagon className="w-5 h-5 text-red-500" /> : <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                  <span>
                    {result.total_fights > 0
                      ? `ตรวจพบพฤติกรรมทะเลาะวิวาท ${result.total_fights} ครั้ง`
                      : "ไม่พบพฤติกรรมทะเลาะวิวาทในวิดีโอนี้"}
                  </span>
                </div>
              </div>

              {/* Timeline List */}
              {result.detections && result.detections.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-mono uppercase text-slate-400">ลำดับช่วงเวลาที่พบการทะเลาะ:</h3>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {result.detections.map((d, i) => (
                      <div key={i} className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-red-500" />
                          <span className="font-mono text-slate-200 font-bold">{d.time_label}</span>
                          <span className="text-slate-500 text-[11px] font-mono">(Frame {d.frame})</span>
                        </div>
                        <div className="font-mono font-bold text-red-400">
                          {(d.confidence * 100).toFixed(1)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
