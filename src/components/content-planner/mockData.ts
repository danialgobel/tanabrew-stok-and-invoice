export type SocialPlatform = "all" | "instagram" | "tiktok" | "threads";
export type PlatformKey = Exclude<SocialPlatform, "all">;
export type PlannerSection = "overview" | "instagram" | "tiktok" | "threads" | "calendar" | "ideas";
export type ContentStatus = "IDE" | "REKAM" | "EDIT" | "SIAP UPLOAD" | "TAYANG";

export const PIPELINE_ORDER: ContentStatus[] = [
  "IDE",
  "REKAM",
  "EDIT",
  "SIAP UPLOAD",
  "TAYANG",
];

export const PLATFORM_FORMATS: Record<PlatformKey, string[]> = {
  instagram: ["Reels", "Feed / Post", "Carousel", "Story", "Live"],
  tiktok: ["Video Pendek", "Photo Mode / Slide", "Live", "Stitch / Duet"],
  threads: ["Utas / Teks", "Foto + Teks", "Video + Teks", "Polling"],
};

export const nextPipelineStatus = (current: ContentStatus): ContentStatus => {
  const idx = PIPELINE_ORDER.indexOf(current);
  return PIPELINE_ORDER[(idx + 1) % PIPELINE_ORDER.length];
};

export interface PlatformNumericMetrics {
  followers: number;
  followersDelta: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  weeklyBars: { day: string; value: number }[];
}

export interface PlatformTarget {
  targetFollowers: number;
  targetViews: number;
  targetPosts: number;
}

export type MonthlyTargets = Record<PlatformKey, PlatformTarget>;

export interface ContentScheduleItem {
  id: string;
  month: string; // YYYY-MM
  platform: PlatformKey;
  title: string;
  format: string;
  date: string;
  status: ContentStatus;
  caption?: string;
  views?: number;
}

export interface IdeaItem {
  id: string;
  tag: string;
  title: string;
  platform: PlatformKey;
  caption: string;
}

export interface PlannerMonthData {
  label: string;
  shortLabel: string;
  metrics: Record<PlatformKey, PlatformNumericMetrics>;
  targets: MonthlyTargets;
}

export const PLATFORM_META: Record<
  PlatformKey,
  { short: string; label: string; handle: string; bg: string; soft: string }
> = {
  instagram: {
    short: "IG",
    label: "Instagram",
    handle: "@tanabrew.id",
    bg: "#F9A8D4",
    soft: "#FCE7F3",
  },
  tiktok: {
    short: "TT",
    label: "TikTok",
    handle: "@tanabrew.roastery",
    bg: "#67E8F9",
    soft: "#CFFAFE",
  },
  threads: {
    short: "TH",
    label: "Threads",
    handle: "@tanabrew.id",
    bg: "#C4B5FD",
    soft: "#EDE9FE",
  },
};

export const MONTH_KEYS = ["2026-11", "2026-12", "2027-01"] as const;
export type MonthKey = (typeof MONTH_KEYS)[number];

