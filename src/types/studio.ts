export type StudioSection =
  | "dashboard"
  | "content"
  | "performance"
  | "settings";

export type StudioPlatform = "instagram" | "tiktok" | "threads" | "facebook";

export type StudioFunnel = "engagement" | "authority" | "sales";

export interface StudioWeeklyTarget {
  engagement: number;
  authority: number;
  sales: number;
}

export interface StudioAiBrainConfig {
  brandIdentity: string;
  targetAudience: string;
  forbiddenPhrases: string[];
  styleExamples: string;
  weeklyTarget: StudioWeeklyTarget;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface StudioPostNote {
  id: string;
  platform: StudioPlatform;
  funnelOverride?: StudioFunnel | "";
  learningNote: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type StudioRoleKey = "lead" | "planner" | "creator" | "editor" | "publisher";

export interface StudioRoleEntry {
  name: string;
  roles: StudioRoleKey[];
}

export interface StudioRolesConfig {
  roleAssignments: Record<string, StudioRoleEntry>;
  notifyEnabled: boolean;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type IdeaPlannerStatus = "Plan" | "Progres" | "Upload";

export type IdeaStatus =
  | IdeaPlannerStatus
  | "Baru"
  | "Pilihan"
  | "Direncanakan"
  | "Arsip";

export const normalizeIdeaPlannerStatus = (status?: string): IdeaPlannerStatus => {
  if (status === "Upload" || status === "Arsip") return "Upload";
  if (status === "Progres") return "Progres";
  return "Plan";
};

export type ContentStatus =
  | "Ide"
  | "Direncanakan"
  | "Produksi"
  | "Editing"
  | "Siap Tayang"
  | "Terjadwal"
  | "Tayang"
  | "Ditunda"
  | "Batal";

export type PriorityLevel = "Rendah" | "Sedang" | "Tinggi";

export type CampaignStatus = "Rencana" | "Berjalan" | "Selesai" | "Arsip";

export interface ContentPillar {
  id: string;
  name: string;
  color: string;
  archived?: boolean;
}

export interface StudioMetaIntegration {
  status: "belum_terhubung";
  note: string;
}

export interface StudioSettings {
  id: "workspace";
  contentPillars: ContentPillar[];
  metaIntegration: StudioMetaIntegration;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface StudioMember {
  uid: string;
  name: string;
  email: string;
  role: string;
  photo_url?: string;
}

export interface StudioIdea {
  id: string;
  title: string;
  description: string;
  uploadDate?: string; // YYYY-MM-DD (terkoneksi langsung ke Kalender Bank Ide)
  pillarId: string;
  pillarName: string;
  funnel?: StudioFunnel;
  mainIdea: string;
  referenceNote?: string;
  referenceImageUrl?: string;
  referenceLinks: string[];
  platforms: StudioPlatform[];
  formats: string[];
  priority: PriorityLevel;
  proposedByUid: string;
  proposedByName: string;
  status: IdeaStatus;
  convertedContentId?: string;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface StudioCampaign {
  id: string;
  name: string;
  description: string;
  coverUrl?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: CampaignStatus;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface StudioChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface StudioTeamAssignment {
  plannerUid: string;
  plannerName: string;
  creatorUid: string;
  creatorName: string;
  editorUid: string;
  editorName: string;
  publisherUid: string;
  publisherName: string;
}

export interface StudioCreativeBrief {
  mainIdea: string;
  keyMessage: string;
  contentAngle: string;
  targetDuration?: string;
  hook: string;
  tension?: string;
  payoff?: string;
  storyline: string;
  visualDirection: string;
  callToAction: string;
  referenceLinks: string[];
  notes: string;
}

export interface StudioContent {
  id: string;
  title: string;
  description: string;
  campaignId: string;
  campaignName: string;
  pillarId: string;
  pillarName: string;
  funnel?: StudioFunnel;
  objective: string;
  targetAudience: string;
  priority: PriorityLevel;
  status: ContentStatus;
  productionDeadline: string; // YYYY-MM-DD atau ""
  thumbnailUrl?: string;
  sourceIdeaId?: string;
  brief: StudioCreativeBrief;
  assignment: StudioTeamAssignment;
  checklist: StudioChecklistItem[];
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface ContentVariant {
  id: string;
  contentId: string;
  contentTitle: string;
  platform: StudioPlatform;
  format: string;
  caption: string;
  hashtags: string;
  cta: string;
  relatedLink: string;
  publishNotes: string;
  finalAssetLink: string;
  publishingDate: string; // YYYY-MM-DD atau ""
  publishingTime: string; // HH:mm atau ""
  status: ContentStatus;
  publishedUrl: string;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface ContentAssetLink {
  id: string;
  contentId: string;
  label: string;
  url: string;
  assetType: "Gambar" | "Video" | "Audio" | "Dokumen" | "Canva / Desain";
  stage: "Draft" | "Final";
  note: string;
  addedByUid: string;
  addedByName: string;
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface ContentComment {
  id: string;
  contentId: string;
  contentTitle: string;
  body: string;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
  createdBy: string;
}

export interface ContentActivityLog {
  id: string;
  contentId?: string;
  contentTitle?: string;
  action: string;
  detail: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface ContentPerformance {
  id: string;
  variantId: string;
  contentId: string;
  contentTitle: string;
  platform: StudioPlatform;
  format: string;
  pillarId: string;
  pillarName: string;
  campaignId: string;
  campaignName: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagementRate: number | null; // null bila reach <= 0
  publishedUrl: string;
  recordedAt: string; // YYYY-MM-DD
  createdAt?: unknown;
  createdBy: string;
  updatedAt?: unknown;
  updatedBy: string;
}

export const DEFAULT_CONTENT_PILLARS: ContentPillar[] = [
  { id: "coffee-education", name: "Coffee Education", color: "#D4E8CE" },
  { id: "behind-the-scenes", name: "Behind The Scenes", color: "#F6D658" },
  { id: "product-showcase", name: "Product Showcase", color: "#A5E8F5" },
  { id: "community-story", name: "Community & Story", color: "#F4B6C2" },
  { id: "campaign-promotion", name: "Campaign & Promotion", color: "#D4C6FA" },
];

export const DEFAULT_CHECKLIST_LABELS: string[] = [
  "Brief selesai",
  "Naskah atau poin selesai",
  "Referensi terkumpul",
  "Foto atau video diambil",
  "Bahan mentah terkumpul",
  "Proses edit selesai",
  "Caption selesai",
  "Hashtag siap",
  "Link aset final tersedia",
  "Siap tayang",
];

export const CONTENT_STATUS_ORDER: ContentStatus[] = [
  "Ide",
  "Terjadwal",
  "Produksi",
  "Editing",
  "Siap Tayang",
  "Tayang",
  "Ditunda",
  "Batal",
];

export const IDEA_PLANNER_STATUS_ORDER: IdeaPlannerStatus[] = [
  "Plan",
  "Progres",
  "Upload",
];

export const IDEA_STATUS_ORDER: IdeaStatus[] = [
  "Plan",
  "Progres",
  "Upload",
];

export const PLATFORM_FORMATS: Record<StudioPlatform, string[]> = {
  instagram: ["Reels", "Carousel", "Feed Foto", "Story", "Live"],
  tiktok: ["Video Pendek", "Slide Foto", "Live", "Duet / Stitch"],
  threads: ["Utas Teks", "Foto + Teks", "Video + Teks", "Polling"],
  facebook: ["Post Foto", "Reels", "Video", "Album", "Live"],
};

export const PLATFORM_META: Record<
  StudioPlatform,
  { label: string; short: string; bg: string; soft: string; charLimit: number }
> = {
  instagram: { label: "Instagram", short: "IG", bg: "#F4B6C2", soft: "#FCE8EC", charLimit: 2200 },
  tiktok: { label: "TikTok", short: "TT", bg: "#A5E8F5", soft: "#E4F8FC", charLimit: 4000 },
  threads: { label: "Threads", short: "TH", bg: "#D4C6FA", soft: "#F0EBFE", charLimit: 500 },
  facebook: { label: "Facebook", short: "FB", bg: "#B7D3F2", soft: "#E8F2FC", charLimit: 5000 },
};

export const EMPTY_ASSIGNMENT: StudioTeamAssignment = {
  plannerUid: "",
  plannerName: "",
  creatorUid: "",
  creatorName: "",
  editorUid: "",
  editorName: "",
  publisherUid: "",
  publisherName: "",
};

export const EMPTY_STUDIO_ROLES_CONFIG: StudioRolesConfig = {
  roleAssignments: {},
  notifyEnabled: true,
};

export const STUDIO_ROLE_ORDER: StudioRoleKey[] = [
  "lead",
  "planner",
  "creator",
  "editor",
  "publisher",
];

export const STUDIO_ROLE_META: Record<
  StudioRoleKey,
  { label: string; shortDesc: string; bg: string }
> = {
  lead: {
    label: "Lead / Approval",
    shortDesc: "Tinjau akhir & ACC sebelum tayang",
    bg: "#F6D658",
  },
  planner: {
    label: "Planner",
    shortDesc: "Bank Ide, kalender & brief awal",
    bg: "#D4C6FA",
  },
  creator: {
    label: "Creator",
    shortDesc: "Produksi & ambil foto/video",
    bg: "#A5E8F5",
  },
  editor: {
    label: "Editor",
    shortDesc: "Editing video, desain & polesan akhir",
    bg: "#F9D5A7",
  },
  publisher: {
    label: "Publisher",
    shortDesc: "Jadwalkan & upload ke sosmed",
    bg: "#C8E6C3",
  },
};

export const EMPTY_BRIEF: StudioCreativeBrief = {
  mainIdea: "",
  keyMessage: "",
  contentAngle: "",
  targetDuration: "",
  hook: "",
  tension: "",
  payoff: "",
  storyline: "",
  visualDirection: "",
  callToAction: "",
  referenceLinks: [],
  notes: "",
};

export const STUDIO_FUNNEL_ORDER: StudioFunnel[] = [
  "engagement",
  "authority",
  "sales",
];

export const STUDIO_FUNNEL_META: Record<
  StudioFunnel,
  { label: string; fullLabel: string; shortDesc: string; bg: string; soft: string }
> = {
  engagement: {
    label: "Jangkauan",
    fullLabel: "Jangkauan (Engagement)",
    shortDesc: "Cari views, obrolan & interaksi",
    bg: "#A5E8F5",
    soft: "#E4F8FC",
  },
  authority: {
    label: "Kepercayaan",
    fullLabel: "Kepercayaan (Authority)",
    shortDesc: "Edukasi, bukti kualitas & save",
    bg: "#F6D658",
    soft: "#FEF8DC",
  },
  sales: {
    label: "Jualan",
    fullLabel: "Jualan (Sales)",
    shortDesc: "Arahkan ke order, WA & promo",
    bg: "#F4B6C2",
    soft: "#FCE8EC",
  },
};

export const DEFAULT_STUDIO_AI_BRAIN: StudioAiBrainConfig = {
  brandIdentity:
    "Roastery kopi spesialti Jogja & Lombok. Ngobrol santai, spesifik soal proses sangrai, profil rasa, dan keseharian bar, tidak pakai bahasa iklan kaku.",
  targetAudience:
    "B2B: Pemilik kafe & head bar yang butuh pasokan biji konsisten dan harga masuk akal. B2C: Penikmat kopi & home brewer yang ingin seduh enak tanpa bingung teknis.",
  forbiddenPhrases: [
    "Tahukah kamu",
    "Pernahkah kamu",
    "Di balik secangkir",
    "Yuk, simak",
    "Bukan sekadar",
    "Hadirkan pengalaman",
    "Temukan sensasi",
    "Jangan lewatkan",
  ],
  styleExamples:
    '"Ternyata beda metode pengolahan, bisa beda juga pengalaman rasanya..." / "Siapapun kasitau dong coffeeshop di Jogja yang nyaman buat rapat"',
  weeklyTarget: {
    engagement: 2,
    authority: 2,
    sales: 1,
  },
};
