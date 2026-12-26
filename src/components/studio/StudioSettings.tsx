import { useEffect, useMemo, useState } from "react";
import { Archive, Bell, BellOff, Check, ExternalLink, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2, Users } from "lucide-react";
import {
  DEFAULT_STUDIO_AI_BRAIN,
  STUDIO_ROLE_META,
  STUDIO_ROLE_ORDER,
  type CampaignStatus,
  type ContentPillar,
  type StudioAiBrainConfig,
  type StudioCampaign,
  type StudioContent,
  type StudioMember,
  type StudioRoleEntry,
  type StudioRoleKey,
  type StudioRolesConfig,
  type StudioSettings as StudioSettingsData,
} from "@/types/studio";
import type { MetaLiveState, PlatformTokenHealth } from "./StudioMetaLiveCard";
import { StudioAiBrainCard } from "./StudioAiBrainCard";
import { HoldToConfirmButton } from "./StudioMotion";

interface StudioSettingsProps {
  settings: StudioSettingsData;
  rolesConfig: StudioRolesConfig;
  aiBrain?: StudioAiBrainConfig;
  members: StudioMember[];
  campaigns: StudioCampaign[];
  contents: StudioContent[];
  metaLive: MetaLiveState;
  threadsLive: MetaLiveState;
  tiktokLive: MetaLiveState;
  postLimit?: 12 | 24;
  canManageTokens?: boolean;
  canManagePillars?: boolean;
  canManageRoles?: boolean;
  canManageAiBrain?: boolean;
  refreshingTokens?: boolean;
  onChangePostLimit?: (limit: 12 | 24) => void;
  onRefreshMeta: () => void;
  onRefreshTokens?: () => Promise<void>;
  onSavePillars: (pillars: ContentPillar[]) => Promise<void>;
  onSaveRoles: (config: Pick<StudioRolesConfig, "roleAssignments" | "notifyEnabled">) => Promise<void>;
  onSaveAiBrain?: (config: Omit<StudioAiBrainConfig, "updatedAt" | "updatedBy">) => Promise<void>;
  onCreateCampaign: (data: Omit<StudioCampaign, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  onDeleteCampaign: (campaign: StudioCampaign) => Promise<void>;
  onOpenContent: (contentId: string) => void;
  currentUserName: string;
}

const formatExpiryDate = (ms?: number | null): string => {
  if (!ms || !Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
};

const renderTokenBadgeStyle = (health?: PlatformTokenHealth | null) => {
  if (!health || health.status === "unconfigured") {
    return { bg: "#E2DFD7", label: "Belum Aktif" };
  }
  if (health.status === "expired") {
    return { bg: "#F3C1C1", label: "Perlu Perbarui" };
  }
  if (health.status === "expiring_soon") {
    return { bg: "#F6D658", label: `Sisa ${health.daysLeft ?? 0} Hari` };
  }
  if (health.neverExpires) {
    return { bg: "#C8E6C3", label: "Permanen" };
  }
  if (health.autoRefresh) {
    return {
      bg: "#C8E6C3",
      label:
        health.daysLeft !== null
          ? `Auto-Refresh · ${health.expiresEstimated ? "~" : ""}${health.daysLeft}h`
          : "Auto-Refresh",
    };
  }
  return {
    bg: "#F6D658",
    label:
      health.daysLeft !== null
        ? `Manual · ${health.expiresEstimated ? "~" : ""}${health.daysLeft}h`
        : "Aktif",
  };
};

const PILLAR_COLORS = [
  { hex: "#D4E8CE", name: "Hijau Daun" },
  { hex: "#F6D658", name: "Kuning Mentega" },
  { hex: "#A5E8F5", name: "Biru Langit" },
  { hex: "#F4B6C2", name: "Merah Muda" },
  { hex: "#D4C6FA", name: "Ungu Muda" },
  { hex: "#F9D5A7", name: "Persik" },
] as const;

export const StudioSettings = ({
  settings,
  rolesConfig,
  aiBrain = DEFAULT_STUDIO_AI_BRAIN,
  members,
  campaigns,
  contents,
  metaLive,
  threadsLive,
  tiktokLive,
  postLimit = 12,
  canManageTokens = false,
  canManagePillars = false,
  canManageRoles = false,
  canManageAiBrain = false,
  refreshingTokens = false,
  onChangePostLimit,
  onRefreshMeta,
  onRefreshTokens,
  onSavePillars,
  onSaveRoles,
  onSaveAiBrain,
  onCreateCampaign,
  onDeleteCampaign,
  onOpenContent,
  currentUserName,
}: StudioSettingsProps) => {
  const [newPillarName, setNewPillarName] = useState("");
  const [newPillarColor, setNewPillarColor] = useState<string>(PILLAR_COLORS[0].hex);

  const [draftAssignments, setDraftAssignments] = useState<Record<string, StudioRoleEntry>>(
    rolesConfig.roleAssignments || {}
  );
  const [draftNotifyEnabled, setDraftNotifyEnabled] = useState<boolean>(
    rolesConfig.notifyEnabled ?? true
  );
  const [savingRoles, setSavingRoles] = useState(false);

  useEffect(() => {
    setDraftAssignments(rolesConfig.roleAssignments || {});
    setDraftNotifyEnabled(rolesConfig.notifyEnabled ?? true);
  }, [rolesConfig]);

  const roleMemberRows = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; email: string; appRole: string }>();
    members.forEach((m) => {
      if (String(m.role || "").toLowerCase() === "pending") return;
      map.set(m.uid, {
        uid: m.uid,
        name: m.name || m.email || "Anggota",
        email: m.email || "",
        appRole: m.role || "staff",
      });
    });
    Object.entries(draftAssignments).forEach(([uid, entry]) => {
      if (!map.has(uid)) {
        map.set(uid, {
          uid,
          name: entry.name || "Anggota",
          email: "",
          appRole: "staff",
        });
      }
    });
    const list = Array.from(map.values());
    list.sort((a, b) => {
      const aHas = (draftAssignments[a.uid]?.roles?.length || 0) > 0 ? 1 : 0;
      const bHas = (draftAssignments[b.uid]?.roles?.length || 0) > 0 ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
      return a.name.localeCompare(b.name, "id");
    });
    return list;
  }, [members, draftAssignments]);

  const handleToggleMemberRole = (uid: string, name: string, roleKey: StudioRoleKey) => {
    if (!canManageRoles) return;
    setDraftAssignments((prev) => {
      const existing = prev[uid]?.roles || [];
      const nextRoles = existing.includes(roleKey)
        ? existing.filter((r) => r !== roleKey)
        : [...existing, roleKey];
      const next = { ...prev };
      if (nextRoles.length === 0) {
        delete next[uid];
      } else {
        next[uid] = { name, roles: nextRoles };
      }
      return next;
    });
  };

  const handleSaveRoleConfig = async () => {
    if (!canManageRoles || savingRoles) return;
    setSavingRoles(true);
    try {
      await onSaveRoles({
        roleAssignments: draftAssignments,
        notifyEnabled: draftNotifyEnabled,
      });
    } finally {
      setSavingRoles(false);
    }
  };

  const [campName, setCampName] = useState("");
  const [campDesc, setCampDesc] = useState("");
  const [campStart, setCampStart] = useState("");
  const [campEnd, setCampEnd] = useState("");
  const [campStatus, setCampStatus] = useState<CampaignStatus>("Rencana");

  const handleAddPillar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPillarName.trim()) return;
    const id = newPillarName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const next: ContentPillar[] = [
      ...settings.contentPillars,
      { id: `${id}-${Date.now()}`, name: newPillarName.trim(), color: newPillarColor },
    ];
    await onSavePillars(next);
    setNewPillarName("");
  };

  const handleToggleArchivePillar = async (id: string) => {
    const next = settings.contentPillars.map((p) =>
      p.id === id ? { ...p, archived: !p.archived } : p
    );
    await onSavePillars(next);
  };

  const handleAddCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    await onCreateCampaign({
      name: campName.trim(),
      description: campDesc.trim(),
      startDate: campStart,
      endDate: campEnd,
      status: campStatus,
      createdBy: currentUserName,
      updatedBy: currentUserName,
    });
    setCampName("");
    setCampDesc("");
    setCampStart("");
    setCampEnd("");
    setCampStatus("Rencana");
  };

  return (
    <div className="space-y-6">
      {/* Otak Brand & AI Tanabrew (Baca: seluruh tim Studio; Edit: khusus Developer) */}
      {onSaveAiBrain && (
        <StudioAiBrainCard
          aiBrain={aiBrain}
          canManageAiBrain={canManageAiBrain}
          onSaveAiBrain={onSaveAiBrain}
        />
      )}

      {/* Tim & Role Studio (Opsi 1: Developer mengatur peran & notifikasi estafet; seluruh tim tetap bebas eksekusi) */}
      <section className="ts-card p-5 space-y-4" aria-label="Tim dan Role Studio">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Users size={16} strokeWidth={2.5} className="text-[#0B4F19]" aria-hidden="true" />
              <h2 className="text-lg font-black text-[#161614]">Tim &amp; Role Studio</h2>
              <span className="ts-tag bg-[#C8E6C3] text-[#161614]">Notif Estafet</span>
            </div>
            <p className="text-xs font-medium text-[#52524C] mt-1">
              {canManageRoles
                ? "Tentukan peran tiap anggota (boleh rangkap) untuk auto-isi petugas & notifikasi push estafet. Semua anggota aktif tetap bebas mengerjakan seluruh tahap konten."
                : "Pembagian peran tim diatur oleh Developer untuk pembagian tugas & notifikasi estafet. Semua anggota aktif tetap bebas mengerjakan seluruh tahap konten."}
            </p>
          </div>

          {canManageRoles ? (
            <button
              type="button"
              onClick={() => setDraftNotifyEnabled((prev) => !prev)}
              aria-pressed={draftNotifyEnabled}
              className={`ts-btn min-h-[44px] px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                draftNotifyEnabled ? "bg-[#C8E6C3] text-[#161614]" : "bg-[#E2DFD7] text-[#52524C]"
              }`}
            >
              {draftNotifyEnabled ? (
                <Bell size={14} strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <BellOff size={14} strokeWidth={2.4} aria-hidden="true" />
              )}
              <span>Notif Estafet: {draftNotifyEnabled ? "ON" : "OFF"}</span>
            </button>
          ) : (
            <span
              className={`ts-tag self-start shrink-0 ${
                draftNotifyEnabled ? "bg-[#C8E6C3] text-[#161614]" : "bg-[#E2DFD7] text-[#52524C]"
              }`}
            >
              Notif Estafet: {draftNotifyEnabled ? "Aktif" : "Nonaktif"}
            </span>
          )}
        </div>

        {/* Legenda singkat 5 peran */}
        <div className="flex flex-wrap gap-1.5">
          {STUDIO_ROLE_ORDER.map((rk) => (
            <span
              key={rk}
              style={{ backgroundColor: STUDIO_ROLE_META[rk].bg }}
              className="ts-tag text-[#161614]"
              title={STUDIO_ROLE_META[rk].shortDesc}
            >
              {STUDIO_ROLE_META[rk].label}
            </span>
          ))}
        </div>

        {roleMemberRows.length === 0 ? (
          <p className="text-xs font-medium text-[#52524C] bg-[#F6F3EB] border border-[#161614]/20 px-3 py-3 rounded-[4px]">
            Belum ada peran Studio yang ditetapkan. Developer dapat menambahkan peran untuk tiap anggota tim di sini.
          </p>
        ) : (
          <div className="space-y-2.5">
            {roleMemberRows
              .filter((row) => canManageRoles || (draftAssignments[row.uid]?.roles?.length || 0) > 0)
              .map((row) => {
                const assignedRoles = draftAssignments[row.uid]?.roles || [];
                return (
                  <div
                    key={row.uid}
                    className="ts-card-flat p-3 bg-[#FFFFFF] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-[#161614] truncate">
                        {row.name}
                      </p>
                      <p className="text-[11px] font-medium text-[#52524C] truncate">
                        {row.email || "Tim Tanabrew"}
                        {assignedRoles.length === 0 && canManageRoles
                          ? " · Tanpa peran Studio (tidak menerima notif konten)"
                          : ""}
                      </p>
                    </div>

                    {canManageRoles ? (
                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        role="group"
                        aria-label={`Pilih role Studio untuk ${row.name}`}
                      >
                        {STUDIO_ROLE_ORDER.map((rk) => {
                          const active = assignedRoles.includes(rk);
                          return (
                            <button
                              key={rk}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleMemberRole(row.uid, row.name, rk)}
                              style={{
                                backgroundColor: active ? STUDIO_ROLE_META[rk].bg : "#F6F3EB",
                              }}
                              className={`ts-btn min-h-[38px] px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                                active ? "ts-btn-active text-[#161614]" : "text-[#52524C]"
                              }`}
                            >
                              {active && <Check size={12} strokeWidth={2.8} aria-hidden="true" />}
                              <span>{STUDIO_ROLE_META[rk].label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {assignedRoles.map((rk) => (
                          <span
                            key={rk}
                            style={{ backgroundColor: STUDIO_ROLE_META[rk].bg }}
                            className="ts-tag text-[#161614]"
                          >
                            {STUDIO_ROLE_META[rk].label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

            {!canManageRoles &&
              roleMemberRows.every((row) => (draftAssignments[row.uid]?.roles?.length || 0) === 0) && (
                <p className="text-xs font-medium text-[#52524C] bg-[#F6F3EB] border border-[#161614]/20 px-3 py-3 rounded-[4px]">
                  Belum ada anggota yang diberi peran Studio oleh Developer.
                </p>
              )}
          </div>
        )}

        {canManageRoles && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#161614]/15">
            <p className="text-[11px] font-medium text-[#52524C] inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#0B4F19] shrink-0" aria-hidden="true" />
              <span>Hanya Developer yang dapat menyimpan perubahan Role Studio.</span>
            </p>
            <button
              type="button"
              disabled={savingRoles}
              onClick={() => void handleSaveRoleConfig()}
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>{savingRoles ? "Menyimpan..." : "Simpan Role Tim"}</span>
            </button>
          </div>
        )}
      </section>

      {/* Content Pillars */}
      <section className="ts-card p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#161614]">Content Pillars</h2>
          <p className="text-xs font-medium text-[#52524C] mt-0.5">
            Kategori ini langsung dipakai di Bank Ide, Produksi, Kalender, dan Performa.
          </p>
        </div>

        {canManagePillars ? (
          <form onSubmit={handleAddPillar} className="flex flex-col sm:flex-row gap-2">
            <input
              aria-label="Nama kategori pilar baru"
              className="ts-input flex-1"
              placeholder="Tambah kategori baru..."
              value={newPillarName}
              onChange={(e) => setNewPillarName(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilih warna kategori">
              {PILLAR_COLORS.map((c) => {
                const selected = newPillarColor === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={`Pilih warna ${c.name}`}
                    aria-pressed={selected}
                    onClick={() => setNewPillarColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`h-11 w-11 rounded-[4px] border-2 border-[#161614] cursor-pointer inline-flex items-center justify-center ${
                      selected ? "ring-2 ring-[#0B4F19] ring-offset-1" : ""
                    }`}
                  >
                    {selected && (
                      <span className="h-2.5 w-2.5 rounded-full bg-[#161614]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="submit"
              className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </form>
        ) : (
          <p className="text-[11px] font-medium text-[#52524C] bg-[#F6F3EB] border border-[#161614]/20 px-3 py-2 rounded-[4px]">
            Daftar kategori ini dikelola oleh Owner dan Developer.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {settings.contentPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="ts-card-flat p-3 flex items-center justify-between gap-2"
              style={{ backgroundColor: pillar.archived ? "#E2DFD7" : pillar.color }}
            >
              <span className={`text-xs font-black ${pillar.archived ? "line-through opacity-70" : ""}`}>
                {pillar.name}
              </span>
              {canManagePillars && (
                <button
                  type="button"
                  onClick={() => void handleToggleArchivePillar(pillar.id)}
                  className="ts-btn min-h-[36px] px-2.5 text-xs bg-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Archive size={12} aria-hidden="true" />
                  <span>{pillar.archived ? "Aktifkan" : "Arsip"}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Campaign Management */}
      <section className="ts-card p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#161614]">Kampanye Konten</h2>
          <p className="text-xs font-medium text-[#52524C] mt-0.5">
            Kelompokkan beberapa konten ke dalam satu kampanye.
          </p>
        </div>

        <form onSubmit={handleAddCampaign} className="border-t-2 border-[#161614]/15 pt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              aria-label="Nama kampanye"
              className="ts-input"
              placeholder="Nama kampanye (contoh: Rilis Gayo Wine)"
              value={campName}
              onChange={(e) => setCampName(e.target.value)}
              required
            />
            <select
              aria-label="Status kampanye"
              className="ts-input"
              value={campStatus}
              onChange={(e) => setCampStatus(e.target.value as CampaignStatus)}
            >
              <option value="Rencana">Rencana</option>
              <option value="Berjalan">Berjalan</option>
              <option value="Selesai">Selesai</option>
              <option value="Arsip">Arsip</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] font-black">
              <span>Tanggal Mulai</span>
              <input type="date" className="ts-input" value={campStart} onChange={(e) => setCampStart(e.target.value)} />
            </label>
            <label className="space-y-1 text-[11px] font-black">
              <span>Tanggal Selesai</span>
              <input type="date" className="ts-input" value={campEnd} onChange={(e) => setCampEnd(e.target.value)} />
            </label>
          </div>
          <textarea
            aria-label="Deskripsi singkat kampanye"
            rows={2}
            className="ts-input"
            placeholder="Deskripsi singkat kampanye..."
            value={campDesc}
            onChange={(e) => setCampDesc(e.target.value)}
          />
          <button
            type="submit"
            className="ts-btn ts-btn-primary min-h-[44px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Simpan Kampanye</span>
          </button>
        </form>

        {campaigns.length === 0 ? (
          <p className="text-xs font-semibold text-[#52524C]">Belum ada kampanye.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {campaigns.map((camp) => {
              const linked = contents.filter((c) => c.campaignId === camp.id);
              return (
                <article key={camp.id} className="ts-card-flat p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="ts-tag bg-[#F6D658]">{camp.status}</span>
                      <h3 className="text-base font-black text-[#161614] mt-1.5">{camp.name}</h3>
                    </div>
                    <HoldToConfirmButton
                      compact
                      label="Hapus"
                      holdingLabel="Tahan..."
                      ariaLabel={`Tahan hapus kampanye ${camp.name}`}
                      icon={<Trash2 size={12} aria-hidden="true" />}
                      onConfirm={() => onDeleteCampaign(camp)}
                    />
                  </div>
                  {camp.description && (
                    <p className="text-xs text-[#42423D]">{camp.description}</p>
                  )}
                  <p className="text-[11px] font-bold text-[#52524C]">
                    {camp.startDate || "-"} s/d {camp.endDate || "-"} · {linked.length} konten
                  </p>
                  {linked.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {linked.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onOpenContent(c.id)}
                          className="ts-btn min-h-[36px] px-2.5 text-xs bg-[#F6F3EB] hover:bg-[#D4E8CE] cursor-pointer"
                        >
                          {c.title}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Status Integrasi Media Sosial (Live dari /api/meta-sync) */}
      <section className="ts-card p-5 space-y-3.5 bg-[#FBF9F4]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black text-[#161614]">Integrasi Media Sosial (Live API)</h2>
          <div className="flex flex-wrap items-center gap-2">
            {onChangePostLimit && (
              <button
                type="button"
                onClick={() => onChangePostLimit(postLimit === 12 ? 24 : 12)}
                className="ts-btn min-h-[40px] px-3 bg-[#F6D658] text-xs cursor-pointer"
              >
                Muat: {postLimit} Post
              </button>
            )}
            {canManageTokens && onRefreshTokens && (
              <button
                type="button"
                disabled={refreshingTokens}
                onClick={() => void onRefreshTokens()}
                className="ts-btn min-h-[40px] px-3 bg-[#C8E6C3] text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <KeyRound
                  size={13}
                  className={refreshingTokens ? "animate-pulse" : ""}
                  aria-hidden="true"
                />
                <span>{refreshingTokens ? "Mengecek Token..." : "Cek & Refresh Token"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefreshMeta}
              className="ts-btn min-h-[40px] px-3 bg-[#FFFFFF] text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={
                  metaLive.loading || threadsLive.loading || tiktokLive.loading
                    ? "animate-spin"
                    : ""
                }
                aria-hidden="true"
              />
              <span>Cek Semua</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Instagram */}
          {(() => {
            const badge = renderTokenBadgeStyle(metaLive.tokenHealth);
            const expStr = formatExpiryDate(metaLive.tokenHealth?.expiresAt);
            return (
              <div className="ts-card-flat p-3.5 bg-[#FFFFFF] space-y-2 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-black text-[#161614]">Instagram API</span>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="ts-tag"
                        style={{ backgroundColor: metaLive.connected ? "#C8E6C3" : "#E2DFD7" }}
                      >
                        {metaLive.connected
                          ? `@${metaLive.account?.username || "instagram"}`
                          : "Belum Terhubung"}
                      </span>
                      <span className="ts-tag" style={{ backgroundColor: badge.bg }}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#42423D] leading-relaxed">
                    {metaLive.connected && metaLive.account
                      ? `${metaLive.account.followersCount.toLocaleString("id-ID")} pengikut · ${metaLive.account.mediaCount} postingan live.`
                      : "Atur META_IG_ACCESS_TOKEN dan META_IG_USER_ID di Vercel Environment Variables."}
                  </p>
                  {metaLive.error && !metaLive.loading && (
                    <p
                      role="alert"
                      className="rounded-[3px] border border-[#161614] bg-[#F3C1C1] px-2.5 py-1.5 text-[11px] font-bold text-[#161614]"
                    >
                      Error koneksi: {metaLive.error}
                    </p>
                  )}
                </div>
                {metaLive.tokenHealth && (
                  <p className="text-[11px] font-semibold text-[#52524C] border-t border-[#161614]/15 pt-2 leading-snug">
                    {metaLive.tokenHealth.note}
                    {expStr && !metaLive.tokenHealth.neverExpires
                      ? ` (${metaLive.tokenHealth.expiresEstimated ? "Est. " : ""}hingga ${expStr})`
                      : ""}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Threads */}
          {(() => {
            const badge = renderTokenBadgeStyle(threadsLive.tokenHealth);
            const expStr = formatExpiryDate(threadsLive.tokenHealth?.expiresAt);
            return (
              <div className="ts-card-flat p-3.5 bg-[#FFFFFF] space-y-2 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-black text-[#161614]">Threads API</span>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="ts-tag"
                        style={{ backgroundColor: threadsLive.connected ? "#D4C6FA" : "#E2DFD7" }}
                      >
                        {threadsLive.connected
                          ? `@${threadsLive.account?.username || "threads"}`
                          : "Belum Terhubung"}
                      </span>
                      <span className="ts-tag" style={{ backgroundColor: badge.bg }}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#42423D] leading-relaxed">
                    {threadsLive.connected && threadsLive.account
                      ? `${threadsLive.account.followersCount.toLocaleString("id-ID")} pengikut · ${threadsLive.posts.length} utas live.`
                      : "Atur META_THREADS_ACCESS_TOKEN dan META_THREADS_USER_ID di Vercel Environment Variables."}
                  </p>
                  {threadsLive.error && !threadsLive.loading && (
                    <p
                      role="alert"
                      className="rounded-[3px] border border-[#161614] bg-[#F3C1C1] px-2.5 py-1.5 text-[11px] font-bold text-[#161614]"
                    >
                      Error koneksi: {threadsLive.error}
                    </p>
                  )}
                </div>
                {threadsLive.tokenHealth && (
                  <p className="text-[11px] font-semibold text-[#52524C] border-t border-[#161614]/15 pt-2 leading-snug">
                    {threadsLive.tokenHealth.note}
                    {expStr
                      ? ` (${threadsLive.tokenHealth.expiresEstimated ? "Est. " : ""}hingga ${expStr})`
                      : ""}
                  </p>
                )}
              </div>
            );
          })()}

          {/* TikTok */}
          {(() => {
            const badge = renderTokenBadgeStyle(tiktokLive.tokenHealth);
            const expStr = formatExpiryDate(tiktokLive.tokenHealth?.expiresAt);
            return (
              <div className="ts-card-flat p-3.5 bg-[#FFFFFF] space-y-2 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-black text-[#161614]">TikTok API</span>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="ts-tag"
                        style={{ backgroundColor: tiktokLive.connected ? "#A5E8F5" : "#E2DFD7" }}
                      >
                        {tiktokLive.connected
                          ? `@${tiktokLive.account?.username || "tiktok"}`
                          : "Belum Terhubung"}
                      </span>
                      <span className="ts-tag" style={{ backgroundColor: badge.bg }}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#42423D] leading-relaxed">
                    {tiktokLive.connected && tiktokLive.account
                      ? `${tiktokLive.account.followersCount.toLocaleString("id-ID")} pengikut · ${tiktokLive.account.mediaCount} video · ${(tiktokLive.account.totalLikes || 0).toLocaleString("id-ID")} likes.`
                      : "Hubungkan akun TikTok @tanabrew.tm dalam 1 klik untuk menarik data video, views, likes, komentar, dan shares secara otomatis."}
                  </p>
                  {tiktokLive.error && !tiktokLive.loading && (
                    <p
                      role="alert"
                      className="rounded-[3px] border border-[#161614] bg-[#F3C1C1] px-2.5 py-1.5 text-[11px] font-bold text-[#161614]"
                    >
                      Error koneksi: {tiktokLive.error}
                    </p>
                  )}
                </div>
                <div className="space-y-2 border-t border-[#161614]/15 pt-2">
                  {tiktokLive.tokenHealth && (
                    <p className="text-[11px] font-semibold text-[#52524C] leading-snug">
                      {tiktokLive.tokenHealth.note}
                      {expStr ? ` (hingga ${expStr})` : ""}
                    </p>
                  )}
                  {tiktokLive.authUrl && (
                    <a
                      href={tiktokLive.authUrl}
                      className={`ts-btn min-h-[44px] px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        tiktokLive.connected ? "bg-[#F6F3EB]" : "bg-[#A5E8F5]"
                      }`}
                    >
                      <ExternalLink size={13} aria-hidden="true" />
                      <span>{tiktokLive.connected ? "Perbarui Koneksi" : "Hubungkan TikTok"}</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </section>
    </div>
  );
};
