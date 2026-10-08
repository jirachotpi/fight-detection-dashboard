"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import type { SemanticVideo, SemanticSegment, SemanticSearchResponse } from "@/types";
import { useLanguage } from "@/components/LanguageProvider";
import {
  Search,
  Sparkles,
  Play,
  Pause,
  Clock,
  Tag,
  Users,
  Video as VideoIcon,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  Database,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  FastForward,
  RotateCcw,
  Layers,
  Info,
  Download
} from "lucide-react";

export default function SemanticSearchPage() {
  const { language, t } = useLanguage();

  // Search state
  const [query, setQuery] = useState("");
  const [selectedVideoFilter, setSelectedVideoFilter] = useState<string>("");
  const [searchResults, setSearchResults] = useState<SemanticSegment[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Video library & indexing state
  const [videos, setVideos] = useState<SemanticVideo[]>([]);
  const [isLoadingVideos, setIsLoadingVideos] = useState(true);
  const [indexingVideoIds, setIndexingVideoIds] = useState<Record<string, number>>({}); // video_id -> percent
  const [showIndexManager, setShowIndexManager] = useState(false);

  // Player state
  const [activeVideo, setActiveVideo] = useState<SemanticVideo | null>(null);
  const [activeSegment, setActiveSegment] = useState<SemanticSegment | null>(null);
  const [videoSegments, setVideoSegments] = useState<SemanticSegment[]>([]);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [currentPlayTime, setCurrentPlayTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  // Quick suggestions
  const SUGGESTIONS = [
    { label: "ถอดเสื้อ", query: "ถอดเสื้อ" },
    { label: "เสื้อขาว", query: "เสื้อขาว" },
    { label: "เสื้อแดง", query: "เสื้อแดง" },
    { label: "เสื้อดำ", query: "เสื้อดำ" },
    { label: "กางเกงยีนส์", query: "กางเกงยีนส์" },
    { label: "2 คน", query: "2 คน" },
    { label: "คนล้ม / นอนลง", query: "ล้ม" },
    { label: "เดิน / ยืน", query: "ยืน" },
    { label: "ขยับตัวรวดเร็ว", query: "ขยับตัว" },
  ];

  const getMediaUrl = (url?: string | null) => {
    if (!url) return "";
    if (url.startsWith("http")) return url;
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  // Fetch available videos
  const fetchVideos = useCallback(async () => {
    try {
      setIsLoadingVideos(true);
      const data = await api.semantic.listVideos();
      setVideos(data);

      // Auto-select first indexed video if none selected
      if (!activeVideo && data.length > 0) {
        const firstIndexed = data.find((v) => v.is_indexed) || data[0];
        setActiveVideo(firstIndexed);
      }
    } catch (err) {
      console.error("Failed to fetch semantic videos:", err);
    } finally {
      setIsLoadingVideos(false);
    }
  }, [activeVideo]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  // Load segments for current active video to show on timeline
  useEffect(() => {
    if (!activeVideo) {
      setVideoSegments([]);
      return;
    }
    let isCancelled = false;
    api.semantic
      .getSegments(activeVideo.video_id)
      .then((segs) => {
        if (!isCancelled) setVideoSegments(segs);
      })
      .catch((err) => {
        console.error("Failed to load video segments:", err);
      });
    return () => {
      isCancelled = true;
    };
  }, [activeVideo]);

  // Handle Search
  const handleSearch = async (searchQuery?: string) => {
    const q = searchQuery !== undefined ? searchQuery : query;
    if (!q.trim()) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }
    setIsSearching(true);
    setHasSearched(true);
    try {
      const res: SemanticSearchResponse = await api.semantic.search({
        q: q.trim(),
        video_id: selectedVideoFilter || undefined,
        limit: 50,
      });
      setSearchResults(res.results || []);
      setTotalMatches(res.total_matches || 0);

      // If results found and video not set or doesn't match first result, select it
      if (res.results && res.results.length > 0) {
        const firstRes = res.results[0];
        const matchingVid = videos.find((v) => v.video_id === firstRes.video_id);
        if (matchingVid && (!activeVideo || activeVideo.video_id !== matchingVid.video_id)) {
          setActiveVideo(matchingVid);
        }
      }
    } catch (err) {
      console.error("Search error:", err);
      setSearchResults([]);
      setTotalMatches(0);
    } finally {
      setIsSearching(false);
    }
  };

  // Jump to segment in video player
  const handleJumpToSegment = (seg: SemanticSegment) => {
    // If different video, switch active video
    const targetVideo = videos.find((v) => v.video_id === seg.video_id);
    if (targetVideo && (!activeVideo || activeVideo.video_id !== targetVideo.video_id)) {
      setActiveVideo(targetVideo);
    }

    setActiveSegment(seg);

    // Give DOM a tick to update video src if changed
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = Math.max(0, seg.start_sec);
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
    }, 100);

    // Scroll player into view on small screens
    if (window.innerWidth < 1024 && playerContainerRef.current) {
      playerContainerRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Trigger Indexing
  const handleIndexVideo = async (videoId: string) => {
    try {
      setIndexingVideoIds((prev) => ({ ...prev, [videoId]: 5 }));
      await api.semantic.indexVideo({ video_id: videoId });

      // Poll progress
      const pollTimer = setInterval(async () => {
        try {
          const prog = await api.semantic.getProgress(videoId);
          setIndexingVideoIds((prev) => ({
            ...prev,
            [videoId]: prog.progress_percent,
          }));

          if (prog.status === "completed" || prog.status === "error") {
            clearInterval(pollTimer);
            setIndexingVideoIds((prev) => {
              const next = { ...prev };
              delete next[videoId];
              return next;
            });
            await fetchVideos();
            if (activeVideo?.video_id === videoId) {
              const segs = await api.semantic.getSegments(videoId);
              setVideoSegments(segs);
            }
          }
        } catch {
          clearInterval(pollTimer);
        }
      }, 1500);
    } catch (err) {
      console.error("Indexing failed:", err);
      setIndexingVideoIds((prev) => {
        const next = { ...prev };
        delete next[videoId];
        return next;
      });
    }
  };

  // Delete Index
  const handleDeleteIndex = async (videoId: string) => {
    if (!confirm("คุณต้องการล้างข้อมูล Index ของวิดีโอนี้ใช่หรือไม่?")) return;
    try {
      await api.semantic.deleteIndex(videoId);
      await fetchVideos();
      if (activeVideo?.video_id === videoId) {
        setVideoSegments([]);
      }
      if (hasSearched) {
        handleSearch();
      }
    } catch (err) {
      console.error("Delete index failed:", err);
    }
  };

  // Track video time updates to highlight active segment
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    setCurrentPlayTime(cur);

    // Find current active segment
    const currentSeg = videoSegments.find(
      (s) => cur >= s.start_sec && cur <= s.end_sec + 0.5
    );
    if (currentSeg) {
      setActiveSegment(currentSeg);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const indexedCount = videos.filter((v) => v.is_indexed).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* ─── Page Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 via-sky-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-400">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                {t.search_title}
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  VLM + Pose Engine
                </span>
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t.search_subtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Index Manager Trigger */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowIndexManager(!showIndexManager)}
            className={`flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border transition-all ${
              showIndexManager
                ? "bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/20"
                : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/50"
            }`}
          >
            <Database className="w-4 h-4 text-indigo-400" />
            <span>คลังวิดีโอ & Index ({indexedCount}/{videos.length})</span>
          </button>
        </div>
      </div>

      {/* ─── Collapsible Index Manager Drawer ─────────────────────── */}
      {showIndexManager && (
        <div className="p-5 rounded-2xl bg-zinc-50/80 dark:bg-zinc-900/60 border border-indigo-500/20 backdrop-blur-sm transition-all space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                จัดการดัชนีวิดีโอสำหรับค้นหา (Semantic Video Library)
              </h3>
            </div>
            <button
              onClick={fetchVideos}
              className="text-xs flex items-center gap-1 text-zinc-500 hover:text-indigo-400 transition"
            >
              <RefreshCw className="w-3 h-3" /> รีเฟรชรายการ
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {isLoadingVideos ? (
              <div className="col-span-full py-8 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                กำลังโหลดรายการวิดีโอ...
              </div>
            ) : videos.length === 0 ? (
              <div className="col-span-full py-8 text-center text-sm text-zinc-500">
                ไม่พบวิดีโอในระบบ (กรุณาอัปโหลดวิดีโอที่หน้าทดสอบก่อน)
              </div>
            ) : (
              videos.map((vid) => {
                const isIndexing = indexingVideoIds[vid.video_id] !== undefined;
                const progress = indexingVideoIds[vid.video_id] || 0;
                const isSelected = activeVideo?.video_id === vid.video_id;

                return (
                  <div
                    key={vid.video_id}
                    className={`p-3.5 rounded-xl border transition-all text-xs flex flex-col justify-between gap-3 ${
                      isSelected
                        ? "bg-indigo-500/5 border-indigo-500/40 shadow-sm"
                        : "bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate block max-w-[180px]" title={vid.filename}>
                          {vid.filename}
                        </span>
                        {vid.is_indexed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium text-[11px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                            <CheckCircle2 className="w-3 h-3" /> Indexed ({vid.total_segments})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium text-[11px] bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 shrink-0">
                            ยังไม่ได้ Index
                          </span>
                        )}
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400 mt-1 flex items-center gap-3">
                        <span>ความยาว: {formatSeconds(vid.duration_seconds || 0)}</span>
                        <span>ขนาด: {vid.file_size_mb} MB</span>
                      </div>
                    </div>

                    {/* Progress Bar when indexing */}
                    {isIndexing && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-indigo-400">
                          <span className="flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" /> กำลังประมวลผล VLM...
                          </span>
                          <span>{progress}%</span>
                        </div>
                        <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-indigo-500 h-full transition-all duration-300"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
                      <button
                        onClick={() => {
                          setActiveVideo(vid);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                          isSelected
                            ? "bg-indigo-500 text-white"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200"
                        }`}
                      >
                        {isSelected ? "กำลังดู" : "เลือกวิดีโอนี้"}
                      </button>

                      {!vid.is_indexed ? (
                        <button
                          disabled={isIndexing}
                          onClick={() => handleIndexVideo(vid.video_id)}
                          className="flex-1 py-1 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition disabled:opacity-50"
                        >
                          {isIndexing ? "กำลังวิเคราะห์..." : "เริ่ม Index"}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleDeleteIndex(vid.video_id)}
                          className="p-1 text-zinc-400 hover:text-red-400 transition"
                          title="ล้างข้อมูลดัชนี"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ─── Search Hero Card ─────────────────────────────────────── */}
      <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
        {/* Search Bar & Scope */}
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder={t.search_placeholder}
              className="w-full pl-11 pr-24 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery("");
                  setSearchResults([]);
                  setHasSearched(false);
                }}
                className="absolute right-24 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-600 px-1 py-1"
              >
                ล้าง
              </button>
            )}
            <button
              onClick={() => handleSearch()}
              disabled={isSearching}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition disabled:opacity-50 flex items-center gap-1.5"
            >
              {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{t.search_btn}</span>
            </button>
          </div>

          {/* Video Filter Select */}
          <div className="w-full md:w-64 shrink-0">
            <select
              value={selectedVideoFilter}
              onChange={(e) => setSelectedVideoFilter(e.target.value)}
              className="w-full py-3 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="">{t.search_all_videos}</option>
              {videos.map((v) => (
                <option key={v.video_id} value={v.video_id}>
                  {v.filename} {v.is_indexed ? `[${language === "th" ? "ประมวลผลแล้ว" : "Indexed"}]` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-zinc-400 font-medium flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> {t.search_quick_suggestions}
          </span>
          {SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setQuery(item.query);
                handleSearch(item.query);
              }}
              className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700/60 hover:bg-indigo-500/10 hover:border-indigo-500/40 hover:text-indigo-400 transition"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Interactive Player & Results Grid Workspace ────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ── Left Column: Synchronized Video Player (7 Cols) ────── */}
        <div ref={playerContainerRef} className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-black border border-zinc-800 overflow-hidden shadow-xl">
            {/* Player Container */}
            <div className="relative aspect-video bg-zinc-950 flex items-center justify-center">
              {activeVideo ? (
                <video
                  ref={videoRef}
                  src={getMediaUrl(activeVideo.video_url)}
                  className="w-full h-full object-contain"
                  controls
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                />
              ) : (
                <div className="text-center text-zinc-500 p-8 space-y-2">
                  <VideoIcon className="w-12 h-12 mx-auto stroke-1 text-zinc-600" />
                  <p className="text-sm">กรุณาเลือกวิดีโอเพื่อเปิดรับชม</p>
                </div>
              )}
            </div>

            {/* Video Controls / Status Bar */}
            {activeVideo && (
              <div className="p-4 bg-zinc-900 border-t border-zinc-800 text-xs flex flex-wrap items-center justify-between gap-3 text-zinc-300">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-medium text-zinc-100 truncate max-w-[240px]" title={activeVideo.filename}>
                    {activeVideo.filename}
                  </span>
                  <span className="text-zinc-500 font-mono">
                    [{formatSeconds(currentPlayTime)} / {formatSeconds(activeVideo.duration_seconds || 0)}]
                  </span>
                </div>

                {/* Playback speed selector */}
                <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-0.5 text-[11px]">
                  {[0.5, 1, 1.5, 2].map((spd) => (
                    <button
                      key={spd}
                      onClick={() => handleSpeedChange(spd)}
                      className={`px-2 py-0.5 rounded transition ${
                        playbackSpeed === spd
                          ? "bg-indigo-600 text-white font-semibold"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Segment Timeline Navigation ────────────────────── */}
          {activeVideo && videoSegments.length > 0 && (
            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" /> แถบช่วงเวลาวิดีโอ (Timeline Segments)
                </span>
                <span>{videoSegments.length} ช่วงเวลาที่ถูกวิเคราะห์</span>
              </div>

              {/* Timeline Chips Carousel */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 pt-1 scrollbar-thin">
                {videoSegments.map((seg) => {
                  const isCurrent =
                    currentPlayTime >= seg.start_sec &&
                    currentPlayTime <= seg.end_sec + 0.5;
                  const isMatch = searchResults.some((r) => r.id === seg.id);

                  return (
                    <button
                      key={seg.id}
                      onClick={() => handleJumpToSegment(seg)}
                      title={`${seg.timestamp_label}: ${seg.description}`}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono shrink-0 transition-all flex items-center gap-1 ${
                        isCurrent
                          ? "bg-indigo-600 text-white ring-2 ring-indigo-400 shadow-md"
                          : isMatch
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/20"
                          : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                      }`}
                    >
                      <span>{seg.timestamp_label.split(" ")[0]}</span>
                      {isMatch && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Active Segment Live Insight Card ───────────────── */}
          {activeSegment && (
            <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/40 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-indigo-500" /> ข้อมูลที่ตรวจพบในช่วงเวลานี้ ({activeSegment.timestamp_label})
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 font-medium">
                  {activeSegment.people_count} คนในเฟรม
                </span>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {activeSegment.description}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-100 dark:border-indigo-900/40">
                <div className="flex flex-wrap gap-1.5">
                  {activeSegment.tags?.map((tag, i) => (
                    <span
                      key={i}
                      onClick={() => {
                        setQuery(tag);
                        handleSearch(tag);
                      }}
                      className="cursor-pointer text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 hover:border-indigo-400 transition"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
                <a
                  href={api.semantic.getExportClipUrl(activeSegment.video_id, activeSegment.start_sec, 15)}
                  download={`clip_${activeSegment.video_id}_${Math.floor(activeSegment.start_sec)}s.mp4`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition shrink-0"
                  title="ตัดและดาวน์โหลดคลิป 15 วินาทีตรงจุดนี้ออกมาเป็นไฟล์ MP4"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ดาวน์โหลดคลิปช่วงนี้ (.mp4)</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* ── Right Column: Search Results Matches (5 Cols) ─────── */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-indigo-400" />
              <span>ผลการสืบค้นเชิงความหมาย</span>
            </h2>
            {hasSearched && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 font-medium border border-indigo-500/20">
                พบ {totalMatches} รายการ
              </span>
            )}
          </div>

          {/* Results List */}
          {isSearching ? (
            <div className="p-12 text-center text-sm text-zinc-500 flex flex-col items-center justify-center gap-3 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              <span>กำลังค้นหาข้อมูลในตารางคำบรรยายเชิงความหมาย...</span>
            </div>
          ) : searchResults.length > 0 ? (
            <div className="space-y-3 max-h-[720px] overflow-y-auto pr-1">
              {searchResults.map((seg) => {
                const isActive = activeSegment?.id === seg.id;

                return (
                  <div
                    key={seg.id}
                    className={`group p-3.5 rounded-2xl border transition-all text-xs space-y-3 cursor-pointer ${
                      isActive
                        ? "bg-indigo-500/10 border-indigo-500/50 shadow-md ring-1 ring-indigo-500/30"
                        : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/30 hover:shadow-sm"
                    }`}
                    onClick={() => handleJumpToSegment(seg)}
                  >
                    {/* Top Row: Thumbnail + Details */}
                    <div className="flex gap-3">
                      {/* Snapshot Thumbnail */}
                      <div className="relative w-28 h-20 bg-zinc-950 rounded-xl overflow-hidden shrink-0 border border-zinc-200 dark:border-zinc-800">
                        {seg.thumbnail_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={getMediaUrl(seg.thumbnail_url)}
                            alt="Keyframe snapshot"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-600">
                            <VideoIcon className="w-6 h-6" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors flex items-center justify-center">
                          <div className="p-1 rounded-full bg-indigo-600/90 text-white opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </div>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-semibold text-indigo-500 dark:text-indigo-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {seg.timestamp_label}
                            </span>
                            {seg.match_score !== undefined && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                {Math.round(seg.match_score)}% Match
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5 font-medium">
                            {seg.video_title}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-zinc-500 flex items-center gap-1">
                            <Users className="w-3 h-3 text-zinc-400" /> {seg.people_count} คน
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleJumpToSegment(seg);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-300"
                            >
                              <Play className="w-3 h-3 fill-current" /> ดูช่วงนี้
                            </button>
                            <a
                              href={api.semantic.getExportClipUrl(seg.video_id, seg.start_sec, 15)}
                              download={`clip_${seg.video_id}_${Math.floor(seg.start_sec)}s.mp4`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 hover:text-indigo-500 text-[10.5px] font-medium border border-zinc-200 dark:border-zinc-750 transition"
                              title="ตัดและดาวน์โหลดคลิป 15 วินาทีช่วงนี้เป็นไฟล์ MP4"
                            >
                              <Download className="w-3 h-3 text-indigo-500" />
                              <span>โหลดคลิป</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* VLM Text Description */}
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-100 dark:border-zinc-800/60 text-zinc-700 dark:text-zinc-300 leading-relaxed text-[11.5px]">
                      {seg.description}
                    </div>

                    {/* Interactive Tags */}
                    <div className="flex flex-wrap gap-1">
                      {seg.tags?.map((tag, idx) => (
                        <span
                          key={idx}
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuery(tag);
                            handleSearch(tag);
                          }}
                          className="px-2 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-indigo-400 hover:bg-indigo-500/10 transition cursor-pointer"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : hasSearched ? (
            <div className="p-12 text-center text-zinc-500 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
              <AlertCircle className="w-10 h-10 mx-auto text-zinc-400" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {t.search_no_results}
              </p>
              <p className="text-xs text-zinc-400">
                ลองปรับเปลี่ยนคำค้นหา เช่น ระบุสีเสื้อผ้า (&quot;เสื้อแดง&quot;, &quot;เสื้อดำ&quot;), กางเกง (&quot;กางเกงยีนส์&quot;) หรือจำนวนคน (&quot;2 คน&quot;)
              </p>
            </div>
          ) : (
            <div className="p-8 text-center text-zinc-500 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
              <div className="p-4 rounded-full bg-indigo-500/10 text-indigo-400 w-14 h-14 mx-auto flex items-center justify-center">
                <Search className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  ค้นหาวิดีโอด้วยภาษาธรรมชาติ (Semantic Search)
                </p>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
                  พิมพ์คำอธิบายลักษณะบุคคล พฤติกรรม หรือสีเสื้อผ้า เพื่อค้นหาช่วงเวลาที่เกิดเหตุการณ์ในวิดีโอได้อย่างแม่นยำ
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
