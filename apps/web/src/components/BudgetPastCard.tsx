import { useMemo } from "react";

import type { BudgetHistoryItem, BudgetSeriesDay, BudgetStatus } from "@expense-app/shared";
import {
  budgetCapTotal,
  budgetProgressPct,
  dailySpendStats,
  formatDateShort,
  formatIDR,
  historicalForecast,
  inclusiveDayCount,
} from "@expense-app/shared";

import { BudgetPeriodChart } from "./BudgetPeriodChart";
import { ShimmerCard } from "./Shimmer";
import { APP_TIMEZONE } from "../lib/periods";

export interface BudgetPastCardProps {
  budget: BudgetHistoryItem;
  /**
   * Zero-filled day series for the WHOLE range (deltas already applied for
   * daily), or null while not loaded. Computed once by BudgetScreen and shared
   * with the day-history list below the card.
   */
  days: BudgetSeriesDay[] | null;
  seriesLoading: boolean;
  seriesError: string | null;
  onUseAgain: () => void;
  onRetry: () => void;
}

/** Status pill + progress-bar tone per the redesign mock (rounded-full chips). */
const STATUS_CHIP: Record<
  BudgetStatus,
  { label: string; className: string; bar: string }
> = {
  ok: {
    label: "Aman",
    className: "border-emerald-800 bg-emerald-950/40 text-emerald-300",
    bar: "bg-emerald-500",
  },
  warning: {
    label: "Hampir habis",
    className: "border-amber-800 bg-amber-950/40 text-amber-300",
    bar: "bg-amber-500",
  },
  over: {
    label: "Lewat batas",
    className: "border-red-800 bg-red-950/40 text-red-300",
    bar: "bg-red-500",
  },
};

function shortDate(date: string): string {
  return formatDateShort(new Date(`${date}T12:00:00+07:00`), APP_TIMEZONE);
}

/**
 * Layer 3 (wireframe §6) — one compact card for a focused past budget:
 * head (finished label + final status pill), the twin headline figures
 * (total terpakai / sisa budget), a status-tinted progress bar, the full
 * period chart, per-day insight cards, the historical forecast reflection,
 * and "Pakai lagi". No edit/delete: only the active budget can be changed.
 *
 * Daily budgets compare their range TOTAL against the range cap
 * (amount × days) — the per-day amount alone is not a total and produced
 * nonsense like "Rp2.500.000 / Rp70.000 · lewat Rp2.300.000".
 */
