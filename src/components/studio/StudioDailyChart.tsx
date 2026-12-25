import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MetaDailyInsightPoint, MetaLivePost } from "./StudioMetaLiveCard";
import { TabPillGlide } from "./StudioMotion";

interface StudioDailyChartProps {
  dailyInsights: MetaDailyInsightPoint[];
  posts: MetaLivePost[];
}

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));
const fmtCompact = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}rb`;
  return String(Math.round(n));
};

export const StudioDailyChart = ({ dailyInsights, posts }: StudioDailyChartProps) => {
  const hasDailyReach = dailyInsights.some((d) => d.reach > 0);
  const hasDailyViews = dailyInsights.some((d) => d.views > 0);
  const hasDaily = hasDailyReach || hasDailyViews;

  const [range, setRange] = useState<"7" | "14">("7");
  const [metric, setMetric] = useState<"reach" | "views">(hasDailyViews ? "views" : "reach");

  const activeMetric: "reach" | "views" =
    metric === "views" && !hasDailyViews && hasDailyReach ? "reach" : metric;

  const chartData = useMemo(() => {
    if (hasDaily) {
      const slice = dailyInsights.slice(-Number(range));
      return slice.map((d) => ({
        label: d.label,
        fullLabel: d.date,
        value: activeMetric === "views" ? d.views : d.reach,
      }));
    }

    return posts
      .slice(0, 7)
      .reverse()
      .map((p, idx) => ({
        label: p.recordedAt ? p.recordedAt.slice(5) : `#${idx + 1}`,
        fullLabel: p.title,
        value: p.views > 0 ? p.views : p.likes,
      }));
  }, [hasDaily, dailyInsights, range, activeMetric, posts]);

  const maxPoint = useMemo(() => {
    if (!chartData.length) return null;
    return chartData.reduce((best, cur) => (cur.value > best.value ? cur : best), chartData[0]);
  }, [chartData]);

  const maxVal = maxPoint?.value ?? 0;
  const totalVal = useMemo(() => chartData.reduce((s, d) => s + d.value, 0), [chartData]);

  const deltaPct = useMemo(() => {
    if (chartData.length < 4) return null;
    const mid = Math.floor(chartData.length / 2);
    const prevSum = chartData.slice(0, mid).reduce((s, d) => s + d.value, 0);
    const currSum = chartData.slice(mid).reduce((s, d) => s + d.value, 0);
    if (prevSum <= 0) return null;
    return Math.round(((currSum - prevSum) / prevSum) * 100);
  }, [chartData]);

  const metricTitle = hasDaily
    ? activeMetric === "views"
      ? "Tren Views Harian"
      : "Tren Reach Harian"
    : posts.some((p) => p.views > 0)
      ? "Views per Postingan Terbaru"
      : "Likes per Postingan Terbaru";

  const unitLabel = hasDaily
    ? activeMetric === "views"
      ? "views"
      : "reach"
    : posts.some((p) => p.views > 0)
      ? "views"
      : "likes";

  return (
    <section className="ts-card p-3 sm:p-4 bg-[#FFFFFF] space-y-2.5 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-xs sm:text-sm font-black text-[#161614]">{metricTitle}</h2>
            {deltaPct !== null && (
              <span
                title="Perbandingan paruh akhir terhadap paruh awal periode"
                className="ts-tag text-[10.5px] py-0.5 px-1.5"
                style={{
                  backgroundColor: deltaPct >= 0 ? "#C8E6C3" : "#F3C1C1",
                }}
              >
                {deltaPct >= 0 ? `↑ +${deltaPct}%` : `↓ ${deltaPct}%`} vs paruh awal
              </span>
            )}
          </div>
          <p className="text-lg sm:text-xl font-black text-[#0B4F19] tabular-nums leading-tight mt-0.5">
            {fmt(totalVal)}
            <span className="text-[11px] font-bold text-[#52524C] ml-1.5">
              {hasDaily ? `total ${range} hari` : `dari ${chartData.length} postingan`}
            </span>
          </p>
        </div>

        {hasDaily && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {hasDailyReach && hasDailyViews && (
              <TabPillGlide
                size="sm"
                ariaLabel="Pilih metrik grafik"
                value={activeMetric}
                onChange={(next) => setMetric(next)}
                activeBg="#A5E8F5"
                options={[
                  { id: "reach" as const, label: "Reach" },
                  { id: "views" as const, label: "Views" },
                ]}
              />
            )}
            <TabPillGlide
              size="sm"
              ariaLabel="Pilih rentang hari"
              value={range}
              onChange={(next) => setRange(next)}
              activeBg="#0B4F19"
              activeText="#F6F3EB"
              options={[
                { id: "7" as const, label: "7H" },
                { id: "14" as const, label: "14H" },
              ]}
            />
          </div>
        )}
      </div>

      {chartData.length === 0 ? (
        <div className="h-[160px] px-4 flex flex-col items-center justify-center text-center gap-1 border-2 border-dashed border-[#161614]/25 rounded-[4px] bg-[#FBF9F4]">
          <p className="text-xs font-black text-[#161614]">Belum ada data grafik untuk ditampilkan</p>
          <p className="text-[11px] font-medium text-[#52524C]">
            Hubungkan atau sinkronkan akun Instagram, Threads, atau TikTok untuk melihat tren performa.
          </p>
        </div>
      ) : (
        <div
          className="w-full h-[175px] sm:h-[205px]"
          role="img"
          aria-label={`${metricTitle}: total ${fmt(totalVal)} ${unitLabel}${
            maxPoint && maxVal > 0 ? `, tertinggi ${maxPoint.label} (${fmt(maxVal)} ${unitLabel})` : ""
          }`}
        >
          <ul className="sr-only">
            {chartData.map((pt, i) => (
              <li key={i}>
                {pt.fullLabel}: {fmt(pt.value)} {unitLabel}
              </li>
            ))}
          </ul>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 18, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#161614" strokeOpacity={0.12} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fontWeight: 700, fill: "#42423D" }}
                axisLine={{ stroke: "#161614", strokeWidth: 2 }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={fmtCompact}
                tick={{ fontSize: 10, fontWeight: 700, fill: "#42423D" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(246, 214, 88, 0.22)" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as { label: string; fullLabel: string; value: number };
                  return (
                    <div className="border-2 border-[#161614] rounded-[4px] bg-[#FFFFFF] px-2.5 py-1.5 shadow-[3px_3px_0px_#161614] text-xs">
                      <p className="font-black text-[#161614] max-w-[180px] truncate">{row.fullLabel}</p>
                      <p className="font-extrabold text-[#0B4F19] tabular-nums mt-0.5">
                        {fmt(row.value)} {unitLabel}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="value" radius={[3, 3, 0, 0]} stroke="#161614" strokeWidth={2} maxBarSize={36}>
                <LabelList
                  dataKey="value"
                  position="top"
                  formatter={(v: number) => (v > 0 ? fmtCompact(v) : "")}
                  style={{ fontSize: 9, fontWeight: 800, fill: "#161614" }}
                />
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`bar-${idx}`}
                    fill={entry.value === maxVal && maxVal > 0 ? "#F6D658" : "#0B4F19"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {maxPoint && maxVal > 0 && (
        <div className="border-2 border-[#161614] rounded-[3px] bg-[#F6D658] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-black text-[#161614]">
          <span className="truncate">Terbaik: {maxPoint.label}</span>
          <span className="tabular-nums shrink-0">
            {fmt(maxVal)} {unitLabel}
          </span>
        </div>
      )}
    </section>
  );
};
