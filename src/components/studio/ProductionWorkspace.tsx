import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  PenLine,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  CONTENT_STATUS_ORDER,
  PLATFORM_FORMATS,
  PLATFORM_META,
  STUDIO_FUNNEL_META,
  STUDIO_FUNNEL_ORDER,
  type ContentAssetLink,
  type ContentComment,
  type ContentPillar,
  type ContentStatus,
  type ContentVariant,
  type PriorityLevel,
  type StudioCampaign,
  type StudioChecklistItem,
  type StudioContent,
  type StudioFunnel,
  type StudioMember,
  type StudioPlatform,
} from "@/types/studio";
import {
  checklistCompletionPercent,
  copyStudioText,
  createContentAssetLink,
  createContentComment,
  deleteContentAssetLink,
  formatReadyToPostText,
  formatStudioBriefText,
  formatStudioDate,
  formatTimestampLabel,
  getNextWorkflowStep,
  loadContentAssets,
  loadContentComments,
  sanitizeLinks,
} from "@/lib/studioService";
import type { ContentActivityLog } from "@/types/studio";
import { findMatchingLivePosts } from "@/lib/studioStrategy";
import type { MetaLivePost } from "./StudioMetaLiveCard";
import { PlatformTag, PriorityTag, StatusTag, StudioPlatformIcon, contentStatusColor } from "./StudioBadges";
import { StudioPostPreview } from "./StudioPostPreview";
import { HoldToConfirmButton, SearchExpand, TabPillGlide } from "./StudioMotion";
import { triggerHaptic } from "@/lib/haptics";

