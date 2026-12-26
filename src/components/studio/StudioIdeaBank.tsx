import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Copy,
  Edit2,
  ExternalLink,
  Lightbulb,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  IDEA_STATUS_ORDER,
  PLATFORM_FORMATS,
  PLATFORM_META,
  STUDIO_FUNNEL_META,
  STUDIO_FUNNEL_ORDER,
  type ContentPillar,
  type IdeaStatus,
  type PriorityLevel,
  type StudioFunnel,
  type StudioIdea,
  type StudioPlatform,
} from "@/types/studio";
import { sanitizeLinks } from "@/lib/studioService";
import { PlatformTag, PriorityTag, StudioPlatformIcon, ideaStatusColor } from "./StudioBadges";
import { LiquidHeartButton, SearchExpand } from "./StudioMotion";
import { triggerHaptic } from "@/lib/haptics";

interface StudioIdeaBankProps {
  ideas: StudioIdea[];
  pillars: ContentPillar[];
  currentUser: { uid: string; name: string };
  onCreateIdea: (data: Omit<StudioIdea, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  onUpdateIdea: (id: string, patch: Partial<StudioIdea>) => Promise<void>;
  onDeleteIdea: (idea: StudioIdea) => Promise<void>;
  onDuplicateIdea: (idea: StudioIdea) => Promise<void>;
  onConvertToContent: (idea: StudioIdea) => Promise<void>;
  onOpenAiIdea: () => void;
}

export const StudioIdeaBank = ({
  ideas,
  pillars,
  currentUser,
  onCreateIdea,
  onUpdateIdea,
  onDeleteIdea,
  onDuplicateIdea,
  onConvertToContent,
  onOpenAiIdea,
}: StudioIdeaBankProps) => {
  const activePillars = pillars.filter((p) => !p.archived);
  const [search, setSearch] = useState("");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterPlatform, setFilterPlatform] = useState<"all" | StudioPlatform>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | IdeaStatus>("all");
  const [sortBy, setSortBy] = useState<"newest" | "priority">("newest");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudioIdea | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<StudioIdea | null>(null);

  useEffect(() => {
    if (!modalOpen && !confirmDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmDelete) setConfirmDelete(null);
      else if (modalOpen) setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, confirmDelete]);

  const hasActiveFilter =
    Boolean(search.trim()) ||
    filterPillar !== "all" ||
    filterPlatform !== "all" ||
    filterStatus !== "all";