export const INITIAL_MONTHS: Record<MonthKey, PlannerMonthData> = {
  "2026-11": {
    label: "November 2026",
    shortLabel: "NOV 2026",
    targets: {
      instagram: { targetFollowers: 12000, targetViews: 120000, targetPosts: 6 },
      tiktok: { targetFollowers: 8500, targetViews: 70000, targetPosts: 4 },
      threads: { targetFollowers: 2000, targetViews: 10000, targetPosts: 2 },
    },
    metrics: {
      instagram: {
        followers: 11840,
        followersDelta: 420,
        views: 120800,
        likes: 9820,
        comments: 690,
        shares: 480,
        saves: 620,
        weeklyBars: [
          { day: "Sen", value: 48 },
          { day: "Sel", value: 65 },
          { day: "Rab", value: 52 },
          { day: "Kam", value: 78 },
          { day: "Jum", value: 70 },
          { day: "Sab", value: 84 },
          { day: "Min", value: 59 },
        ],
      },
      tiktok: {
        followers: 8510,
        followersDelta: 310,
        views: 71100,
        likes: 5490,
        comments: 405,
        shares: 390,
        saves: 340,
        weeklyBars: [
          { day: "Sen", value: 40 },
          { day: "Sel", value: 62 },
          { day: "Rab", value: 76 },
          { day: "Kam", value: 58 },
          { day: "Jum", value: 66 },
          { day: "Sab", value: 71 },
          { day: "Min", value: 49 },
        ],
      },
      threads: {
        followers: 2150,
        followersDelta: 125,
        views: 12400,
        likes: 1050,
        comments: 168,
        shares: 72,
        saves: 54,
        weeklyBars: [
          { day: "Sen", value: 32 },
          { day: "Sel", value: 46 },
          { day: "Rab", value: 58 },
          { day: "Kam", value: 41 },
          { day: "Jum", value: 69 },
          { day: "Sab", value: 52 },
          { day: "Min", value: 60 },
        ],
      },
    },
  },
  "2026-12": {
    label: "Desember 2026",
    shortLabel: "DES 2026",
    targets: {
      instagram: { targetFollowers: 13000, targetViews: 160000, targetPosts: 4 },
      tiktok: { targetFollowers: 9500, targetViews: 110000, targetPosts: 3 },
      threads: { targetFollowers: 2500, targetViews: 30000, targetPosts: 2 },
    },
    metrics: {
      instagram: {
        followers: 12480,
        followersDelta: 640,
        views: 142500,
        likes: 11240,
        comments: 845,
        shares: 590,
        saves: 730,
        weeklyBars: [
          { day: "Sen", value: 62 },
          { day: "Sel", value: 78 },
          { day: "Rab", value: 54 },
          { day: "Kam", value: 92 },
          { day: "Jum", value: 84 },
          { day: "Sab", value: 100 },
          { day: "Min", value: 71 },
        ],
      },
      tiktok: {
        followers: 8920,
        followersDelta: 410,
        views: 89600,
        likes: 6410,
        comments: 512,
        shares: 510,
        saves: 470,
        weeklyBars: [
          { day: "Sen", value: 45 },
          { day: "Sel", value: 88 },
          { day: "Rab", value: 96 },
          { day: "Kam", value: 64 },
          { day: "Jum", value: 73 },
          { day: "Sab", value: 81 },
          { day: "Min", value: 58 },
        ],
      },
      threads: {
        followers: 2340,
        followersDelta: 190,
        views: 16200,
        likes: 1270,
        comments: 214,
        shares: 95,
        saves: 70,
        weeklyBars: [
          { day: "Sen", value: 40 },
          { day: "Sel", value: 55 },
          { day: "Rab", value: 68 },
          { day: "Kam", value: 49 },
          { day: "Jum", value: 82 },
          { day: "Sab", value: 61 },
          { day: "Min", value: 75 },
        ],
      },
    },
  },
  "2027-01": {
    label: "Januari 2027",
    shortLabel: "JAN 2027",
    targets: {
      instagram: { targetFollowers: 14500, targetViews: 180000, targetPosts: 8 },
      tiktok: { targetFollowers: 10500, targetViews: 130000, targetPosts: 5 },
      threads: { targetFollowers: 3000, targetViews: 40000, targetPosts: 3 },
    },
    metrics: {
      instagram: {
        followers: 12480,
        followersDelta: 0,
        views: 18400,
        likes: 1320,
        comments: 92,
        shares: 64,
        saves: 88,
        weeklyBars: [
          { day: "Sen", value: 28 },
          { day: "Sel", value: 35 },
          { day: "Rab", value: 44 },
          { day: "Kam", value: 31 },
          { day: "Jum", value: 52 },
          { day: "Sab", value: 48 },
          { day: "Min", value: 36 },
        ],
      },
      tiktok: {
        followers: 8920,
        followersDelta: 0,
        views: 12500,
        likes: 940,
        comments: 61,
        shares: 45,
        saves: 52,
        weeklyBars: [
          { day: "Sen", value: 22 },
          { day: "Sel", value: 38 },
          { day: "Rab", value: 49 },
          { day: "Kam", value: 30 },
          { day: "Jum", value: 44 },
          { day: "Sab", value: 41 },
          { day: "Min", value: 29 },
        ],
      },
      threads: {
        followers: 2340,
        followersDelta: 0,
        views: 2100,
        likes: 195,
        comments: 28,
        shares: 12,
        saves: 9,
        weeklyBars: [
          { day: "Sen", value: 18 },
          { day: "Sel", value: 25 },
          { day: "Rab", value: 32 },
          { day: "Kam", value: 20 },
          { day: "Jum", value: 39 },
          { day: "Sab", value: 27 },
          { day: "Min", value: 24 },
        ],
      },
    },
  },
};

