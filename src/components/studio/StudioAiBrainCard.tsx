import { useEffect, useState } from "react";
import { Brain, Check, Plus, ShieldCheck, X } from "lucide-react";
import {
  STUDIO_FUNNEL_META,
  STUDIO_FUNNEL_ORDER,
  type StudioAiBrainConfig,
} from "@/types/studio";
import { triggerHaptic } from "@/lib/haptics";

interface StudioAiBrainCardProps {
  aiBrain: StudioAiBrainConfig;
  canManageAiBrain: boolean;
  onSaveAiBrain: (config: Omit<StudioAiBrainConfig, "updatedAt" | "updatedBy">) => Promise<void>;
}

export const StudioAiBrainCard = ({
  aiBrain,
  canManageAiBrain,
  onSaveAiBrain,
}: StudioAiBrainCardProps) => {
  const [brandIdentity, setBrandIdentity] = useState(aiBrain.brandIdentity);
  const [targetAudience, setTargetAudience] = useState(aiBrain.targetAudience);
  const [forbiddenPhrases, setForbiddenPhrases] = useState<string[]>(aiBrain.forbiddenPhrases || []);
  const [newPhrase, setNewPhrase] = useState("");
  const [styleExamples, setStyleExamples] = useState(aiBrain.styleExamples);
  const [weeklyTarget, setWeeklyTarget] = useState(aiBrain.weeklyTarget);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBrandIdentity(aiBrain.brandIdentity);
    setTargetAudience(aiBrain.targetAudience);
    setForbiddenPhrases(aiBrain.forbiddenPhrases || []);
    setStyleExamples(aiBrain.styleExamples);
    setWeeklyTarget(aiBrain.weeklyTarget);
  }, [aiBrain]);

  const handleAddPhrase = () => {
    if (!canManageAiBrain) return;
    const clean = newPhrase.trim().slice(0, 80);
    if (!clean) return;
    if (!forbiddenPhrases.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setForbiddenPhrases((prev) => [...prev, clean].slice(0, 40));
      triggerHaptic(10);
    }
    setNewPhrase("");
  };

  const handleRemovePhrase = (idx: number) => {
    if (!canManageAiBrain) return;
    setForbiddenPhrases((prev) => prev.filter((_, i) => i !== idx));
    triggerHaptic(8);
  };

  const handleSave = async () => {
    if (!canManageAiBrain || saving) return;
    setSaving(true);
    try {
      await onSaveAiBrain({
        brandIdentity: brandIdentity.trim(),
        targetAudience: targetAudience.trim(),
        forbiddenPhrases,
        styleExamples: styleExamples.trim(),
        weeklyTarget,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ts-card p-4 sm:p-5 space-y-4 bg-[#FFFFFF]">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[#161614] pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border-2 border-[#161614] bg-[#C8E6C3] text-[#161614] shrink-0">
              <Brain size={16} strokeWidth={2.4} aria-hidden="true" />
            </span>
            <h2 className="text-base font-black text-[#161614]">Otak Brand &amp; AI Tanabrew</h2>
            <span
              className={`ts-tag text-[10.5px] ${
                canManageAiBrain ? "bg-[#C8E6C3]" : "bg-[#E6E3DC]"
              }`}
            >
              {canManageAiBrain ? "Edit: Khusus Developer" : "Mode Baca (Panduan Tim)"}
            </span>
          </div>
          <p className="text-xs text-[#52524C] mt-1.5 leading-relaxed">
            Otomatis dibaca Gemini AI setiap kali tim membuat Ide, Brief, Caption, dan Audit Performa.
            Semua tim Studio dapat membaca panduan ini.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-black text-[#161614]" htmlFor="studio-brain-identity">
              1. Karakter &amp; Nilai Brand
            </label>
            <span className="text-[11px] font-semibold text-[#52524C] tabular-nums">
              {brandIdentity.length}/500
            </span>
          </div>
          <textarea
            id="studio-brain-identity"
            rows={3}
            maxLength={500}
            disabled={!canManageAiBrain}
            value={brandIdentity}
            onChange={(e) => setBrandIdentity(e.target.value)}
            className="ts-input w-full p-2.5 text-xs leading-relaxed disabled:opacity-80"
            placeholder="Jelaskan ciri khas roastery, gaya bahasa, dan nilai utama Tanabrew..."
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-black text-[#161614]" htmlFor="studio-brain-audience">
              2. Target Pembeli (Kafe B2B &amp; Rumahan B2C)
            </label>
            <span className="text-[11px] font-semibold text-[#52524C] tabular-nums">
              {targetAudience.length}/500
            </span>
          </div>
          <textarea
            id="studio-brain-audience"
            rows={3}
            maxLength={500}
            disabled={!canManageAiBrain}
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            className="ts-input w-full p-2.5 text-xs leading-relaxed disabled:opacity-80"
            placeholder="Siapa target pembeli utama, apa masalah mereka, dan apa yang mereka cari..."
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-black text-[#161614] block">
          3. Daftar Kata / Gaya Terlarang AI ({forbiddenPhrases.length}/40)
        </label>
        <div className="flex flex-wrap gap-1.5">
          {forbiddenPhrases.map((phrase, idx) => (
            <span
              key={`${phrase}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#161614] bg-[#FCE8EC] px-2.5 py-1 text-xs font-bold text-[#161614]"
            >
              <span>{phrase}</span>
              {canManageAiBrain && (
                <button
                  type="button"
                  onClick={() => handleRemovePhrase(idx)}
                  aria-label={`Hapus kata terlarang ${phrase}`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-[#161614]/15 cursor-pointer"
                >
                  <X size={11} strokeWidth={2.8} aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>

        {canManageAiBrain && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddPhrase();
                }
              }}
              maxLength={80}
              placeholder="Tambah kata kaku baru, misal: Sensasi tak terlupakan"
              className="ts-input flex-1 px-3 py-2 text-xs min-w-0"
            />
            <button
              type="button"
              onClick={handleAddPhrase}
              className="ts-btn px-3 py-2 text-xs font-bold bg-[#F6D658] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.6} aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label className="font-black text-[#161614]" htmlFor="studio-brain-examples">
            4. Contoh Gaya Kalimat Favorit (Patokan AI)
          </label>
          <span className="text-[11px] font-semibold text-[#52524C] tabular-nums">
            {styleExamples.length}/500
          </span>
        </div>
        <textarea
          id="studio-brain-examples"
          rows={2}
          maxLength={500}
          disabled={!canManageAiBrain}
          value={styleExamples}
          onChange={(e) => setStyleExamples(e.target.value)}
          className="ts-input w-full p-2.5 text-xs leading-relaxed disabled:opacity-80"
          placeholder="Tempel 2-3 contoh caption atau utas asli Tanabrew yang paling pas gayanya..."
        />
      </div>

      {/* Target Komposisi Mingguan */}
      <div className="border-t-2 border-dashed border-[#161614]/25 pt-3.5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-2 flex-1">
          <p className="text-xs font-black text-[#161614]">
            Target Komposisi Konten per Minggu (Kalender + Live Spontan)
          </p>
          <div className="grid grid-cols-3 gap-2 max-w-md">
            {STUDIO_FUNNEL_ORDER.map((fKey) => {
              const meta = STUDIO_FUNNEL_META[fKey];
              return (
                <label
                  key={fKey}
                  className="rounded-[4px] border-2 border-[#161614] p-2 space-y-1 block"
                  style={{ backgroundColor: meta.soft }}
                >
                  <span className="text-[11px] font-black text-[#161614] block truncate">
                    {meta.label}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    disabled={!canManageAiBrain}
                    value={weeklyTarget[fKey]}
                    onChange={(e) =>
                      setWeeklyTarget((prev) => ({
                        ...prev,
                        [fKey]: Math.max(0, Math.min(20, Number(e.target.value) || 0)),
                      }))
                    }
                    className="ts-input w-full px-2 py-1 text-xs font-black tabular-nums bg-[#FFFFFF] disabled:opacity-80"
                  />
                </label>
              );
            })}
          </div>
        </div>

        {canManageAiBrain ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="ts-btn min-h-[44px] px-4 py-2 text-xs font-black bg-[#0B4F19] text-[#F6F3EB] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 w-full sm:w-auto shrink-0"
          >
            <Check size={14} strokeWidth={2.8} aria-hidden="true" />
            <span>{saving ? "Menyimpan..." : "Simpan Otak Brand & AI"}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52524C]">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>Hanya Developer yang dapat mengubah pengaturan ini.</span>
          </div>
        )}
      </div>
    </section>
  );
};
