import { useMemo } from "react";
import { Plus } from "lucide-react";
import {
  PIPELINE_ORDER,
  PLATFORM_META,
  formatIndoDate,
  statusBadgeColor,
  type ContentScheduleItem,
  type ContentStatus,
} from "./mockData";
import { PlatformIcon } from "./PlatformIcon";
import { triggerHaptic } from "@/lib/haptics";

interface CalendarGridProps {
  monthKey: string; // YYYY-MM
  selectedDate: string; // YYYY-MM-DD
  items: ContentScheduleItem[];
  onSelectDate: (iso: string) => void;
  onAddOnDate: (iso: string) => void;
  onEditItem: (item: ContentScheduleItem) => void;
  onChangeStatus: (id: string, status: ContentStatus) => void;
  compact?: boolean;
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export const CalendarGrid = ({
  monthKey,
  selectedDate,
  items,
  onSelectDate,
  onAddOnDate,
  onEditItem,
  onChangeStatus,
  compact = false,
}: CalendarGridProps) => {
  const [year, month] = monthKey.split("-").map(Number);

  const cells = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Monday-first offset: Sun(0)->6, Mon(1)->0 ... Sat(6)->5
    const startOffset = (firstDay.getDay() + 6) % 7;
    const list: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      list.push(
        `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      );
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [year, month]);

  const byDate = useMemo(() => {
    const map: Record<string, ContentScheduleItem[]> = {};
    for (const item of items) {
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    }
    return map;
  }, [items]);

  const selectedItems = byDate[selectedDate] || [];

  return (
    <div className="space-y-4">
      <div className="nb-card p-3 sm:p-4 bg-[#FFFFFF]">
        {/* Header Hari */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-2">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="text-center text-[10px] sm:text-xs font-black uppercase text-[#525252] py-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Grid Tanggal */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {cells.map((iso, idx) => {
            if (!iso) {
              return (
                <div
                  key={`empty-${idx}`}
                  className={`${compact ? "h-12" : "h-20"} rounded-[5px] bg-[#F5F5F0]/60`}
                />
              );
            }
            const dayNum = Number(iso.slice(8, 10));
            const dayItems = byDate[iso] || [];
            const isSelected = iso === selectedDate;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onSelectDate(iso);
                }}
                className={`${compact ? "min-h-[48px] p-1" : "min-h-[78px] p-1.5"} rounded-[5px] border-2 border-[#111111] flex flex-col items-start justify-between text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#FDE047] shadow-[2px_2px_0px_#111111]"
                    : dayItems.length > 0
                      ? "bg-[#FFFDF5] hover:bg-[#FEF9C3]"
                      : "bg-[#FFFFFF] hover:bg-[#F5F5F0]"
                }`}
              >
                <span className={`${compact ? "text-[11px]" : "text-xs"} font-black text-[#111111] leading-none`}>
                  {dayNum}
                </span>

                {dayItems.length > 0 && (
                  compact ? (
                    <div className="flex flex-wrap gap-0.5 mt-1">
                      {dayItems.slice(0, 3).map((it) => (
                        <span
                          key={it.id}
                          className="h-2 w-2 rounded-full border border-[#111111]"
                          style={{ backgroundColor: PLATFORM_META[it.platform].bg }}
                          title={it.title}
                        />
                      ))}
                      {dayItems.length > 3 && (
                        <span className="text-[9px] font-black text-[#111111] leading-none">
                          +{dayItems.length - 3}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="w-full space-y-0.5 mt-1">
                      {dayItems.slice(0, 2).map((it) => (
                        <div
                          key={it.id}
                          className="w-full truncate rounded-[3px] border border-[#111111] px-1 py-0.5 text-[9px] font-black text-[#111111]"
                          style={{ backgroundColor: PLATFORM_META[it.platform].bg }}
                        >
                          {it.title}
                        </div>
                      ))}
                      {dayItems.length > 2 && (
                        <p className="text-[9px] font-black text-[#525252]">
                          +{dayItems.length - 2} lagi
                        </p>
                      )}
                    </div>
                  )
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel Detail Tanggal Terpilih */}
      <div className="nb-card p-4 bg-[#FFFDF5] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-black text-[#111111]">
            Jadwal {formatIndoDate(selectedDate)}
          </h3>
          <button
            type="button"
            onClick={() => onAddOnDate(selectedDate)}
            className="nb-btn min-h-[38px] bg-[#86EFAC] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>Tambah di Tanggal Ini</span>
          </button>
        </div>

        {selectedItems.length === 0 ? (
          <p className="text-xs font-bold text-[#525252] py-2">
            Belum ada konten di tanggal ini.
          </p>
        ) : (
          <div className="space-y-2">
            {selectedItems.map((it) => (
              <div
                key={it.id}
                className="nb-card-sm bg-[#FFFFFF] p-3 flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onEditItem(it)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span
                      className="nb-badge inline-flex items-center gap-1"
                      style={{ backgroundColor: PLATFORM_META[it.platform].bg }}
                    >
                      <PlatformIcon platform={it.platform} size={13} />
                      <span>{PLATFORM_META[it.platform].label}</span>
                    </span>
                    <span className="text-[11px] font-bold text-[#525252]">{it.format}</span>
                  </div>
                  <p className="text-sm font-extrabold text-[#111111] truncate">{it.title}</p>
                </button>
                <select
                  aria-label={`Status ${it.title}`}
                  value={it.status}
                  onChange={(e) => onChangeStatus(it.id, e.target.value as ContentStatus)}
                  style={{ backgroundColor: statusBadgeColor(it.status) }}
                  className="nb-btn shrink-0 px-2 py-1.5 text-[10px] cursor-pointer focus:outline-none"
                >
                  {PIPELINE_ORDER.map((st) => (
                    <option key={st} value={st} className="bg-white text-black">
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