export const INITIAL_SCHEDULE: ContentScheduleItem[] = [
  {
    id: "sch-1",
    month: "2026-12",
    platform: "instagram",
    title: "Reels: Proses Roasting Gayo Wine",
    format: "Reels",
    date: "26 Des",
    status: "SIAP UPLOAD",
    caption: "Aroma Gayo Wine paling enak pas baru keluar cooling tray. Cek stok terbaru di Tanabrew!",
  },
  {
    id: "sch-2",
    month: "2026-12",
    platform: "tiktok",
    title: "POV Packing 20kg Order Kafe Jogja",
    format: "Video Pendek",
    date: "27 Des",
    status: "EDIT",
    caption: "Dari mesin roasting langsung meluncur ke kafe langganan di Jogja. #tanabrew #roastery",
  },
  {
    id: "sch-3",
    month: "2026-12",
    platform: "threads",
    title: "Diskusi: Rasio Seduh V60 Favorit?",
    format: "Utas / Teks",
    date: "27 Des",
    status: "REKAM",
    caption: "Tim 1:15 atau 1:16 nih buat pagi ini? Drop resep andalan lu di bawah!",
  },
  {
    id: "sch-4",
    month: "2026-12",
    platform: "instagram",
    title: "Carousel: Tips Simpan Biji Kopi",
    format: "Carousel",
    date: "24 Des",
    status: "TAYANG",
    views: 28400,
    caption: "Jangan taruh biji kopi di kulkas! Ini 3 cara simpel biar aroma tetap wangi lebih lama.",
  },
  {
    id: "sch-5",
    month: "2026-12",
    platform: "tiktok",
    title: "Suara Crack Pertama Mesin Roast",
    format: "Video Pendek",
    date: "23 Des",
    status: "TAYANG",
    views: 41200,
    caption: "ASMR kopi asli dari roastery Tanabrew. Dengerin sampai akhir!",
  },
  {
    id: "sch-6",
    month: "2026-12",
    platform: "threads",
    title: "Kenapa Rasa Espresso Bisa Pahit?",
    format: "Utas / Teks",
    date: "21 Des",
    status: "TAYANG",
    views: 6800,
    caption: "Sering banget bukan salah biji kopinya, tapi ukuran gilingan dan suhu air.",
  },
  {
    id: "sch-7",
    month: "2026-11",
    platform: "instagram",
    title: "Recap Event Cupping Jogja",
    format: "Reels",
    date: "18 Nov",
    status: "TAYANG",
    views: 31500,
  },
  {
    id: "sch-8",
    month: "2027-01",
    platform: "instagram",
    title: "Teaser Lineup Single Origin Januari",
    format: "Reels",
    date: "03 Jan",
    status: "IDE",
  },
];

export const INITIAL_IDEAS: IdeaItem[] = [
  {
    id: "id-1",
    tag: "EDUKASI",
    title: "3 kesalahan giling biji kopi untuk V60 di rumah",
    platform: "instagram",
    caption: "Kalau V60 lu rasanya hambar atau terlalu pahit, cek 3 kesalahan ukuran gilingan ini sebelum nyalahin bijinya. #tanabrew #v60",
  },
  {
    id: "id-2",
    tag: "BEHIND THE SCENES",
    title: "Unboxing karung green bean baru datang di roastery",
    platform: "tiktok",
    caption: "Karung baru mendarat di Tanabrew! Menurut kalian batch ini paling cocok buat filter atau espresso? #roastery #kopilokal",
  },
  {
    id: "id-3",
    tag: "DISKUSI",
    title: "Tim kopi susu gula aren atau Americano dingin pagi ini?",
    platform: "threads",
    caption: "Jujur aja, pagi ini yang bikin melek tim kopi susu gula aren atau Americano dingin tanpa gula?",
  },
];

export const fmtNum = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));

export const calcEngagement = (m: { views: number; likes: number; comments: number; shares: number; saves: number }) => {
  if (!m.views || m.views <= 0) return "0.0%";
  const rate = ((m.likes + m.comments + m.shares + m.saves) / m.views) * 100;
  return `${rate.toFixed(1)}%`;
};

