import { STUDIO_FUNNEL_META, STUDIO_FUNNEL_ORDER } from "@/types/studio";
import type { WeeklyFunnelSummary } from "@/lib/studioStrategy";

interface StudioWeeklyMeterStripProps {
  summary: WeeklyFunnelSummary;
}

export const StudioWeeklyMeterStrip = ({ summary }: StudioWeeklyMeterStripProps) => {
  const { counts, target, totalCount, totalTarget, spontaneousCount } = summary;
  const reached = totalTarget > 0 && totalCount >= totalTarget;

  return (
    <section className="ts-card p-3.5 sm:p-4 bg-[#FFFFFF] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-black text-[#161614]">
            Target Konten Minggu Ini (Otomatis: Kalender + Live Spontan)
          </p>
          <p className="text-[11px] font-medium text-[#52524C] mt-0.5">
            {spontaneousCount > 0
              ? `Termasuk ${spontaneousCount} postingan spontan live IG/Threads/TikTok minggu ini.`
              : "Menggabungkan jadwal Kalender dan postingan spontan live minggu berjalan."}
          </p>
        </div>
        <span
          className={`ts-tag text-xs font-black tabular-nums ${
            reached ? "bg-[#C8E6C3]" : "bg-[#F6D658]"
          }`}
        >
          {totalCount} / {totalTarget} Tercapai
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {STUDIO_FUNNEL_ORDER.map((fKey) => {
          const meta = STUDIO_FUNNEL_META[fKey];
          const cur = counts[fKey];
          const tgt = target[fKey];
          const pct = tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : cur > 0 ? 100 : 0;

          return (
            <div
              key={fKey}
              className="rounded-[4px] border-2 border-[#161614] p-2.5"
              style={{ backgroundColor: meta.soft }}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-black text-[#161614]">
                <span className="truncate">{meta.fullLabel}</span>
                <span className="tabular-nums shrink-0">
                  {cur} / {tgt}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full rounded-full bg-[#FFFFFF] border border-[#161614] overflow-hidden">
                <div
                  className="h-full transition-[width] duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: pct >= 100 ? "#0B4F19" : "#161614",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