interface ProductionWorkspaceProps {
  contents: StudioContent[];
  variants: ContentVariant[];
  livePosts?: MetaLivePost[];
  logs: ContentActivityLog[];
  pillars: ContentPillar[];
  campaigns: StudioCampaign[];
  members: StudioMember[];
  currentUser: { uid: string; name: string };
  selectedContentId: string | null;
  initialStatusFilter?: "all" | ContentStatus;
  quickFilter?: "all" | "overdue" | "unassigned";
  onClearQuickFilter?: () => void;
  onSelectContent: (id: string | null) => void;
  onCreateContent: (title: string) => Promise<void>;
  onUpdateContent: (
    id: string,
    title: string,
    patch: Partial<StudioContent>,
    logAction?: string,
    logDetail?: string
  ) => Promise<void>;
  onDeleteContent: (content: StudioContent) => Promise<void>;
  onAddVariant: (data: Omit<ContentVariant, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  onUpdateVariant: (
    id: string,
    patch: Partial<ContentVariant>,
    logAction?: string,
    logDetail?: string
  ) => Promise<void>;
  onDeleteVariant: (variant: ContentVariant) => Promise<void>;
  onOpenAiBrief: (content: StudioContent) => void;
  onOpenAiCaption: (variant: ContentVariant) => void;
  onCommentAdded?: (content: StudioContent) => void;
  onNotify: (title: string, description?: string) => void;
}

export const ProductionWorkspace = ({
  contents,
  variants,
  livePosts = [],
  logs,
  pillars,
  campaigns,
  members,
  currentUser,
  selectedContentId,
  initialStatusFilter,
  quickFilter = "all",
  onClearQuickFilter,
  onSelectContent,
  onCreateContent,
  onUpdateContent,
  onDeleteContent,
  onAddVariant,
  onUpdateVariant,
  onDeleteVariant,
  onOpenAiBrief,
  onOpenAiCaption,
  onCommentAdded,
  onNotify,
}: ProductionWorkspaceProps) => {
  const [newTitle, setNewTitle] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"active" | "all" | ContentStatus>(
    initialStatusFilter ?? "all"
  );
  const [syncingLiveMatch, setSyncingLiveMatch] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [activeTab, setActiveTab] = useState<"brief" | "platform" | "checklist" | null>("brief");
  const [showOptionalBrief, setShowOptionalBrief] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleQuickCopy = async (key: string, text: string, label: string) => {
    const ok = await copyStudioText(text);
    if (!ok) {
      onNotify("Gagal menyalin ke clipboard");
      return;
    }
    triggerHaptic(10);
    setCopiedId(key);
    onNotify(label);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  useEffect(() => {
    if (initialStatusFilter !== undefined) {
      setFilterStatus(initialStatusFilter);
    }
  }, [initialStatusFilter]);

  const [assets, setAssets] = useState<ContentAssetLink[]>([]);
  const [assetError, setAssetError] = useState("");
  const [comments, setComments] = useState<ContentComment[]>([]);
  const [commentError, setCommentError] = useState("");
  const [showAllComments, setShowAllComments] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [newChecklistLabel, setNewChecklistLabel] = useState("");

  // Asset link form
  const [assetLabel, setAssetLabel] = useState("");
  const [assetUrl, setAssetUrl] = useState("");
  const [assetType, setAssetType] = useState<ContentAssetLink["assetType"]>("Video");
  const [assetStage, setAssetStage] = useState<ContentAssetLink["stage"]>("Draft");
  const [assetNote, setAssetNote] = useState("");

  // New variant form
  const [varPlatform, setVarPlatform] = useState<StudioPlatform>("instagram");
  const [varFormat, setVarFormat] = useState(PLATFORM_FORMATS.instagram[0]);

  const selected = contents.find((c) => c.id === selectedContentId) || null;
  const contentVariants = selected ? variants.filter((v) => v.contentId === selected.id) : [];
  const contentLogs = selected ? logs.filter((l) => l.contentId === selected.id) : [];

  // Draft brief state agar nyaman diketik tanpa spam write Firestore
  const [draftTitle, setDraftTitle] = useState("");
  const [draftFunnel, setDraftFunnel] = useState<StudioFunnel | "">("");
  const [draftObjective, setDraftObjective] = useState("");
  const [draftAudience, setDraftAudience] = useState("");
  const [draftDeadline, setDraftDeadline] = useState("");
  const [draftPillarId, setDraftPillarId] = useState("");
  const [draftCampaignId, setDraftCampaignId] = useState("");
  const [draftPriority, setDraftPriority] = useState<PriorityLevel>("Sedang");
  const [draftBrief, setDraftBrief] = useState({
    mainIdea: "",
    keyMessage: "",
    targetDuration: "",
    hook: "",
    tension: "",
    payoff: "",
    storyline: "",
    visualDirection: "",
    callToAction: "",
    referenceLinksText: "",
    notes: "",
  });

  useEffect(() => {
    if (!selected) return;
    setDraftTitle(selected.title);
    setDraftFunnel(selected.funnel || "");
    setDraftObjective(selected.objective || "");
    setDraftAudience(selected.targetAudience || "");
    setDraftDeadline(selected.productionDeadline || "");
    setDraftPillarId(selected.pillarId || "");
    setDraftCampaignId(selected.campaignId || "");
    setDraftPriority(selected.priority || "Sedang");
    setDraftBrief({
      mainIdea: selected.brief.mainIdea || "",
      keyMessage: selected.brief.keyMessage || "",
      targetDuration: selected.brief.targetDuration || "",
      hook: selected.brief.hook || "",
      tension: selected.brief.tension || "",
      payoff: selected.brief.payoff || "",
      storyline: selected.brief.storyline || "",
      visualDirection: selected.brief.visualDirection || "",
      callToAction: selected.brief.callToAction || "",
      referenceLinksText: (selected.brief.referenceLinks || []).join("\n"),
      notes: selected.brief.notes || "",
    });
  }, [selected]);

  const isBriefDirty = useMemo(() => {
    if (!selected) return false;
    return (
      draftTitle !== selected.title ||
      draftFunnel !== (selected.funnel || "") ||
      draftDeadline !== (selected.productionDeadline || "") ||
      draftPillarId !== (selected.pillarId || "") ||
      draftCampaignId !== (selected.campaignId || "") ||
      draftPriority !== (selected.priority || "Sedang") ||
      draftObjective !== (selected.objective || "") ||
      draftAudience !== (selected.targetAudience || "") ||
      draftBrief.targetDuration !== (selected.brief.targetDuration || "") ||
      draftBrief.hook !== (selected.brief.hook || "") ||
      draftBrief.tension !== (selected.brief.tension || "") ||
      draftBrief.payoff !== (selected.brief.payoff || "") ||
      draftBrief.callToAction !== (selected.brief.callToAction || "") ||
      draftBrief.mainIdea !== (selected.brief.mainIdea || "") ||
      draftBrief.keyMessage !== (selected.brief.keyMessage || "") ||
      draftBrief.storyline !== (selected.brief.storyline || "") ||
      draftBrief.visualDirection !== (selected.brief.visualDirection || "") ||
      draftBrief.referenceLinksText !== (selected.brief.referenceLinks || []).join("\n") ||
      draftBrief.notes !== (selected.brief.notes || "")
    );
  }, [
    selected,
    draftTitle,
    draftFunnel,
    draftDeadline,
    draftPillarId,
    draftCampaignId,
    draftPriority,
    draftObjective,
    draftAudience,
    draftBrief,
  ]);

  useEffect(() => {
    if (!selected) {
      setAssets([]);
      setComments([]);
      setAssetError("");
      setCommentError("");
      return;
    }
    setAssetError("");
    setCommentError("");
    setShowAllComments(false);
    setShowAllLogs(false);
    // Konten yang sudah Tayang/Batal dibuka dalam mode ringkas (tab Brief/Platform/Checklist terlipat sampai diklik)
    setActiveTab(selected.status === "Tayang" || selected.status === "Batal" ? null : "brief");
    void loadContentAssets(selected.id)
      .then(setAssets)
      .catch(() => {
        setAssets([]);
        setAssetError("Gagal memuat daftar link aset.");
      });
    void loadContentComments(selected.id)
      .then(setComments)
      .catch(() => {
        setComments([]);
        setCommentError("Gagal memuat komentar tim.");
      });
  }, [selected?.id]);

  useEffect(() => {
    setVarFormat(PLATFORM_FORMATS[varPlatform][0]);
  }, [varPlatform]);

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreateContent(newTitle.trim());
    setNewTitle("");
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  const filteredContents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contents.filter((c) => {
      if (filterStatus === "active") {
        if (c.status === "Tayang" || c.status === "Batal") return false;
      } else if (filterStatus !== "all" && c.status !== filterStatus) {
        return false;
      }
      if (quickFilter === "overdue") {
        if (
          !c.productionDeadline ||
          c.productionDeadline >= todayIso ||
          c.status === "Tayang" ||
          c.status === "Batal"
        ) {
          return false;
        }
      } else if (quickFilter === "unassigned") {
        const a = c.assignment;
        if (
          c.status === "Tayang" ||
          c.status === "Batal" ||
          a.plannerUid ||
          a.creatorUid ||
          a.editorUid ||
          a.publisherUid
        ) {
          return false;
        }
      }
      if (q && !`${c.title} ${c.pillarName} ${c.campaignName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [contents, searchQuery, filterStatus, quickFilter, todayIso]);

  const matchedLiveSuggestions = useMemo(() => {
    if (!selected) return [];
    const candidates = findMatchingLivePosts(selected.title, livePosts);
    return candidates.filter((post) => {
      const plat = post.platform || "instagram";
      const existing = contentVariants.find((v) => v.platform === plat);
      if (!existing) return true;
      return existing.status !== "Tayang" && !existing.publishedUrl?.trim();
    });
  }, [selected, livePosts, contentVariants]);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) || filterStatus !== "all" || quickFilter !== "all";

  const resetAllFilters = () => {
    setSearchQuery("");
    setFilterStatus("all");
    onClearQuickFilter?.();
  };

  const renderPlatformStatusBadge = (v: ContentVariant) => {
    const isPosted = v.status === "Tayang" || Boolean(v.publishedUrl?.trim());
    return (
      <span
        key={v.id}
        className="ts-tag text-[10px] py-0.5 px-1.5 inline-flex items-center gap-1"
        style={{
          backgroundColor: isPosted ? "#C8E6C3" : "#FEF8DC",
          color: "#161614",
        }}
        title={isPosted ? `${PLATFORM_META[v.platform].label}: Sudah Tayang` : `${PLATFORM_META[v.platform].label}: Belum Tayang`}
      >
        <StudioPlatformIcon platform={v.platform} size={10} />
        <span>
          {PLATFORM_META[v.platform].short} {isPosted ? "✓" : "· Belum"}
        </span>
      </span>
    );
  };

  // === LIST VIEW (saat belum pilih konten) ===
  if (!selected) {
    return (
      <div className="space-y-5">
        <form onSubmit={handleQuickCreate} className="ts-card p-4 flex flex-col sm:flex-row gap-2">
          <input
            aria-label="Judul konten baru"
            className="ts-input flex-1"
            placeholder="Judul konten baru untuk langsung diproduksi..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <button
            type="submit"
            className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>Buat Konten</span>
          </button>
        </form>

        {contents.length > 0 && (
          <div className="ts-card p-3 flex flex-wrap items-center gap-2">
            <SearchExpand
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Cari judul konten, pilar, atau kampanye..."
              className="shrink-0"
            />
            <select
              aria-label="Filter status produksi"
              className="ts-input sm:w-52"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as "active" | "all" | ContentStatus)}
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif (Belum Tayang)</option>
              {CONTENT_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <TabPillGlide
              size="sm"
              ariaLabel="Mode tampilan produksi"
              value={viewMode}
              onChange={(next) => setViewMode(next)}
              options={[
                { id: "cards" as const, label: "Kartu" },
                { id: "table" as const, label: "Tabel" },
              ]}
            />
            {quickFilter !== "all" && (
              <button
                type="button"
                onClick={() => onClearQuickFilter?.()}
                className="ts-btn min-h-[40px] px-3 bg-[#F6D658] text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>
                  Filter: {quickFilter === "overdue" ? "Lewat Batas" : "Belum Ada Petugas"}
                </span>
                <X size={13} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {filteredContents.length === 0 ? (
          <div className="ts-card p-10 text-center bg-[#FBF9F4] space-y-3">
            <p className="text-base font-black text-[#161614]">
              {contents.length === 0 ? "Belum ada konten produksi" : "Tidak ada konten yang cocok"}
            </p>
            <p className="text-xs text-[#52524C]">
              {contents.length === 0
                ? "Buat konten baru di atas atau konversi dari Bank Ide."
                : "Ubah kata kunci pencarian atau hapus filter aktif untuk melihat semua konten."}
            </p>
            {hasActiveFilter && contents.length > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="ts-btn min-h-[44px] px-4 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="ts-card overflow-x-auto bg-[#FFFFFF]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-[#161614] bg-[#FBF9F4] text-[10px] font-black uppercase text-[#42423D]">
                  <th className="p-2.5">Konten</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Batas</th>
                  <th className="p-2.5">Platform</th>
                  <th className="p-2.5 text-right">Progres</th>
                </tr>
              </thead>
              <tbody>
                {filteredContents.map((c) => {
                  const pct = c.status === "Tayang" ? 100 : checklistCompletionPercent(c.checklist);
                  const vars = variants.filter((v) => v.contentId === c.id);
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-[#161614]/15 hover:bg-[#FBF9F4]"
                    >
                      <td className="p-2.5 font-black text-[#161614] max-w-[260px]">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(8);
                            onSelectContent(c.id);
                          }}
                          className="w-full text-left min-h-[36px] py-0.5 hover:underline cursor-pointer"
                        >
                          <span className="block truncate">{c.title}</span>
                          <span className="block text-[10.5px] font-bold text-[#0B4F19]">
                            {c.pillarName || "Umum"}
                          </span>
                        </button>
                      </td>
                      <td className="p-2.5 whitespace-nowrap">
                        <StatusTag status={c.status} />
                      </td>
                      <td className="p-2.5 font-semibold text-[#52524C] whitespace-nowrap tabular-nums">
                        {formatStudioDate(c.productionDeadline)}
                      </td>
                      <td className="p-2.5">
                        <div className="flex flex-wrap gap-1">
                          {vars.length > 0 ? (
                            vars.map((v) => renderPlatformStatusBadge(v))
                          ) : (
                            <span className="text-[10px] font-semibold text-[#52524C]">-</span>
                          )}
                        </div>
                      </td>
                      <td className="p-2.5 text-right font-black tabular-nums">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredContents.map((c) => {
              const pct = c.status === "Tayang" ? 100 : checklistCompletionPercent(c.checklist);
              const vars = variants.filter((v) => v.contentId === c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onSelectContent(c.id);
                  }}
                  className="ts-card p-4 text-left space-y-3 hover:bg-[#FBF9F4] cursor-pointer flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <StatusTag status={c.status} />
                      <PriorityTag priority={c.priority} />
                    </div>
                    <div>
                      <p className="text-[11px] font-black uppercase text-[#0B4F19]">
                        {c.pillarName || "Umum"}
                      </p>
                      <h3 className="text-base font-black text-[#161614] leading-snug mt-0.5">
                        {c.title}
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {vars.map((v) => renderPlatformStatusBadge(v))}
                      {vars.length === 0 && (
                        <span className="text-[11px] font-semibold text-[#52524C]">
                          Belum ada variasi platform
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#161614]/15 w-full">
                    <div className="flex justify-between text-[11px] font-bold text-[#52524C]">
                      <span>{c.status === "Tayang" ? "Selesai Tayang ✓" : "Progres Checklist"}</span>
                      <span className="tabular-nums text-[#161614]">{pct}%</span>
                    </div>
                    <div className="h-2.5 border border-[#161614] rounded-[2px] bg-[#F6F3EB] overflow-hidden">
                      <div
                        className="h-full bg-[#0B4F19]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-semibold text-[#52524C]">
                      Batas produksi: {formatStudioDate(c.productionDeadline)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // === DETAIL VIEW ===
  const saveBasicAndBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    const pillar = pillars.find((p) => p.id === draftPillarId);
    const campaign = campaigns.find((cp) => cp.id === draftCampaignId);
    const changedDeadline = draftDeadline !== selected.productionDeadline;
    await onUpdateContent(
      selected.id,
      draftTitle.trim() || selected.title,
      {
        title: draftTitle.trim() || selected.title,
        description: selected.description || "",
        objective: draftObjective.trim(),
        targetAudience: draftAudience.trim(),
        productionDeadline: draftDeadline,
        pillarId: pillar?.id || "",
        pillarName: pillar?.name || "",
        campaignId: campaign?.id || "",
        campaignName: campaign?.name || "",
        ...(draftFunnel ? { funnel: draftFunnel } : {}),
        priority: draftPriority,
        brief: {
          mainIdea: draftBrief.mainIdea,
          keyMessage: draftBrief.keyMessage,
          contentAngle: selected.brief.contentAngle || "",
          targetDuration: draftBrief.targetDuration,
          hook: draftBrief.hook,
          tension: draftBrief.tension,
          payoff: draftBrief.payoff,
          storyline: draftBrief.storyline,
          visualDirection: draftBrief.visualDirection,
          callToAction: draftBrief.callToAction,
          referenceLinks: sanitizeLinks(draftBrief.referenceLinksText),
          notes: draftBrief.notes,
        },
      },
      changedDeadline ? "Batas produksi diubah" : "Brief diperbarui",
      changedDeadline
        ? `Batas produksi "${draftTitle}" diatur ke ${formatStudioDate(draftDeadline)}.`
        : `Memperbarui info & brief "${draftTitle}".`
    );
  };

  const handleAssign = async (
    roleKey: "planner" | "creator" | "editor" | "publisher",
    uid: string
  ) => {
    const member = members.find((m) => m.uid === uid);
    const name = member?.name || "";
    const nextAssignment = {
      ...selected.assignment,
      [`${roleKey}Uid`]: uid,
      [`${roleKey}Name`]: name,
    };
    const roleLabel =
      roleKey === "planner"
        ? "Konsep & Jadwal"
        : roleKey === "creator"
          ? "Ambil Foto / Video"
          : roleKey === "editor"
            ? "Edit Video / Foto"
            : "Upload & Caption";
    await onUpdateContent(
      selected.id,
      selected.title,
      { assignment: nextAssignment },
      "Tugas tim diperbarui",
      `${roleLabel} diatur ke ${name || "kosong"}.`
    );
  };

  const handleToggleChecklist = async (itemId: string) => {
    const next = selected.checklist.map((it) =>
      it.id === itemId ? { ...it, done: !it.done } : it
    );
    await onUpdateContent(selected.id, selected.title, { checklist: next });
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistLabel.trim()) return;
    const item: StudioChecklistItem = {
      id: `chk-${Date.now()}`,
      label: newChecklistLabel.trim(),
      done: false,
    };
    await onUpdateContent(selected.id, selected.title, {
      checklist: [...selected.checklist, item],
    });
    setNewChecklistLabel("");
  };

  const handleDeleteChecklist = async (itemId: string) => {
    await onUpdateContent(selected.id, selected.title, {
      checklist: selected.checklist.filter((it) => it.id !== itemId),
    });
  };

  const handleAddAssetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetLabel.trim() || !assetUrl.trim()) return;
    await createContentAssetLink(
      {
        contentId: selected.id,
        label: assetLabel.trim(),
        url: assetUrl.trim(),
        assetType,
        stage: assetStage,
        note: assetNote.trim(),
        addedByUid: currentUser.uid,
        addedByName: currentUser.name,
        createdBy: currentUser.name,
        updatedBy: currentUser.name,
      },
      selected.title,
      currentUser
    );
    setAssetLabel("");
    setAssetUrl("");
    setAssetNote("");
    const refreshed = await loadContentAssets(selected.id);
    setAssets(refreshed);
    onNotify("Link aset tersimpan");
  };

  const handleDeleteAsset = async (asset: ContentAssetLink) => {
    await deleteContentAssetLink(asset.id, selected.id, selected.title, asset.label, currentUser);
    setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    onNotify("Link aset dihapus");
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    await createContentComment(
      {
        contentId: selected.id,
        contentTitle: selected.title,
        body: commentText.trim(),
        authorUid: currentUser.uid,
        authorName: currentUser.name,
      },
      currentUser
    );
    setCommentText("");
    const refreshed = await loadContentComments(selected.id);
    setComments(refreshed);
    onCommentAdded?.(selected);
  };

  const pct = selected.status === "Tayang" ? 100 : checklistCompletionPercent(selected.checklist);
  const nextStep = getNextWorkflowStep(selected.status);
  const allPlatforms: StudioPlatform[] = ["instagram", "tiktok", "threads", "facebook"];
  const existingPlatforms = new Set(contentVariants.map((v) => v.platform));
  const missingPlatforms = allPlatforms.filter((p) => !existingPlatforms.has(p));

  const requestStatusChange = (nextStatus: ContentStatus) => {
    const run = () =>
      onUpdateContent(
        selected.id,
        selected.title,
        { status: nextStatus },
        "Status diperbarui",
        `Status berubah dari "${selected.status}" ke "${nextStatus}".`
      );
    if (nextStatus === "Tayang") {
      setConfirmDialog({
        title: "Yakin tandai konten ini sudah Tayang?",
        confirmLabel: "Ya, Tandai Tayang",
        onConfirm: run,
      });
      return;
    }
    if (nextStatus === "Batal") {
      setConfirmDialog({
        title: "Yakin batalkan konten ini?",
        confirmLabel: "Ya, Batalkan",
        danger: true,
        onConfirm: run,
      });
      return;
    }
    void run();
  };

  const handleToggleVariantPosted = (v: ContentVariant) => {
    const isPosted = v.status === "Tayang" || Boolean(v.publishedUrl?.trim());
    const label = PLATFORM_META[v.platform].label;
    triggerHaptic(10);
    setConfirmDialog({
      title: isPosted ? `Ubah ${label} jadi belum tayang?` : `Tandai ${label} sudah tayang?`,
      confirmLabel: isPosted ? "Ya, Ubah" : "Ya, Sudah Tayang",
      onConfirm: () =>
        onUpdateVariant(
          v.id,
          {
            contentId: v.contentId,
            contentTitle: v.contentTitle,
            status: isPosted ? "Siap Tayang" : "Tayang",
            ...(isPosted ? { publishedUrl: "" } : {}),
          },
          isPosted ? "Status platform diubah" : "Platform ditandai tayang",
          `${label} diubah menjadi ${isPosted ? "Belum Tayang" : "Tayang"}.`
        ),
    });
  };

  const handleCompleteAllChecklist = async () => {
    const next = selected.checklist.map((it) => ({ ...it, done: true }));
    await onUpdateContent(selected.id, selected.title, { checklist: next });
  };

  const handleQuickAddPlatform = async (plat: StudioPlatform) => {
    triggerHaptic(10);
    await onAddVariant({
      contentId: selected.id,
      contentTitle: selected.title,
      platform: plat,
      format: PLATFORM_FORMATS[plat][0],
      caption: "",
      hashtags: "",
      cta: selected.brief.callToAction || "",
      relatedLink: "",
      publishNotes: "",
      finalAssetLink: "",
      publishingDate: selected.productionDeadline || "",
      publishingTime: "",
      status: selected.status,
      publishedUrl: "",
      createdBy: currentUser.name,
      updatedBy: currentUser.name,
    });
  };

  const handleLinkMatchedLivePosts = async () => {
    if (matchedLiveSuggestions.length === 0 || syncingLiveMatch) return;
    setSyncingLiveMatch(true);
    try {
      for (const post of matchedLiveSuggestions) {
        const plat = post.platform || "instagram";
        const existing = contentVariants.find((v) => v.platform === plat);
        if (existing) {
          await onUpdateVariant(
            existing.id,
            {
              status: "Tayang",
              publishedUrl: post.permalink || existing.publishedUrl || "",
              publishingDate: post.recordedAt || existing.publishingDate || "",
            },
            "Tersambung ke Live API",
            `${PLATFORM_META[plat].label} otomatis ditandai Tayang dari Live API.`
          );
        } else {
          await onAddVariant({
            contentId: selected.id,
            contentTitle: selected.title,
            platform: plat,
            format: post.format || PLATFORM_FORMATS[plat][0],
            caption: post.caption || "",
            hashtags: "",
            cta: "",
            relatedLink: "",
            publishNotes: "",
            finalAssetLink: "",
            publishingDate: post.recordedAt || "",
            publishingTime: "",
            status: "Tayang",
            publishedUrl: post.permalink || "",
            createdBy: currentUser.name,
            updatedBy: currentUser.name,
          });
        }
      }
      onNotify("Platform tersambung ke Live API", "Status tayang per platform berhasil diperbarui.");
    } finally {
      setSyncingLiveMatch(false);
    }
  };

  const subTabs = [
    { id: "brief", label: "Brief" },
    { id: "platform", label: `Platform (${contentVariants.length})` },
    { id: "checklist", label: `Checklist (${pct}%)` },
  ] as const;

  const isPublishedContent = selected.status === "Tayang" || selected.status === "Batal";

  return (
    <div className="space-y-4">
      {/* Top Bar Detail */}
      <div className="ts-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FBF9F4]">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectContent(null)}
            className="ts-btn min-h-[40px] px-3 bg-[#FFFFFF] text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Daftar</span>
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-[#161614] truncate">
              {selected.title}
            </h2>
            <p className="text-[11px] font-semibold text-[#52524C]">
              {selected.createdByName || "-"} · Batas: {formatStudioDate(selected.productionDeadline)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {nextStep && (
            <button
              type="button"
              onClick={() => requestStatusChange(nextStep.nextStatus)}
              className="ts-btn ts-btn-primary min-h-[40px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{nextStep.buttonLabel}</span>
            </button>
          )}
          <select
            aria-label="Status konten"
            value={selected.status}
            onChange={(e) => requestStatusChange(e.target.value as ContentStatus)}
            style={{ backgroundColor: contentStatusColor(selected.status) }}
            className="ts-btn min-h-[40px] px-2.5 text-xs cursor-pointer"
          >
            {CONTENT_STATUS_ORDER.map((s) => (
              <option key={s} value={s} className="bg-white text-black">
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setConfirmDialog({
                title: "Yakin ingin menghapus konten ini?",
                confirmLabel: "Ya, Hapus",
                danger: true,
                onConfirm: () => onDeleteContent(selected),
              });
            }}
            className="ts-btn min-h-[40px] px-3 bg-[#F3C1C1] text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 size={13} strokeWidth={2.4} aria-hidden="true" />
            <span>Hapus</span>
          </button>
        </div>
      </div>

      {/* Strip Cepat: Status Tayang per Platform + Tambah Platform + Deteksi Live API */}
      <div className="ts-card p-3 sm:p-3.5 bg-[#FFFFFF] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-[#161614]">
            Status Tayang per Platform (klik untuk tandai tayang)
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {contentVariants.map((v) => {
              const isPosted = v.status === "Tayang" || Boolean(v.publishedUrl?.trim());
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => void handleToggleVariantPosted(v)}
                  style={{ backgroundColor: isPosted ? "#C8E6C3" : "#FEF8DC" }}
                  className="ts-btn min-h-[34px] px-2.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <StudioPlatformIcon platform={v.platform} size={12} />
                  <span>
                    {PLATFORM_META[v.platform].short} {isPosted ? "✓ Tayang" : "· Belum"}
                  </span>
                </button>
              );
            })}
            {missingPlatforms.map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => void handleQuickAddPlatform(plat)}
                className="ts-btn min-h-[34px] px-2.5 text-xs font-bold bg-[#F6F3EB] text-[#52524C] hover:text-[#161614] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
                <span>{PLATFORM_META[plat].short}</span>
              </button>
            ))}
          </div>
        </div>

        {matchedLiveSuggestions.length > 0 && (
          <div className="rounded-[4px] border-2 border-[#0B4F19] bg-[#EBF5E8] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#161614]">
              Terdeteksi sudah tayang di Live API:{" "}
              {matchedLiveSuggestions
                .map((p) => PLATFORM_META[p.platform || "instagram"].label)
                .join(", ")}
              .
            </p>
            <button
              type="button"
              disabled={syncingLiveMatch}
              onClick={() => void handleLinkMatchedLivePosts()}
              className="ts-btn ts-btn-primary min-h-[36px] px-3 text-xs cursor-pointer disabled:opacity-60"
            >
              {syncingLiveMatch ? "Menyambungkan..." : "Sambungkan & Tandai Tayang"}
            </button>
          </div>
        )}
      </div>

      {/* 3 Sub Tabs Ringkas (Label pendek anti-kepotong di HP; untuk konten Tayang bisa diklik untuk buka/tutup) */}
      {isPublishedContent ? (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-[#52524C]">
            Konten sudah {selected.status.toLowerCase()}. Pilih bagian di bawah jika ingin membuka detailnya:
          </p>
          <div className="grid grid-cols-3 gap-2">
            {subTabs.map((t) => {
              const isOpen = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    triggerHaptic(8);
                    setActiveTab((prev) => (prev === t.id ? null : t.id));
                  }}
                  className={`ts-btn min-h-[42px] px-2 text-xs font-black cursor-pointer ${
                    isOpen ? "bg-[#0B4F19] text-[#F6F3EB]" : "bg-[#FFFFFF] text-[#161614]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <TabPillGlide
          size="sm"
          fullWidth
          ariaLabel="Sub menu ruang produksi"
          value={activeTab || "brief"}
          onChange={(next) => setActiveTab(next)}
          options={subTabs.map((t) => ({ id: t.id, label: t.label }))}
        />
      )}

      {/* TAB 1: BRIEF & PIC */}
      {activeTab === "brief" && (
        <div className="space-y-4">
          <form onSubmit={saveBasicAndBrief} className="ts-card p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#161614]">Brief Inti</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void handleQuickCopy(
                      "workspace-brief",
                      formatStudioBriefText({
                        title: draftTitle || selected.title,
                        targetDuration: draftBrief.targetDuration,
                        hook: draftBrief.hook,
                        tension: draftBrief.tension,
                        payoff: draftBrief.payoff,
                        mainIdea: draftBrief.mainIdea,
                        keyMessage: draftBrief.keyMessage,
                        storyline: draftBrief.storyline,
                        visualDirection: draftBrief.visualDirection,
                        callToAction: draftBrief.callToAction,
                        notes: draftBrief.notes,
                      }),
                      "Brief konten disalin"
                    )
                  }
                  className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                    copiedId === "workspace-brief" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                  }`}
                >
                  {copiedId === "workspace-brief" ? (
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>{copiedId === "workspace-brief" ? "Tersalin" : "Salin Brief"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAiBrief(selected)}
                  className="ts-btn min-h-[40px] px-3 bg-[#F6D658] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PenLine size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Bantu Brief AI</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <label className="space-y-1 text-xs font-black md:col-span-2">
                <span>Judul Konten</span>
                <input className="ts-input" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} required />
              </label>
              <label className="space-y-1 text-xs font-black">
                <span>Batas Produksi</span>
                <input type="date" className="ts-input" value={draftDeadline} onChange={(e) => setDraftDeadline(e.target.value)} />
              </label>
            </div>

            {/* Tujuan Konten & Target Durasi */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <span className="text-xs font-black block">Tujuan Konten</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {STUDIO_FUNNEL_ORDER.map((fKey) => {
                    const meta = STUDIO_FUNNEL_META[fKey];
                    const active = draftFunnel === fKey;
                    return (
                      <button
                        key={fKey}
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setDraftFunnel(active ? "" : fKey);
                        }}
                        style={{ backgroundColor: active ? meta.bg : "#FFFFFF" }}
                        className="ts-btn min-h-[38px] px-2 text-xs font-bold cursor-pointer"
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-black block">Target Durasi / Bentuk (Opsional)</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {["15-30 dtk", "30-60 dtk", "Carousel", "Utas Teks"].map((dur) => {
                    const active = draftBrief.targetDuration === dur;
                    return (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setDraftBrief((b) => ({ ...b, targetDuration: active ? "" : dur }));
                        }}
                        className={`ts-btn min-h-[38px] px-1.5 text-[11px] font-bold cursor-pointer ${
                          active ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                        }`}
                      >
                        {dur}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4 Langkah Naskah Opsional */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs font-black">
                <span>1. Pembuka (3 Detik Awal) · Opsional</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={draftBrief.hook}
                  onChange={(e) => setDraftBrief((b) => ({ ...b, hook: e.target.value }))}
                  placeholder="Kalimat atau visual penghenti scroll..."
                />
              </label>
              <label className="space-y-1 text-xs font-black">
                <span>2. Pancingan Masalah · Opsional</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={draftBrief.tension}
                  onChange={(e) => setDraftBrief((b) => ({ ...b, tension: e.target.value }))}
                  placeholder="Kenapa penonton harus lanjut menyimak..."
                />
              </label>
              <label className="space-y-1 text-xs font-black">
                <span>3. Isi Utama · Opsional</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={draftBrief.payoff}
                  onChange={(e) => setDraftBrief((b) => ({ ...b, payoff: e.target.value }))}
                  placeholder="Solusi, demo sangrai/seduh, atau cerita inti..."
                />
              </label>
              <label className="space-y-1 text-xs font-black">
                <span>4. Ajakan + Alasan · Opsional</span>
                <textarea
                  rows={2}
                  className="ts-input"
                  value={draftBrief.callToAction}
                  onChange={(e) => setDraftBrief((b) => ({ ...b, callToAction: e.target.value }))}
                  placeholder="Ajak simpan/komen/WA sambil sebut manfaatnya..."
                />
              </label>
            </div>

            {/* Lipatan Detail Tambahan (Opsional) */}
            <div className="border-t-2 border-[#161614]/15 pt-2.5">
              <button
                type="button"
                aria-expanded={showOptionalBrief}
                onClick={() => setShowOptionalBrief((prev) => !prev)}
                className="min-h-[40px] px-1 text-xs font-black text-[#0B4F19] inline-flex items-center gap-1 cursor-pointer"
              >
                {showOptionalBrief ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                <span>Detail Tambahan (Opsional)</span>
              </button>

              {showOptionalBrief && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mt-3">
                  <label className="space-y-1 text-xs font-black">
                    <span>Content Pillar</span>
                    <select className="ts-input" value={draftPillarId} onChange={(e) => setDraftPillarId(e.target.value)}>
                      <option value="">Tanpa pilar</option>
                      {pillars.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Kampanye</span>
                    <select className="ts-input" value={draftCampaignId} onChange={(e) => setDraftCampaignId(e.target.value)}>
                      <option value="">Tanpa kampanye</option>
                      {campaigns.map((cp) => (
                        <option key={cp.id} value={cp.id}>{cp.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Prioritas</span>
                    <select className="ts-input" value={draftPriority} onChange={(e) => setDraftPriority(e.target.value as PriorityLevel)}>
                      <option value="Tinggi">Tinggi</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Rendah">Rendah</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Tujuan</span>
                    <input className="ts-input" value={draftObjective} onChange={(e) => setDraftObjective(e.target.value)} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Target Audiens</span>
                    <input className="ts-input" value={draftAudience} onChange={(e) => setDraftAudience(e.target.value)} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Pesan Utama</span>
                    <input className="ts-input" value={draftBrief.keyMessage} onChange={(e) => setDraftBrief((b) => ({ ...b, keyMessage: e.target.value }))} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Arahan Visual</span>
                    <input className="ts-input" value={draftBrief.visualDirection} onChange={(e) => setDraftBrief((b) => ({ ...b, visualDirection: e.target.value }))} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Ide Utama</span>
                    <input className="ts-input" value={draftBrief.mainIdea} onChange={(e) => setDraftBrief((b) => ({ ...b, mainIdea: e.target.value }))} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Alur Visual / Storyline</span>
                    <input className="ts-input" value={draftBrief.storyline} onChange={(e) => setDraftBrief((b) => ({ ...b, storyline: e.target.value }))} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Link Referensi (satu per baris)</span>
                    <textarea rows={2} className="ts-input" value={draftBrief.referenceLinksText} onChange={(e) => setDraftBrief((b) => ({ ...b, referenceLinksText: e.target.value }))} />
                  </label>
                  <label className="space-y-1 text-xs font-black">
                    <span>Catatan Tambahan</span>
                    <textarea rows={2} className="ts-input" value={draftBrief.notes} onChange={(e) => setDraftBrief((b) => ({ ...b, notes: e.target.value }))} />
                  </label>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {isBriefDirty ? (
                <span className="text-xs font-black text-[#9A5B00]">
                  ● Ada perubahan belum disimpan
                </span>
              ) : (
                <span className="text-xs font-medium text-[#52524C]">
                  Semua perubahan tersimpan
                </span>
              )}
              <button type="submit" className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs cursor-pointer">
                Simpan Brief
              </button>
            </div>
          </form>

          {/* Pembagian Tugas Tim langsung di bawah Brief */}
          <section className="ts-card p-4 space-y-3">
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#161614]">Yang Ngerjain (Pembagian Tugas)</h3>
              <p className="text-[11px] font-medium text-[#52524C] mt-0.5">
                Bebas diisi siapa saja. Satu orang boleh pegang lebih dari satu tugas, atau dikosongkan.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(
                [
                  { key: "planner", label: "Konsep & Jadwal", value: selected.assignment.plannerUid },
                  { key: "creator", label: "Ambil Foto / Video", value: selected.assignment.creatorUid },
                  { key: "editor", label: "Edit Video / Foto", value: selected.assignment.editorUid },
                  { key: "publisher", label: "Upload & Caption", value: selected.assignment.publisherUid },
                ] as const
              ).map((role) => (
                <label key={role.key} className="space-y-1 text-xs font-black block">
                  <span>{role.label}</span>
                  <select
                    className="ts-input"
                    value={role.value}
                    onChange={(e) => void handleAssign(role.key, e.target.value)}
                  >
                    <option value="">Kosong</option>
                    {members.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: PLATFORM & LINK ASET */}
      {activeTab === "platform" && (
        <div className="space-y-4">
          <div className="ts-card p-4 flex flex-col sm:flex-row gap-2">
            <select
              aria-label="Pilih platform variasi baru"
              className="ts-input sm:w-44"
              value={varPlatform}
              onChange={(e) => setVarPlatform(e.target.value as StudioPlatform)}
            >
              {(["instagram", "tiktok", "threads", "facebook"] as StudioPlatform[]).map((pid) => (
                <option key={pid} value={pid}>{PLATFORM_META[pid].label}</option>
              ))}
            </select>
            <select
              aria-label="Pilih format variasi baru"
              className="ts-input sm:w-44"
              value={varFormat}
              onChange={(e) => setVarFormat(e.target.value)}
            >
              {PLATFORM_FORMATS[varPlatform].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                void onAddVariant({
                  contentId: selected.id,
                  contentTitle: selected.title,
                  platform: varPlatform,
                  format: varFormat,
                  caption: "",
                  hashtags: "",
                  cta: selected.brief.callToAction || "",
                  relatedLink: "",
                  publishNotes: "",
                  finalAssetLink: "",
                  publishingDate: "",
                  publishingTime: "",
                  status: "Direncanakan",
                  publishedUrl: "",
                  createdBy: currentUser.name,
                  updatedBy: currentUser.name,
                })
              }
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Tambah Platform</span>
            </button>
          </div>

          {contentVariants.length === 0 ? (
            <div className="ts-card p-6 text-center bg-[#FBF9F4]">
              <p className="text-sm font-black">Belum ada variasi platform</p>
              <p className="text-xs text-[#52524C] mt-1">
                Tambahkan Instagram, TikTok, Threads, atau Facebook di atas.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {contentVariants.map((variant) => (
                <VariantEditorCard
                  key={variant.id}
                  variant={variant}
                  onUpdate={onUpdateVariant}
                  onDelete={async (vr) =>
                    setConfirmDialog({
                      title: `Yakin hapus variasi ${PLATFORM_META[vr.platform].label}?`,
                      confirmLabel: "Ya, Hapus",
                      danger: true,
                      onConfirm: () => onDeleteVariant(vr),
                    })
                  }
                  onOpenAiCaption={() => onOpenAiCaption(variant)}
                  onNotify={onNotify}
                />
              ))}
            </div>
          )}

          {/* Link Aset Drive / Canva */}
          <section className="ts-card p-4 space-y-3.5">
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#161614]">Link Aset (Drive / Canva / Figma)</h3>
              <p className="text-xs font-medium text-[#52524C] mt-0.5">
                Simpan tautan file mentah atau final tanpa membebani kuota Firebase.
              </p>
            </div>

            <form onSubmit={handleAddAssetLink} className="border-t-2 border-[#161614]/15 pt-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  aria-label="Nama aset"
                  className="ts-input"
                  placeholder="Nama aset (contoh: Footage Mentah Gayo)"
                  value={assetLabel}
                  onChange={(e) => setAssetLabel(e.target.value)}
                  required
                />
                <input
                  aria-label="Link aset"
                  className="ts-input"
                  placeholder="Link Drive / Canva / Figma (https://...)"
                  value={assetUrl}
                  onChange={(e) => setAssetUrl(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <select
                  aria-label="Jenis aset"
                  className="ts-input"
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as ContentAssetLink["assetType"])}
                >
                  <option value="Video">Video</option>
                  <option value="Gambar">Gambar</option>
                  <option value="Canva / Desain">Canva / Desain</option>
                  <option value="Audio">Audio</option>
                  <option value="Dokumen">Dokumen</option>
                </select>
                <select
                  aria-label="Tahap aset"
                  className="ts-input"
                  value={assetStage}
                  onChange={(e) => setAssetStage(e.target.value as ContentAssetLink["stage"])}
                >
                  <option value="Draft">Draft</option>
                  <option value="Final">Final</option>
                </select>
                <input
                  aria-label="Catatan aset"
                  className="ts-input col-span-2 sm:col-span-1"
                  placeholder="Catatan (opsional)"
                  value={assetNote}
                  onChange={(e) => setAssetNote(e.target.value)}
                />
              </div>
              <button type="submit" className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs cursor-pointer">
                Simpan Link Aset
              </button>
            </form>

            {assetError && (
              <p role="alert" className="ts-card-flat p-2.5 bg-[#F3C1C1] text-xs font-black text-[#161614]">
                {assetError}
              </p>
            )}

            {assets.length > 0 && (
              <div className="divide-y-2 divide-[#161614]/15 border-t-2 border-[#161614]/15 pt-1">
                {assets.map((asset) => (
                  <div key={asset.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span className="ts-tag bg-[#F6F3EB]">{asset.assetType}</span>
                        <span
                          className="ts-tag"
                          style={{ backgroundColor: asset.stage === "Final" ? "#C8E6C3" : "#F6D658" }}
                        >
                          {asset.stage}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-black truncate">{asset.label}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={asset.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ts-btn min-h-[40px] px-3 bg-[#A5E8F5] text-xs inline-flex items-center gap-1"
                      >
                        <span>Buka</span>
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickCopy(`asset-${asset.id}`, asset.url, `Link ${asset.label} disalin`)
                        }
                        aria-label={`Salin link aset ${asset.label}`}
                        className={`ts-btn h-10 w-10 inline-flex items-center justify-center cursor-pointer ${
                          copiedId === `asset-${asset.id}` ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
                        }`}
                      >
                        {copiedId === `asset-${asset.id}` ? (
                          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                        ) : (
                          <Copy size={14} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(asset)}
                        aria-label={`Hapus aset ${asset.label}`}
                        className="ts-btn h-10 w-10 bg-[#F3C1C1] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: CHECKLIST, KOMENTAR & RIWAYAT */}
      {activeTab === "checklist" && (
        <div className="space-y-4">
          <section className="ts-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-black text-[#161614]">Checklist Produksi</h3>
              <div className="flex items-center gap-2">
                {pct < 100 && (
                  <button
                    type="button"
                    onClick={() => void handleCompleteAllChecklist()}
                    className="ts-btn min-h-[34px] px-2.5 bg-[#F6D658] text-xs font-black cursor-pointer"
                  >
                    Centang Semua
                  </button>
                )}
                <span className="ts-tag bg-[#C8E6C3] tabular-nums">{pct}% selesai</span>
              </div>
            </div>

            <div className="h-3 border-2 border-[#161614] rounded-[3px] bg-[#F6F3EB] overflow-hidden">
              <div className="h-full bg-[#0B4F19] transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>

            <form onSubmit={handleAddChecklist} className="flex gap-2">
              <input
                aria-label="Poin checklist baru"
                className="ts-input flex-1"
                placeholder="Tambah poin checklist..."
                value={newChecklistLabel}
                onChange={(e) => setNewChecklistLabel(e.target.value)}
              />
              <button type="submit" className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs cursor-pointer shrink-0">
                Tambah
              </button>
            </form>

            <div className="space-y-1.5">
              {selected.checklist.map((item) => (
                <div
                  key={item.id}
                  className="ts-card-flat p-2 flex items-center justify-between gap-2"
                  style={{ backgroundColor: item.done ? "#E9F3E6" : "#FFFFFF" }}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    onClick={() => void handleToggleChecklist(item.id)}
                    className="flex items-center gap-2.5 flex-1 min-h-[36px] text-left cursor-pointer"
                  >
                    <span
                      className={`h-5 w-5 rounded-[3px] border-2 border-[#161614] inline-flex items-center justify-center shrink-0 ${
                        item.done ? "bg-[#0B4F19] text-[#F6F3EB]" : "bg-[#FFFFFF]"
                      }`}
                    >
                      {item.done && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                    </span>
                    <span className={`text-xs sm:text-sm font-bold ${item.done ? "line-through opacity-70" : ""}`}>
                      {item.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteChecklist(item.id)}
                    aria-label={`Hapus ${item.label}`}
                    className="ts-btn h-9 w-9 bg-[#FFFFFF] inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="ts-card p-4 space-y-3">
              <h3 className="text-sm font-black text-[#161614]">Komentar Tim ({comments.length})</h3>
              {commentError && (
                <p role="alert" className="ts-card-flat p-2.5 bg-[#F3C1C1] text-xs font-black text-[#161614]">
                  {commentError}
                </p>
              )}
              <div className="divide-y divide-[#161614]/15">
                {comments.length === 0 ? (
                  <p className="text-xs font-semibold text-[#52524C]">Belum ada komentar.</p>
                ) : (
                  (showAllComments ? comments : comments.slice(0, 6)).map((cm) => (
                    <div key={cm.id} className="py-2 first:pt-0">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-black text-[#0B4F19]">{cm.authorName}</span>
                        <span className="font-semibold text-[#52524C]">{formatTimestampLabel(cm.createdAt)}</span>
                      </div>
                      <p className="text-xs text-[#161614] mt-1 whitespace-pre-line">{cm.body}</p>
                    </div>
                  ))
                )}
              </div>
              {comments.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllComments((prev) => !prev)}
                  className="ts-btn min-h-[36px] px-3 bg-[#F6F3EB] text-xs cursor-pointer"
                >
                  {showAllComments ? "Tampilkan lebih sedikit" : `Lihat semua ${comments.length} komentar`}
                </button>
              )}
              <form onSubmit={handleSendComment} className="flex gap-2">
                <input
                  aria-label="Tulis komentar tim"
                  className="ts-input flex-1"
                  placeholder="Tulis catatan..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                <button
                  type="submit"
                  className="ts-btn ts-btn-primary min-h-[44px] px-3.5 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send size={13} aria-hidden="true" />
                  <span>Kirim</span>
                </button>
              </form>
            </section>

            <section className="ts-card p-4 space-y-2.5">
              <h3 className="text-sm font-black text-[#161614]">Riwayat Aktivitas</h3>
              {contentLogs.length === 0 ? (
                <p className="text-xs font-semibold text-[#52524C]">Belum ada riwayat.</p>
              ) : (
                <div className="space-y-2">
                  {(showAllLogs ? contentLogs : contentLogs.slice(0, 6)).map((log) => (
                    <div key={log.id} className="border-l-2 border-[#0B4F19] pl-2.5 text-xs">
                      <p className="font-black text-[#161614]">
                        {log.actorName} <span className="font-semibold text-[#52524C]">({log.action})</span>
                      </p>
                      <p className="text-[#42423D] mt-0.5">{log.detail}</p>
                      <p className="text-[10.5px] font-bold text-[#52524C]">
                        {formatTimestampLabel(log.createdAt)}
                      </p>
                    </div>
                  ))}
                  {contentLogs.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllLogs((prev) => !prev)}
                      className="ts-btn min-h-[36px] px-3 bg-[#F6F3EB] text-xs cursor-pointer"
                    >
                      {showAllLogs ? "Tampilkan lebih sedikit" : `Lihat semua ${contentLogs.length} aktivitas`}
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Singkat untuk Aksi Krusial */}
      {confirmDialog &&
        createPortal(
          <div
            className="fixed inset-0 z-[165] bg-[#161614]/60 flex items-center justify-center p-4"
            onClick={() => !confirmBusy && setConfirmDialog(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi aksi"
          >
            <div
              className="ts-card w-full max-w-sm bg-[#F6F3EB] p-4 sm:p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm sm:text-base font-black text-[#161614] leading-snug">
                {confirmDialog.title}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => setConfirmDialog(null)}
                  className="ts-btn min-h-[42px] px-3 bg-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    try {
                      await Promise.resolve(confirmDialog.onConfirm());
                      setConfirmDialog(null);
                    } finally {
                      setConfirmBusy(false);
                    }
                  }}
                  className={`ts-btn min-h-[42px] px-3 text-xs font-black cursor-pointer disabled:opacity-50 ${
                    confirmDialog.danger
                      ? "bg-[#F3C1C1] text-[#161614]"
                      : "ts-btn-primary"
                  }`}
                >
                  {confirmBusy ? "Memproses..." : confirmDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

const VariantEditorCard = ({
  variant,
  onUpdate,
  onDelete,
  onOpenAiCaption,
  onNotify,
}: {
  variant: ContentVariant;
  onUpdate: (
    id: string,
    patch: Partial<ContentVariant>,
    logAction?: string,
    logDetail?: string
  ) => Promise<void>;
  onDelete: (v: ContentVariant) => Promise<void>;
  onOpenAiCaption: () => void;
  onNotify: (title: string) => void;
}) => {
  const [caption, setCaption] = useState(variant.caption || "");
  const [hashtags, setHashtags] = useState(variant.hashtags || "");
  const [cta, setCta] = useState(variant.cta || "");
  const [relatedLink, setRelatedLink] = useState(variant.relatedLink || "");
  const [publishNotes, setPublishNotes] = useState(variant.publishNotes || "");
  const [finalAssetLink, setFinalAssetLink] = useState(variant.finalAssetLink || "");
  const [publishingDate, setPublishingDate] = useState(variant.publishingDate || "");
  const [publishingTime, setPublishingTime] = useState(variant.publishingTime || "");
  const [publishedUrl, setPublishedUrl] = useState(variant.publishedUrl || "");
  const [status, setStatus] = useState<ContentStatus>(variant.status);

  useEffect(() => {
    setCaption(variant.caption || "");
    setHashtags(variant.hashtags || "");
    setCta(variant.cta || "");
    setRelatedLink(variant.relatedLink || "");
    setPublishNotes(variant.publishNotes || "");
    setFinalAssetLink(variant.finalAssetLink || "");
    setPublishingDate(variant.publishingDate || "");
    setPublishingTime(variant.publishingTime || "");
    setPublishedUrl(variant.publishedUrl || "");
    setStatus(variant.status);
  }, [variant]);

  const meta = PLATFORM_META[variant.platform];

  const handleSave = async () => {
    await onUpdate(
      variant.id,
      {
        contentId: variant.contentId,
        contentTitle: variant.contentTitle,
        caption,
        hashtags,
        cta,
        relatedLink,
        publishNotes,
        finalAssetLink,
        publishingDate,
        publishingTime,
        publishedUrl,
        status,
      },
      "Variasi platform diperbarui",
      `Menyimpan caption & jadwal ${meta.label} (${variant.format}).`
    );
  };

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string, label: string) => {
    const ok = await copyStudioText(text);
    if (!ok) {
      onNotify("Gagal menyalin ke clipboard");
      return;
    }
    triggerHaptic(10);
    setCopiedKey(key);
    onNotify(label);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  return (
    <article className="ts-card p-4 space-y-3" style={{ backgroundColor: meta.soft }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="ts-tag" style={{ backgroundColor: meta.bg }}>
            <StudioPlatformIcon platform={variant.platform} size={14} />
            <span>{meta.label} · {variant.format}</span>
          </span>
          <select
            aria-label={`Status ${meta.label}`}
            className="ts-btn min-h-[38px] px-2.5 text-xs cursor-pointer"
            style={{ backgroundColor: contentStatusColor(status) }}
            value={status}
            onChange={(e) => setStatus(e.target.value as ContentStatus)}
          >
            {CONTENT_STATUS_ORDER.map((s) => (
              <option key={s} value={s} className="bg-white text-black">{s}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAiCaption}
            className="ts-btn min-h-[40px] px-3 bg-[#F6D658] text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <PenLine size={13} aria-hidden="true" />
            <span>Bantu AI</span>
          </button>
          <button
            type="button"
            onClick={() => void onDelete(variant)}
            aria-label={`Hapus variasi ${meta.label}`}
            className="ts-btn h-10 w-10 bg-[#F3C1C1] inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <label className="space-y-1 text-[11px] font-black">
          <span>Tanggal Tayang</span>
          <input type="date" className="ts-input" value={publishingDate} onChange={(e) => setPublishingDate(e.target.value)} />
        </label>
        <label className="space-y-1 text-[11px] font-black">
          <span>Jam Tayang</span>
          <input type="time" className="ts-input" value={publishingTime} onChange={(e) => setPublishingTime(e.target.value)} />
        </label>
        <label className="space-y-1 text-[11px] font-black">
          <span>Link Postingan Tayang</span>
          <input className="ts-input" placeholder="https://instagram.com/reel/..." value={publishedUrl} onChange={(e) => setPublishedUrl(e.target.value)} />
        </label>
      </div>

      {publishedUrl.trim() && (
        <StudioPostPreview url={publishedUrl} title={variant.contentTitle} compact />
      )}

      <label className="block space-y-1 text-[11px] font-black">
        <div className="flex justify-between">
          <span>Caption {meta.label}</span>
          <span className="tabular-nums text-[#52524C]">
            {caption.length} / {meta.charLimit}
          </span>
        </div>
        <textarea
          rows={3}
          className="ts-input"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={`Tulis caption khusus untuk ${meta.label}...`}
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 text-[11px] font-black">
          <span>Hashtag</span>
          <input className="ts-input" value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="#tanabrew #kopilokal" />
        </label>
        <label className="space-y-1 text-[11px] font-black">
          <span>Link Aset Final (Drive/Canva)</span>
          <input className="ts-input" value={finalAssetLink} onChange={(e) => setFinalAssetLink(e.target.value)} placeholder="https://..." />
        </label>
        <label className="space-y-1 text-[11px] font-black">
          <span>CTA</span>
          <input className="ts-input" value={cta} onChange={(e) => setCta(e.target.value)} />
        </label>
        <label className="space-y-1 text-[11px] font-black">
          <span>Link Terkait / Catatan</span>
          <input className="ts-input" value={relatedLink} onChange={(e) => setRelatedLink(e.target.value)} placeholder="Link produk atau promo" />
        </label>
      </div>

      <label className="block space-y-1 text-[11px] font-black">
        <span>Catatan Publikasi</span>
        <input className="ts-input" value={publishNotes} onChange={(e) => setPublishNotes(e.target.value)} />
      </label>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => void handleSave()}
          className="ts-btn ts-btn-primary min-h-[40px] px-4 text-xs cursor-pointer"
        >
          Simpan {meta.label}
        </button>
        <button
          type="button"
          onClick={() =>
            void copyText(
              "ready",
              formatReadyToPostText({
                platform: variant.platform,
                caption,
                cta,
                hashtags,
              }),
              `Teks siap posting ${meta.label} disalin`
            )
          }
          className="ts-btn min-h-[40px] px-3 bg-[#C8E6C3] text-xs inline-flex items-center gap-1 cursor-pointer"
        >
          {copiedKey === "ready" ? (
            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Copy size={12} aria-hidden="true" />
          )}
          <span>{copiedKey === "ready" ? "Tersalin" : "Salin Siap Posting"}</span>
        </button>
        <button
          type="button"
          onClick={() => void copyText("caption", caption, `Caption ${meta.label} disalin`)}
          className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer ${
            copiedKey === "caption" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
          }`}
        >
          {copiedKey === "caption" ? (
            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Copy size={12} aria-hidden="true" />
          )}
          <span>{copiedKey === "caption" ? "Tersalin" : "Salin Caption"}</span>
        </button>
        {variant.platform !== "threads" && (
          <button
            type="button"
            onClick={() => void copyText("hashtags", hashtags, `Hashtag ${meta.label} disalin`)}
            className={`ts-btn min-h-[40px] px-3 text-xs inline-flex items-center gap-1 cursor-pointer ${
              copiedKey === "hashtags" ? "bg-[#C8E6C3]" : "bg-[#FFFFFF]"
            }`}
          >
            {copiedKey === "hashtags" ? (
              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Copy size={12} aria-hidden="true" />
            )}
            <span>{copiedKey === "hashtags" ? "Tersalin" : "Salin Hashtag"}</span>
          </button>
        )}
      </div>
    </article>
  );
};
