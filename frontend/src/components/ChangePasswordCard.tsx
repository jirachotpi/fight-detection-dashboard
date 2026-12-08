"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { localizeApiMessage } from "@/lib/i18nUtils";
import { useLanguage } from "@/components/LanguageProvider";
import { KeyRound, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

const inputClass =
  "w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-500/50";

export default function ChangePasswordCard() {
  const { language } = useLanguage();
  const th = language === "th";
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (next.length < 8) {
      setMessage({ ok: false, text: th ? "รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร" : "New password must be at least 8 characters." });
      return;
    }
    if (next !== confirm) {
      setMessage({ ok: false, text: th ? "รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน" : "The new passwords do not match." });
      return;
    }
    setSaving(true);
    try {
      const res = await api.auth.changePassword(current, next);
      setMessage({ ok: true, text: localizeApiMessage(res.message, language) });
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err: unknown) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : th ? "เปลี่ยนรหัสผ่านไม่สำเร็จ" : "Failed to change password." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white dark:bg-zinc-950 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-sm shadow-slate-200/50 dark:shadow-none">
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-zinc-800 pb-4">
        <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 flex items-center justify-center text-red-600 dark:text-red-400">
          <KeyRound className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            {th ? "เปลี่ยนรหัสผ่าน" : "Change Password"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {th ? "เปลี่ยนรหัสผ่านของบัญชีที่ใช้อยู่ตอนนี้" : "Change the password of the account you are signed in with."}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="password"
          autoComplete="current-password"
          placeholder={th ? "รหัสผ่านปัจจุบัน" : "Current password"}
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className={inputClass}
          required
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder={th ? "รหัสผ่านใหม่ (8 ตัวขึ้นไป)" : "New password (8+ characters)"}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={inputClass}
          required
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder={th ? "ยืนยันรหัสผ่านใหม่" : "Confirm new password"}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
          required
        />
        <div className="sm:col-span-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl px-4 py-2"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {th ? "บันทึกรหัสผ่านใหม่" : "Save new password"}
          </button>
          {message && (
            <span
              className={`text-xs flex items-center gap-1.5 ${
                message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
              }`}
            >
              {message.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {message.text}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
