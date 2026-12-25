import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MetaDailyInsightPoint, MetaLivePost } from "./StudioMetaLiveCard";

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

  const [range, setRange] = useState<7 | 14>(7);
  const [metric, setMetric] = useState<"reach" | "views">(hasDailyViews ? "views" : "reach");

  const activeMetric: "reach" | "views" =
    metric === "views" && !hasDailyViews && hasDailyReach ? "reach" : metric;

  const chartData = useMemo(() => {
    if (hasDaily) {
      const slice = dailyInsights.slice(-range);
      return slice.map((d) => ({
        label: d.label,
        fullLabel: d.date,
        value: activeMetric === "views" ? d.views : d.reach,
      }));
    }

    // Fallback: tampilkan performa per postingan terbaru jika daily account insights kosong
    return posts
      .slice(0, 7)
      .reverse()
      .map((p, idx) => ({
        label: p.recordedAt ? p.recordedAt.slice(5) : `#${idx + 1}`,
        fullLabel: p.title,
        value: p.views > 0 ? p.views : p.likes,
      }));
  }, [hasDaily, dailyInsights, range, activeMetric, posts]);

  const maxVal = useMemo(() => Math.max(...chartData.map((d) => d.value), 0), [chartData]);
  const totalVal = useMemo(() => chartData.reduce((s, d) => s + d.value, 0), [chartData]);

  // Hitung tren naik/turun dibanding setengah periode sebelumnya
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

  return (
    <section className="ts-card p-3 sm:p-4 bg-[#FFFFFF] space-y-2.5 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-xs sm:text-sm font-black text-[#161614]">{metricTitle}</h2>
            {deltaPct !== null && (
              <span
                className="ts-tag text-[10px] py-0.5 px-1.5"
                style={{
                  backgroundColor: deltaPct >= 0 ? "#C8E6C3" : "#F3C1C1",
                }}
              >
                {deltaPct >= 0 ? `↑ +${deltaPct}%` : `↓ ${deltaPct}%`}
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
          <div className="flex flex-wrap items-center gap-1 shrink-0">
            {hasDailyReach && hasDailyViews && (
              <div className="inline-flex gap-1 mr-1">
                <button
                  type="button"
                  onClick={() => setMetric("reach")}
                  className={`ts-btn h-7 px-2 text-[10px] cursor-pointer ${
                    activeMetric === "reach" ? "bg-[#A5E8F5] ts-btn-active" : "bg-[#FFFFFF]"
                  }`}
                >
                  Reach
                </button>
                <button
                  type="button"
                  onClick={() => setMetric("views")}
                  className={`ts-btn h-7 px-2 text-[10px] cursor-pointer ${
                    activeMetric === "views" ? "bg-[#F6D658] ts-btn-active" : "bg-[#FFFFFF]"
                  }`}
                >
                  Views
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setRange(7)}
              className={`ts-btn h-7 px-2 text-[10px] cursor-pointer ${
                range === 7 ? "bg-[#0B4F19] text-[#F6F3EB]" : "bg-[#FFFFFF]"
              }`}
              style={
                range === 7
                  ? { backgroundColor: "#0B4F19", color: "#F6F3EB" }
                  : { backgroundColor: "#FFFFFF", color: "#161614" }
              }
            >
              7H
            </button>
            <button
              type="button"
              onClick={() => setRange(14)}
              className="ts-btn h-7 px-2 text-[10px] cursor-pointer"
              style={
                range === 14
                  ? { backgroundColor: "#0B4F19", color: "#F6F3EB" }
                  : { backgroundColor: "#FFFFFF", color: "#161614" }
              }
            >
              14H
            </button>
          </div>
        )}
      </div>

      {chartData.length === 0 ? (
        <div className="h-[150px] flex items-center justify-center border-2 border-dashed border-[#161614]/25 rounded-[4px] bg-[#FBF9F4] text-xs font-semibold text-[#52524C]">
          Belum ada data grafik untuk ditampilkan.
        </div>
      ) : (
        <div className="w-full h-[165px] sm:h-[195px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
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
                        {fmt(row.value)}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="value" radius={[3, 3, 0, 0]} stroke="#161614" strokeWidth={2} maxBarSize={36}>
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

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-[#52524C] pt-0.5">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 border border-[#161614] bg-[#F6D658] inline-block" />
          Puncak tertinggi ({fmt(maxVal)})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 border border-[#161614] bg-[#0B4F19] inline-block" />
          Hari lainnya
        </span>
      </div>
    </section>
  );
};