export const calcDeltaPercent = (current: number, prev: number) => {
  if (!prev || prev <= 0) return "+0%";
  const pct = ((current - prev) / prev) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(0)}%`;
};

export const summarizeAllTargets = (targets: MonthlyTargets): PlatformTarget => ({
  targetFollowers: targets.instagram.targetFollowers + targets.tiktok.targetFollowers + targets.threads.targetFollowers,
  targetViews: targets.instagram.targetViews + targets.tiktok.targetViews + targets.threads.targetViews,
  targetPosts: targets.instagram.targetPosts + targets.tiktok.targetPosts + targets.threads.targetPosts,
});

export const summarizeAllMetrics = (metrics: Record<PlatformKey, PlatformNumericMetrics>): PlatformNumericMetrics => {
  const list = [metrics.instagram, metrics.tiktok, metrics.threads];
  const weeklyBars = metrics.instagram.weeklyBars.map((bar, idx) => ({
    day: bar.day,
    value: Math.round(
      ((metrics.instagram.weeklyBars[idx]?.value || 0) +
        (metrics.tiktok.weeklyBars[idx]?.value || 0) +
        (metrics.threads.weeklyBars[idx]?.value || 0)) /
        3
    ),
  }));
  return {
    followers: list.reduce((s, x) => s + x.followers, 0),
    followersDelta: list.reduce((s, x) => s + x.followersDelta, 0),
    views: list.reduce((s, x) => s + x.views, 0),
    likes: list.reduce((s, x) => s + x.likes, 0),
    comments: list.reduce((s, x) => s + x.comments, 0),
    shares: list.reduce((s, x) => s + x.shares, 0),
    saves: list.reduce((s, x) => s + x.saves, 0),
    weeklyBars,
  };
};

export const statusBadgeColor = (status: ContentStatus) => {
  switch (status) {
    case "TAYANG":
      return "#86EFAC";
    case "SIAP UPLOAD":
      return "#FDE047";
    case "EDIT":
      return "#67E8F9";
    case "REKAM":
      return "#F9A8D4";
    case "IDE":
    default:
      return "#C4B5FD";
  }
};

export const buildWaRecapText = (
  monthLabel: string,
  monthData: PlannerMonthData,
  publishedCounts: Record<PlatformKey, number>
) => {
  const all = summarizeAllMetrics(monthData.metrics);
  const allTarget = summarizeAllTargets(monthData.targets);
  const totalPublished = publishedCounts.instagram + publishedCounts.tiktok + publishedCounts.threads;
  const ig = monthData.metrics.instagram;
  const tt = monthData.metrics.tiktok;
  const th = monthData.metrics.threads;
  const lines = [
    `*Rekap Performa Sosmed Tanabrew: ${monthLabel}*`,
    `(Data preview / testing lokal)`,
    ``,
    `*Total Gabungan (IG + TikTok + Threads)*`,
    `• Followers: ${fmtNum(all.followers)} / ${fmtNum(allTarget.targetFollowers)} (+${fmtNum(all.followersDelta)} bln ini)`,
    `• Views: ${fmtNum(all.views)} / ${fmtNum(allTarget.targetViews)}`,
    `• Likes: ${fmtNum(all.likes)} | Komentar: ${fmtNum(all.comments)}`,
    `• Konten Tayang: ${totalPublished} / ${allTarget.targetPosts}`,
    `• Engagement Rate: ${calcEngagement(all)}`,
    ``,
    `*Rincian Per Platform*`,
    `• Instagram: ${fmtNum(ig.followers)}/${fmtNum(monthData.targets.instagram.targetFollowers)} followers | ${fmtNum(ig.views)} views | ${publishedCounts.instagram}/${monthData.targets.instagram.targetPosts} tayang`,
    `• TikTok: ${fmtNum(tt.followers)}/${fmtNum(monthData.targets.tiktok.targetFollowers)} followers | ${fmtNum(tt.views)} views | ${publishedCounts.tiktok}/${monthData.targets.tiktok.targetPosts} tayang`,
    `• Threads: ${fmtNum(th.followers)}/${fmtNum(monthData.targets.threads.targetFollowers)} followers | ${fmtNum(th.views)} views | ${publishedCounts.threads}/${monthData.targets.threads.targetPosts} tayang`,
  ];
  return lines.join("\n");
};
