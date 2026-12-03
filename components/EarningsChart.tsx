"use client";

import { useCallback, useId, useMemo, useState } from "react";
import { AlertCircle, LoaderCircle, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui";
import type { EarningsPeriod, EarningsSeries } from "@/lib/earnings";

const EARNINGS_PERIODS = [
  "1D",
  "1W",
  "1M",
  "6M",
] as const satisfies readonly EarningsPeriod[];

const VIEW_WIDTH = 700;
const VIEW_HEIGHT = 180;
const PLOT_TOP = 18;
const PLOT_BOTTOM = 148;
const CONTROL_TOP = PLOT_TOP - 2;
const MAX_AXIS_LABELS = 7;

interface Coordinate {
  x: number;
  y: number;
}

interface EarningsChartProps {
  period: EarningsPeriod;
  onPeriodChange: (period: EarningsPeriod) => void;
  series: EarningsSeries | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  className?: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function smoothPath(coords: Coordinate[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    return `M${coords[0].x} ${coords[0].y}`;
  }

  let path = `M${coords[0].x} ${coords[0].y}`;
  for (let index = 0; index < coords.length - 1; index += 1) {
    const previous = coords[index - 1] ?? coords[index];
    const current = coords[index];
    const next = coords[index + 1];
    const after = coords[index + 2] ?? next;

    const cp1x = clamp(
      current.x + (next.x - previous.x) / 6,
      0,
      VIEW_WIDTH
    );
    const cp1y = clamp(
      current.y + (next.y - previous.y) / 6,
      CONTROL_TOP,
      PLOT_BOTTOM
    );
    const cp2x = clamp(next.x - (after.x - current.x) / 6, 0, VIEW_WIDTH);
    const cp2y = clamp(
      next.y - (after.y - current.y) / 6,
      CONTROL_TOP,
      PLOT_BOTTOM
    );

    path += ` C${round(cp1x)} ${round(cp1y)} ${round(cp2x)} ${round(
      cp2y
    )} ${round(next.x)} ${round(next.y)}`;
  }

  return path;
}

function tickIndexes(count: number): number[] {
  if (count === 0) return [];
  if (count <= MAX_AXIS_LABELS) {
    return Array.from({ length: count }, (_, index) => index);
  }

  const indexes = new Set<number>();
  for (let index = 0; index < MAX_AXIS_LABELS; index += 1) {
    indexes.add(
      Math.round((index * (count - 1)) / (MAX_AXIS_LABELS - 1))
    );
  }
  return [...indexes].sort((a, b) => a - b);
}

export default function EarningsChart({
  period,
  onPeriodChange,
  series,
  loading,
  error,
  onRetry,
  className = "",
}: EarningsChartProps) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const points = useMemo(() => series?.points ?? [], [series]);
  const maxTotal = useMemo(
    () => points.reduce((max, point) => Math.max(max, point.total), 0),
    [points]
  );

  const coords = useMemo<Coordinate[]>(() => {
    if (points.length === 0) return [];
    const left = 16;
    const right = VIEW_WIDTH - 16;

    return points.map((point, index) => {
      const x =
        points.length === 1
          ? VIEW_WIDTH / 2
          : left + (index * (right - left)) / (points.length - 1);
      const y =
        maxTotal > 0
          ? PLOT_BOTTOM -
            (point.total / maxTotal) * (PLOT_BOTTOM - PLOT_TOP)
          : PLOT_BOTTOM;
      return { x, y };
    });
  }, [points, maxTotal]);

  const linePath = useMemo(() => smoothPath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (!linePath || coords.length === 0) return "";
    const last = coords[coords.length - 1];
    return `${linePath} L${round(last.x)} ${VIEW_HEIGHT} L${round(
      coords[0].x
    )} ${VIEW_HEIGHT} Z`;
  }, [linePath, coords]);

  const defaultIndex = useMemo(() => {
    if (points.length === 0) return null;
    let best = 0;
    for (let index = 1; index < points.length; index += 1) {
      if (points[index].total > points[best].total) best = index;
    }
    return best;
  }, [points]);

  const hoveredIndex = useMemo(() => {
    if (!hoveredKey) return -1;
    return points.findIndex((point) => point.key === hoveredKey);
  }, [hoveredKey, points]);

  const activeIndex =
    hoveredIndex >= 0 ? hoveredIndex : defaultIndex;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;
  const activeCoord = activeIndex !== null ? coords[activeIndex] : null;

  const handlePointer = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (points.length === 0) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (bounds.width === 0) return;
      const ratio = clamp(
        (event.clientX - bounds.left) / bounds.width,
        0,
        1
      );
      const index = Math.round(ratio * (points.length - 1));
      setHoveredKey(points[index]?.key ?? null);
    },
    [points]
  );

  const subtitle = series
    ? `₹${series.total.toFixed(2)} credited in the ${series.rangeLabel}`
    : loading
      ? "Loading earnings…"
      : "Earnings unavailable";

  const ticks = tickIndexes(points.length);
  const showTooltip = Boolean(activePoint && activeCoord && maxTotal > 0);

  const tooltipPosition = useMemo(() => {
    if (!activeCoord) return null;
    const percent = (activeCoord.x / VIEW_WIDTH) * 100;
    if (percent < 20) {
      return {
        left: `${Math.max(2, percent - 2)}%`,
        transform: "translateX(0)",
      };
    }
    if (percent > 80) {
      return {
        left: `${Math.min(98, percent + 2)}%`,
        transform: "translateX(-100%)",
      };
    }
    return { left: `${percent}%`, transform: "translateX(-50%)" };
  }, [activeCoord]);

  return (
    <Card className={`p-5 md:p-6 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-medium">
            Earnings performance
          </h3>
          <p className="mt-1 text-[10px] text-text-dim" aria-live="polite">
            {subtitle}
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Earnings period">
          {EARNINGS_PERIODS.map((option) => {
            const active = option === period;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setHoveredKey(null);
                  onPeriodChange(option);
                }}
                className={`rounded-full border px-3 py-1.5 text-[9px] transition ${
                  active
                    ? "border-primary-border bg-primary-subtle text-primary-soft"
                    : "border-border text-text-muted hover:border-border-strong hover:text-text"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="chart-grid relative mt-6 h-48 overflow-hidden rounded-xl"
        role="img"
        aria-label={
          series
            ? `Earnings chart for the ${series.rangeLabel}, total ₹${series.total.toFixed(2)}`
            : "Earnings chart"
        }
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setHoveredKey(null)}
        style={{ touchAction: "pan-y" }}
      >
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#dba6cf" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#dba6cf" stopOpacity="0" />
            </linearGradient>
          </defs>
          {linePath && (
            <>
              <path d={areaPath} fill={`url(#${gradientId})`} />
              <path
                d={linePath}
                fill="none"
                stroke="#dba6cf"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>

        {loading ? (
          <div className="absolute inset-0 grid place-items-center">
            <span className="flex items-center gap-2 rounded-full border border-border bg-canvas/80 px-3 py-1.5 text-[10px] text-text-muted">
              <LoaderCircle className="size-3.5 animate-spin text-primary-soft" />
              Loading earnings…
            </span>
          </div>
        ) : error ? (
          <div className="absolute inset-0 grid place-items-center px-4 text-center">
            <div>
              <AlertCircle className="mx-auto size-4 text-danger-soft" />
              <p className="mt-2 text-[10px] text-text-muted">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-primary-soft transition hover:text-primary"
              >
                <RefreshCw className="size-3" />
                Try again
              </button>
            </div>
          </div>
        ) : series && series.total === 0 ? (
          <div className="absolute inset-0 grid place-items-center">
            <p className="rounded-full border border-border bg-canvas/80 px-3 py-1.5 text-[9px] text-text-dim">
              No earnings in this period yet
            </p>
          </div>
        ) : null}

        {showTooltip && activePoint && activeCoord && tooltipPosition && (
          <div
            className="pointer-events-none absolute z-10 rounded-lg border border-border bg-surface-raised px-3 py-2 shadow-float transition-all duration-150"
            style={{
              left: tooltipPosition.left,
              transform: tooltipPosition.transform,
              top: "0.75rem",
            }}
          >
            <p className="whitespace-nowrap text-[8px] text-text-dim">
              {activePoint.title}
            </p>
            <p className="mt-1 font-display text-xs font-semibold tabular-nums">
              ₹{activePoint.total.toFixed(2)}
            </p>
          </div>
        )}

        {showTooltip && activeCoord && (
          <span
            className="pointer-events-none absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-raised bg-primary-soft shadow-glow"
            style={{
              left: `${clamp(
                (activeCoord.x / VIEW_WIDTH) * 100,
                2,
                98
              )}%`,
              top: `${(activeCoord.y / VIEW_HEIGHT) * 100}%`,
            }}
          />
        )}

        <div className="absolute inset-x-0 bottom-2 flex justify-between px-2 text-[8px] text-text-dim">
          {ticks.map((index) => (
            <span key={points[index]?.key ?? index}>
              {points[index]?.label}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