  const resetFilters = () => {
    setSearch("");
    setFilterPillar("all");
    setFilterPlatform("all");
    setFilterStatus("all");
  };

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mainIdea, setMainIdea] = useState("");
  const [pillarId, setPillarId] = useState(activePillars[0]?.id || "");
  const [funnel, setFunnel] = useState<StudioFunnel | "">("");
  const [priority, setPriority] = useState<PriorityLevel>("Sedang");
  const [status, setStatus] = useState<IdeaStatus>("Baru");
  const [platforms, setPlatforms] = useState<StudioPlatform[]>(["instagram"]);
  const [formatText, setFormatText] = useState("Reels");
  const [referenceLinksText, setReferenceLinksText] = useState("");

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setMainIdea("");
    setPillarId(activePillars[0]?.id || "");
    setFunnel("");
    setPriority("Sedang");
    setStatus("Baru");
    setPlatforms(["instagram"]);
    setFormatText("Reels");
    setReferenceLinksText("");
    setModalOpen(true);
  };

  const openEdit = (idea: StudioIdea) => {
    setEditing(idea);
    setTitle(idea.title);
    setDescription(idea.description);
    setMainIdea(idea.mainIdea);
    setPillarId(idea.pillarId || activePillars[0]?.id || "");
    setFunnel(idea.funnel || "");
    setPriority(idea.priority);
    setStatus(idea.status);
    setPlatforms(idea.platforms.length > 0 ? idea.platforms : ["instagram"]);
    setFormatText(idea.formats.join(", "));
    setReferenceLinksText(idea.referenceLinks.join("\n"));
    setModalOpen(true);
  };

  const togglePlatform = (pid: StudioPlatform) => {
    setPlatforms((prev) =>
      prev.includes(pid) ? (prev.length > 1 ? prev.filter((x) => x !== pid) : prev) : [...prev, pid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const selectedPillar = pillars.find((p) => p.id === pillarId);
      const payload = {
        title: title.trim(),
        description: description.trim(),
        mainIdea: mainIdea.trim(),
        pillarId: selectedPillar?.id || "",
        pillarName: selectedPillar?.name || "Umum",
        ...(funnel ? { funnel } : {}),
        priority,
        status,
        platforms,
        formats: sanitizeLinks(formatText),
        referenceLinks: sanitizeLinks(referenceLinksText),
        proposedByUid: editing?.proposedByUid || currentUser.uid,
        proposedByName: editing?.proposedByName || currentUser.name,
        createdBy: editing?.createdBy || currentUser.name,
        updatedBy: currentUser.name,
      };
      if (editing) {
        await onUpdateIdea(editing.id, payload);
      } else {
        await onCreateIdea(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filteredIdeas = useMemo(() => {
    const q = search.trim().toLowerCase();
    const prioWeight: Record<PriorityLevel, number> = { Tinggi: 3, Sedang: 2, Rendah: 1 };
    return ideas
      .filter((i) => {
        if (filterPillar !== "all" && i.pillarId !== filterPillar) return false;
        if (filterPlatform !== "all" && !i.platforms.includes(filterPlatform)) return false;
        if (filterStatus !== "all" && i.status !== filterStatus) return false;
        if (q && !`${i.title} ${i.description} ${i.mainIdea} ${i.pillarName}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "priority") return prioWeight[b.priority] - prioWeight[a.priority];
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
        return tb - ta;
      });
  }, [ideas, search, filterPillar, filterPlatform, filterStatus, sortBy]);

  return (
    <div className="space-y-5">
      {/* Action & Filter Bar */}
      <div className="ts-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SearchExpand
            value={search}
            onChange={setSearch}
            placeholder="Cari judul ide, pilar, atau catatan..."
            className="shrink-0"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenAiIdea}
              className="ts-btn min-h-[44px] px-3.5 bg-[#F6D658] text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lightbulb size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Bantu Ide AI</span>
            </button>
            <button
              type="button"
              onClick={openNew}
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>Tambah Ide</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <select
            aria-label="Filter pilar"
            className="ts-input"
            value={filterPillar}
            onChange={(e) => setFilterPillar(e.target.value)}
          >
            <option value="all">Semua Pilar</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter platform"
            className="ts-input"
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value as "all" | StudioPlatform)}
          >
            <option value="all">Semua Platform</option>
            {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => (
              <option key={pid} value={pid}>{PLATFORM_META[pid].label}</option>
            ))}
          </select>
          <select
            aria-label="Filter status ide"
            className="ts-input"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as "all" | IdeaStatus)}
          >
            <option value="all">Semua Status</option>
            {IDEA_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Urutkan ide"
            className="ts-input"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "newest" | "priority")}
          >
            <option value="newest">Terbaru</option>
            <option value="priority">Prioritas Tertinggi</option>
          </select>
        </div>
      </div>

      {/* Idea List */}
      {filteredIdeas.length === 0 ? (
        <div className="ts-card p-10 text-center space-y-3 bg-[#FBF9F4]">
          <p className="text-base font-black text-[#161614]">
            {ideas.length === 0 ? "Belum ada ide tersimpan" : "Tidak ada ide yang cocok dengan filter"}
          </p>
          <p className="text-xs font-medium text-[#52524C]">
            {ideas.length === 0
              ? "Catat konsep baru di sini sebelum dibawa ke Ruang Produksi."
              : "Ubah kata kunci pencarian atau hapus filter aktif untuk melihat semua ide."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hasActiveFilter && ideas.length > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="ts-btn min-h-[44px] px-4 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}
            <button
              type="button"
              onClick={openNew}
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{ideas.length === 0 ? "Tambah Ide Pertama" : "Tambah Ide Baru"}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredIdeas.map((idea) => (
            <article key={idea.id} className="ts-card flex flex-col justify-between bg-[#FFFFFF] overflow-hidden">
              <div className="p-4 space-y-2.5 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="ts-tag" style={{ backgroundColor: ideaStatusColor(idea.status) }}>
                    {idea.status}
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <PriorityTag priority={idea.priority} />
                    <LiquidHeartButton
                      active={idea.status === "Pilihan"}
                      onClick={() =>
                        void onUpdateIdea(idea.id, {
                          status: idea.status === "Pilihan" ? "Baru" : "Pilihan",
                        })
                      }
                      ariaLabel={idea.status === "Pilihan" ? "Hapus dari Pilihan" : "Tandai Ide Pilihan"}
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold text-[#0B4F19]">
                    {idea.pillarName || "Umum"}
                  </p>
                  <h3 className="text-base font-black text-[#161614] leading-snug mt-0.5">
                    {idea.title}
                  </h3>
                </div>

                {(idea.description || idea.mainIdea) && (
                  <p className="text-xs text-[#42423D] leading-relaxed line-clamp-3">
                    {idea.mainIdea || idea.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {idea.platforms.map((pid) => (
                    <PlatformTag key={pid} platform={pid} compact />
                  ))}
                  {idea.formats.map((f) => (
                    <span key={f} className="ts-tag bg-[#F6F3EB]">{f}</span>
                  ))}
                </div>

                {idea.referenceLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {idea.referenceLinks.slice(0, 2).map((link, idx) => (
                      <a
                        key={idx}
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-[#0B4F19] inline-flex items-center gap-1 hover:underline"
                      >
                        <ExternalLink size={11} aria-hidden="true" />
                        <span>Referensi {idx + 1}</span>
                      </a>
                    ))}
                  </div>
                )}

                <p className="text-[11px] font-semibold text-[#52524C]">
                  Pengusul: {idea.proposedByName}
                </p>
              </div>

              <div className="border-t-2 border-[#161614] bg-[#FBF9F4] p-2.5 flex flex-wrap items-center gap-1.5">
                {idea.convertedContentId ? (
                  <span className="ts-tag bg-[#C8E6C3] flex-1 justify-center py-2.5">
                    Sudah masuk produksi
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(12);
                      void onConvertToContent(idea);
                    }}
                    className="ts-btn ts-btn-primary flex-1 min-h-[40px] px-2.5 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>Jadikan Konten</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(idea)}
                  aria-label="Edit ide"
                  className="ts-btn h-10 w-10 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                >
                  <Edit2 size={15} strokeWidth={2.4} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDuplicateIdea(idea)}
                  aria-label="Duplikasi ide"
                  className="ts-btn h-10 w-10 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                >
                  <Copy size={15} strokeWidth={2.4} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(idea)}
                  aria-label="Hapus ide"
                  className="ts-btn h-10 w-10 bg-[#F3C1C1] inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={15} strokeWidth={2.4} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Tambah/Edit Ide */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] bg-[#161614]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setModalOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={editing ? "Edit Ide" : "Tambah Ide"}
          >
            <form
              onSubmit={handleSave}
              onClick={(e) => e.stopPropagation()}
              className="ts-card w-full sm:max-w-xl max-h-[90dvh] overflow-y-auto bg-[#F6F3EB] p-5 space-y-3.5 rounded-b-none sm:rounded-[4px]"
            >
              <div className="flex items-center justify-between border-b-2 border-[#161614] pb-3">
                <h2 className="text-lg font-black text-[#161614]">
                  {editing ? "Edit Ide" : "Tambah Ide Baru"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup dialog"
                  className="ts-btn h-11 w-11 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer"
                >
                  <X size={16} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </div>

              <label className="block space-y-1 text-xs font-black">
                <span>Judul Ide</span>
                <input
                  className="ts-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Di Balik Proses Roasting Gayo"
                  required
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1 text-xs font-black">
                  <span>Content Pillar</span>
                  <select className="ts-input" value={pillarId} onChange={(e) => setPillarId(e.target.value)}>
                    {activePillars.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-black">
                  <span>Prioritas</span>
                  <select className="ts-input" value={priority} onChange={(e) => setPriority(e.target.value as PriorityLevel)}>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Rendah">Rendah</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-black">
                  <span>Status Ide</span>
                  <select className="ts-input" value={status} onChange={(e) => setStatus(e.target.value as IdeaStatus)}>
                    {IDEA_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-black block">Tujuan Konten (Opsional)</span>
                <div className="grid grid-cols-3 gap-2">
                  {STUDIO_FUNNEL_ORDER.map((fKey) => {
                    const meta = STUDIO_FUNNEL_META[fKey];
                    const active = funnel === fKey;
                    return (
                      <button
                        key={fKey}
                        type="button"
                        onClick={() => setFunnel(active ? "" : fKey)}
                        style={{ backgroundColor: active ? meta.bg : "#FFFFFF" }}
                        className={`ts-btn min-h-[40px] px-2 text-xs font-bold cursor-pointer ${
                          active ? "ts-btn-active" : ""
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-black block">Platform Potensial</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => {
                    const selected = platforms.includes(pid);
                    return (
                      <button
                        key={pid}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => togglePlatform(pid)}
                        style={{ backgroundColor: selected ? PLATFORM_META[pid].bg : "#FFFFFF" }}
                        className={`ts-btn min-h-[44px] px-2 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          selected ? "ts-btn-active" : ""
                        }`}
                      >
                        <StudioPlatformIcon platform={pid} size={14} />
                        <span>{PLATFORM_META[pid].short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1 text-xs font-black">
                <span>Format Potensial (pisah koma)</span>
                <input
                  className="ts-input"
                  value={formatText}
                  onChange={(e) => setFormatText(e.target.value)}
                  placeholder={PLATFORM_FORMATS.instagram.join(", ")}
                />
              </label>

              <label className="block space-y-1 text-xs font-black">
                <span>Ide Utama</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={mainIdea}
                  onChange={(e) => setMainIdea(e.target.value)}
                  placeholder="Inti cerita atau sudut pandang yang ingin dibahas..."
                />
              </label>

              <label className="block space-y-1 text-xs font-black">
                <span>Deskripsi Tambahan</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <label className="block space-y-1 text-xs font-black">
                <span>Link Referensi Postingan (opsional, satu per baris)</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={referenceLinksText}
                  onChange={(e) => setReferenceLinksText(e.target.value)}
                  placeholder="https://instagram.com/reel/..."
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="ts-btn ts-btn-primary w-full min-h-[46px] text-xs cursor-pointer disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Ide"}
              </button>
            </form>
          </div>,
          document.body
        )}

      {/* Konfirmasi Hapus */}
      {confirmDelete &&
        createPortal(
          <div
            className="fixed inset-0 z-[160] bg-[#161614]/60 flex items-center justify-center p-4"
            onClick={() => setConfirmDelete(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus ide"
          >
            <div
              className="ts-card w-full max-w-sm bg-[#F6F3EB] p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-black text-[#161614]">Hapus ide ini?</h3>
              <p className="text-xs text-[#42423D]">
                Ide &quot;{confirmDelete.title}&quot; akan dihapus permanen dari Bank Ide.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="ts-btn min-h-[44px] bg-[#FFFFFF] text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const target = confirmDelete;
                    setConfirmDelete(null);
                    await onDeleteIdea(target);
                  }}
                  className="ts-btn min-h-[44px] bg-[#F3C1C1] text-xs cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