export function BudgetPastCard({
  budget,
  days,
  seriesLoading,
  seriesError,
  onUseAgain,
  onRetry,
}: BudgetPastCardProps) {
  const chip = STATUS_CHIP[budget.status];
  const isDaily = budget.type === "daily";
  const capTotal = budgetCapTotal(budget);
  const progressPct = budgetProgressPct(budget.spent, capTotal);
  const remaining = capTotal - budget.spent;
  const rangeDays = inclusiveDayCount(budget.startDate, budget.endDate);
  const remainingTone =
    remaining < 0
      ? "text-red-300"
      : budget.status === "warning"
        ? "text-amber-300"
        : "text-emerald-300";

  const reflected = useMemo(() => {
    if (days === null) return null;
    return historicalForecast({
      type: budget.type,
      amount: budget.amount,
      startDate: budget.startDate,
      endDate: budget.endDate,
      days,
      timeZone: APP_TIMEZONE,
      now: new Date(),
    });
  }, [days, budget.type, budget.amount, budget.startDate, budget.endDate]);

  const stats = useMemo(
    () =>
      days === null
        ? null
        : dailySpendStats({ days, amount: budget.amount, type: budget.type }),
    [days, budget.amount, budget.type],
  );

  return (
    <div
      data-testid="budget-past-card"
      className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4"
    >
      {/* Head: finished label + status pill */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-widest text-neutral-500">
          Selesai · {shortDate(budget.startDate)} – {shortDate(budget.endDate)}
        </span>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${chip.className}`}
        >
          {chip.label}
        </span>
      </div>

      {/* Twin headline figures: total terpakai ↔ sisa budget */}
      <div className="mt-1.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
            Total terpakai
          </p>
          <p
            data-testid="budget-past-spent"
            className="truncate text-2xl font-bold tabular-nums text-neutral-50"
          >
            {formatIDR(budget.spent)}
          </p>
        </div>
        <div className="min-w-0 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
            {remaining >= 0 ? "Sisa budget" : "Lewat cap"}
          </p>
          <p
            data-testid="budget-past-remaining"
            className={`truncate text-2xl font-bold tabular-nums ${remainingTone}`}
          >
            {remaining >= 0 ? formatIDR(remaining) : `−${formatIDR(-remaining)}`}
          </p>
        </div>
      </div>

      {/* Progress bar + sub-labels (percent · cap on the left, daily target
          on the right — mirrors the redesign mock) */}
      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, progressPct)}
        aria-label="Progres budget selesai"
      >
        <div
          className={`h-full rounded-full ${chip.bar} transition-[width] duration-500`}
          style={{ width: `${Math.min(100, progressPct)}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[11px] text-neutral-500">
        <span className="tabular-nums">
          {/* Real percentage (may exceed 100) — the bar itself stays clamped. */}
          {progressPct}% terpakai dari {formatIDR(capTotal)}
        </span>
        {isDaily && (
          <span data-testid="budget-past-cap-caption" className="shrink-0 tabular-nums">
            {formatIDR(budget.amount)}/hari × {rangeDays} hari
          </span>
        )}
      </div>

      {seriesLoading && days === null ? (
        <ShimmerCard testid="budget-past-loading" label="Memuat riwayat budget" className="mt-3 h-32 w-full rounded-xl" />
      ) : seriesError !== null ? (
        <div
          data-testid="budget-past-error"
          className="mt-3 rounded-xl border border-red-900/70 bg-red-950/40 px-3 py-2 text-xs text-red-300"
        >
          <p>Gagal memuat riwayat budget.</p>
          <button
            type="button"
            data-testid="budget-past-retry"
            onClick={onRetry}
            className="mt-2 rounded-lg border border-red-800 px-2.5 py-1 text-xs font-semibold text-red-200 active:bg-red-950"
          >
            Coba lagi
          </button>
        </div>
      ) : days !== null ? (
        <div className="mt-2">
          <BudgetPeriodChart days={days} type={budget.type} />
        </div>
      ) : null}

      {stats !== null && (
        <PastStatsGrid stats={stats} isDaily={isDaily} testid="budget-past-stats" />
      )}

      {reflected !== null && reflected.available && (
        <HistoricalForecastRow reflected={reflected} amount={budget.amount} />
      )}
      {reflected !== null && !reflected.available && budget.type === "daily" && days !== null && (
        <UnderCapPill
          testid="budget-past-forecast"
          text={`${days.filter((day) => day.total <= budget.amount).length} dari ${days.length} hari under cap`}
        />
      )}

      <button
        type="button"
        data-testid="budget-past-use-again"
        onClick={onUseAgain}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-700 bg-neutral-900/60 py-2.5 text-sm font-semibold text-neutral-100 active:bg-neutral-800"
      >
        Pakai lagi
        <svg
          className="h-4 w-4 text-neutral-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
        </svg>
      </button>
    </div>
  );
}

/** One insight card inside the past-card grid (redesign mock §stat-cards). */
function StatCard({
  label,
  value,
  tone,
  testid,
  full,
}: {
  label: string;
  value: string;
  tone?: string;
  testid: string;
  /** Full-width card: label left, bold value right (mock's last row). */
  full?: boolean;
}) {
  if (full) {
    return (
      <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
          {label}
        </p>
        <p data-testid={testid} className={`shrink-0 text-sm font-bold tabular-nums ${tone ?? "text-neutral-100"}`}>
          {value}
        </p>
      </div>
    );
  }
  return (
    <div className="min-w-0 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
        {label}
      </p>
      <p
        data-testid={testid}
        className={`mt-0.5 truncate text-sm font-bold tabular-nums ${tone ?? "text-neutral-100"}`}
      >
        {value}
      </p>
    </div>
  );
}

/**
 * Insight grid (§6): daily average, days over the cap, and the most extreme
 * days. Best/worst come from `dailySpendStats` and skip no-spend days, so
 * "paling hemat" never just means "hari tanpa pengeluaran".
 */
function PastStatsGrid({
  stats,
  isDaily,
  testid,
}: {
  stats: ReturnType<typeof dailySpendStats>;
  isDaily: boolean;
  testid: string;
}) {
  const best = stats.bestDay;
  const worst = stats.worstDay;

  return (
    <div data-testid={testid} className="mt-3 grid grid-cols-2 gap-2">
      <StatCard
        label="Rata-rata harian"
        value={formatIDR(stats.avgPerDay)}
        testid="budget-past-stat-avg"
      />
      {isDaily ? (
        <StatCard
          label="Hari lewat cap"
          value={`${stats.overDays ?? 0} dari ${stats.totalDays}`}
          tone={stats.overDays !== null && stats.overDays > 0 ? "text-red-300" : "text-emerald-300"}
          testid="budget-past-stat-overdays"
        />
      ) : (
        <StatCard
          label="Hari tanpa pengeluaran"
          value={`${stats.zeroDays} dari ${stats.totalDays}`}
          testid="budget-past-stat-zerodays"
        />
      )}
      {best !== null && (
        <StatCard
          label="Paling hemat"
          value={`${shortDate(best.date)} · +${formatIDR(best.delta)}`}
          tone="text-emerald-300"
          testid="budget-past-stat-best"
        />
      )}
      {worst !== null && (
        <StatCard
          label="Paling boros"
          value={`${shortDate(worst.date)} · −${formatIDR(-worst.delta)}`}
          tone="text-red-300"
          testid="budget-past-stat-worst"
        />
      )}
      {isDaily && stats.zeroDays > 0 && (
        <StatCard
          full
          label="Hari tanpa pengeluaran"
          value={`${stats.zeroDays} dari ${stats.totalDays} hari`}
          testid="budget-past-stat-zerodays"
        />
      )}
    </div>
  );
}

/** Green under-cap pill (redesign mock) — daily budgets have no mid-period
 *  forecast to reflect on, so the summary is the highlight instead. */
function UnderCapPill({ text, testid }: { text: string; testid: string }) {
  return (
    <div
      data-testid={testid}
      className="mt-3 flex items-center gap-2.5 rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-3.5 py-2.5"
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-emerald-950">
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>
      </span>
      <span className="text-[13px] font-semibold text-emerald-300">{text}</span>
    </div>
  );
}

/** Layer 6b (wireframe §6b) — "PREDIKSI WAKTU ITU" reflection row. */
function HistoricalForecastRow({
  reflected,
  amount,
}: {
  reflected: ReturnType<typeof historicalForecast>;
  amount: number;
}) {
  const projectedTotal = reflected.projectedTotal ?? 0;
  const predictedDelta = amount - projectedTotal;
  const actualDelta = amount - reflected.actualTotal;
  const predicted = predictedDelta >= 0 ? "under" : "over";
  const actual = actualDelta >= 0 ? "under" : "over";

  let predLine: string;
  let actualLine: string;
  if (reflected.tone === "close") {
    predLine = "prediksi meleset tipis";
    actualLine = "realita hampir tepat.";
  } else if (reflected.tone === "better") {
    predLine = `diprediksi ${predicted} ${formatIDR(Math.abs(predictedDelta))}`;
    actualLine =
      actual === "under"
        ? `ternyata under ${formatIDR(Math.abs(actualDelta))}. ${
            predicted === "over" ? "Mantap." : "Konsisten."
          }`
        : `ternyata over ${formatIDR(Math.abs(actualDelta))}, tapi lebih hemat.`;
  } else {
    predLine = `diprediksi ${predicted} ${formatIDR(Math.abs(predictedDelta))}`;
    actualLine =
      predicted === "under"
        ? `ternyata over ${formatIDR(Math.abs(actualDelta))}. Next time.`
        : `realita over ${formatIDR(Math.abs(actualDelta))}. Meleset ${formatIDR(Math.abs(reflected.surprise ?? 0))}.`;
  }

  const toneClass =
    reflected.tone === "better"
      ? "text-emerald-300"
      : reflected.tone === "worse"
        ? "text-red-300"
        : "text-neutral-300";

  return (
    <div
      data-testid="budget-past-forecast"
      className="mt-3 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2.5"
    >
      <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
        Prediksi waktu itu
      </p>
      <p className={`mt-0.5 text-xs leading-relaxed ${toneClass}`}>
        <span data-testid="budget-past-forecast-pred">Paruh periode: {predLine}</span>
        {" — "}
        <span data-testid="budget-past-forecast-actual">{actualLine}</span>
      </p>
    </div>
  );
}
