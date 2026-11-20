"use client";

import "./areaChart.css";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useId, useMemo, useRef, useState } from "react";

import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { Format } from "@/lib/format";

/**
 * A value of an `AreaChart` at a moment.
 */
export interface ChartPoint {

    /**
     * When.
     */
    x: Date;

    /**
     * The value then, a count (e.g. followers).
     */
    y: number;
}

/**
 * Props for the `AreaChart` component.
 */
export interface AreaChartProps {

    /**
     * Values, sorted by `x`, each at a different moment. With one it's a flat line, with none just the baseline.
     */
    points: ChartPoint[];

    /**
     * What it shows, e.g. `"Followers over time"`: screen readers say it before its first and last values.
     */
    label: string;

    /**
     * How a value reads, on the axis and when pointed at. Defaults to a count in short, e.g. `1.5M`.
     */
    formatValue?: (value: number) => string;

    /**
     * Height in pixels. Defaults to `200`.
     */
    height?: number;

    /**
     * Color of the line and its fill, any CSS color, e.g. `"var(--backstage-color-info)"`. Defaults to amber.
     */
    color?: string;
}

/** Height when none is given, in pixels. */
const DEFAULT_HEIGHT = 200;

/** Room for the values on the right, in pixels. */
const AXIS_WIDTH = 48;

/** Room for the dates under the baseline, in pixels. */
const AXIS_HEIGHT = 28;

/** Room above the top value, so the line and its dot aren't cut, in pixels. */
const TOP = 8;

/** Values shown on the axis at most, besides the baseline. */
const TICKS = 4;

/** A day, in milliseconds. */
const DAY = 86_400_000;

/** From this span on, the dates below are months (`"mar"`) instead of days (`"mar 21"`). */
const MONTHS_FROM = 60 * DAY;

/**
 * Distance between the values of the axis: a round number (1, 2, 2.5 or 5 times a power of
 * ten) that fits `max` in at most `TICKS` steps. Never under 1, as the values are counts.
 */
function tickStep(max: number): number {
    const raw = Math.max(max, 1) / TICKS;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
    return Math.max(step, 1);
}

/**
 * Tangent at a point of a monotone curve, from the slopes of the segments before (`s0`, `h0`
 * wide) and after it (`s1`, `h1` wide). Flat at peaks and valleys, so the curve never goes
 * past the values it joins.
 */
function tangent(h0: number, h1: number, s0: number, s1: number): number {
    const p = (s0 * h1 + s1 * h0) / (h0 + h1);
    return (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
}

/**
 * SVG path of a smooth curve through the points (in pixels, sorted by x) that never overshoots
 * them: a count that only grows is drawn always going up.
 */
function curve(points: [number, number][]): string {
    if (points.length === 0) return "";
    if (points.length === 1) return `M${points[0][0]},${points[0][1]}`;

    const widths = points.slice(1).map(([x], i) => x - points[i][0]);
    const slopes = points.slice(1).map(([, y], i) => (y - points[i][1]) / widths[i]);
    const tangents = points.map((_, i) => {
        if (i === 0) return slopes[0];
        if (i === points.length - 1) return slopes[i - 1];
        return tangent(widths[i - 1], widths[i], slopes[i - 1], slopes[i]);
    });

    let path = `M${points[0][0]},${points[0][1]}`;
    for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        const third = widths[i - 1] / 3;
        path += `C${x0 + third},${y0 + tangents[i - 1] * third} ${x1 - third},${y1 - tangents[i] * third} ${x1},${y1}`;
    }
    return path;
}

/**
 * Chart of a count over time: a smooth line with a fading fill under it, its values on the
 * right and dates below. Pointing at it (or focusing it and using the arrow keys) shows the
 * value of the closest moment. Its width is all there is.
 *
 * @example
 * <AreaChart label="Followers over time" points={[{ x: new Date("2026-03-01"), y: 120 }, { x: new Date(), y: 410 }]} />
 */
export function AreaChart({ points, label, formatValue = Format.count, height = DEFAULT_HEIGHT, color }: AreaChartProps) {

    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const [active, setActive] = useState<number | null>(null);
    const gradient = `area-chart-${useId().replace(/[^\w-]/g, "")}`;

    // Drawn in pixels, so the text keeps its size whatever the width
    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const plotWidth = Math.max(width - AXIS_WIDTH, 0);
    const baseline = height - AXIS_HEIGHT;

    const chart = useMemo(() => {
        const max = Math.max(0, ...points.map((p) => p.y));
        const step = tickStep(max);
        const top = step * Math.max(1, Math.ceil(max / step));
        const ticks = Array.from({ length: top / step }, (_, i) => (i + 1) * step);

        // A single moment, or several in the same instant, still spans a day
        const end = points.length > 0 ? points[points.length - 1].x.getTime() : Date.now();
        const start = Math.min(points.length > 0 ? points[0].x.getTime() : end, end - DAY);
        const dates = [start, (start + end) / 2, end];
        const formatDate = end - start >= MONTHS_FROM ? Format.shortMonth : Format.shortDay;

        const toX = (time: number) => ((time - start) / (end - start)) * plotWidth;
        const toY = (value: number) => TOP + (1 - value / top) * (baseline - TOP);
        const pixels: [number, number][] = points.map((p) => [toX(p.x.getTime()), toY(p.y)]);
        if (pixels.length === 1) pixels.unshift([0, pixels[0][1]]);

        const line = curve(pixels);
        const area = pixels.length > 0 ? `${line}L${pixels[pixels.length - 1][0]},${baseline}L${pixels[0][0]},${baseline}Z` : "";
        const labels = dates.map((time) => ({ x: toX(time), text: formatDate(new Date(time)) }));
        return { ticks: ticks.map((value) => ({ y: toY(value), text: formatValue(value) })), labels, line, area, pixels: points.map((p) => [toX(p.x.getTime()), toY(p.y)] as const) };
    }, [points, plotWidth, baseline, formatValue]);

    /** Points at the moment closest to where the pointer is. */
    function onPointerMove(e: PointerEvent<SVGSVGElement>) {
        if (points.length === 0) return;
        const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
        let closest = 0;
        chart.pixels.forEach(([px], i) => {
            if (Math.abs(px - x) < Math.abs(chart.pixels[closest][0] - x)) closest = i;
        });
        setActive(closest);
    }

    /** Moves between the moments with the arrow keys, Home and End. */
    function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
        if (points.length === 0) return;
        const last = points.length - 1;
        const current = active ?? last;
        const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: last }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        setActive(Math.min(Math.max(next, 0), last));
    }

    const first = points[0];
    const last = points[points.length - 1];
    const summary = first
        ? `${label}: ${formatValue(first.y)} on ${Format.fullDate(first.x)}, ${formatValue(last.y)} on ${Format.fullDate(last.x)}.`
        : `${label}: no data yet.`;
    const point = active === null ? null : points[active];
    const [pointX, pointY] = active === null ? [0, 0] : chart.pixels[active];
    const readout = point ? `${formatValue(point.y)}, ${Format.fullDate(point.x)}` : "";

    return (
        <div ref={ref} className="backstage-area-chart" style={{ height, ...color && { "--area-chart-color": color } } as CSSProperties}>
            {width > 0 && <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={summary}
                tabIndex={points.length > 0 ? 0 : undefined}
                onPointerMove={onPointerMove}
                onPointerDown={onPointerMove}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(points.length > 0 ? points.length - 1 : null)}
                onBlur={() => setActive(null)}
                onKeyDown={onKeyDown}
            >
                <defs>
                    <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" className="area-chart-fill-start" />
                        <stop offset="100%" className="area-chart-fill-end" />
                    </linearGradient>
                </defs>

                {chart.area && <path d={chart.area} fill={`url(#${gradient})`} />}
                <line className="area-chart-baseline" x1={0} x2={width} y1={baseline + 0.5} y2={baseline + 0.5} />
                {chart.line && <path className="area-chart-line" d={chart.line} />}

                {chart.ticks.map((tick) => <text key={tick.text} x={width} y={tick.y} textAnchor="end" dominantBaseline="middle">{tick.text}</text>)}
                {chart.labels.map((date, i) => <text
                    key={i}
                    x={date.x}
                    y={height - 6}
                    textAnchor={i === 0 ? "start" : i === chart.labels.length - 1 ? "end" : "middle"}
                >
                    {date.text}
                </text>)}

                {point && <>
                    <line className="area-chart-crosshair" x1={pointX} x2={pointX} y1={TOP} y2={baseline} />
                    <circle className="area-chart-dot" cx={pointX} cy={pointY} r={5} />
                </>}
            </svg>}

            {point && <div
                className="backstage-glass area-chart-tooltip"
                data-below={pointY < height / 2 || undefined}
                style={{ left: Math.min(Math.max(pointX, 56), Math.max(plotWidth - 56, 56)), top: pointY }}
                aria-hidden
            >
                <Typography variant="label" bold>{formatValue(point.y)}</Typography>
                <Typography variant="caption">{Format.fullDate(point.x)}</Typography>
            </div>}
            <div className="backstage-sr-only" aria-live="polite">{readout}</div>
        </div>
    );
}

/**
 * Props for the `AreaChartSkeleton` component.
 */
export interface AreaChartSkeletonProps {

    /**
     * Height in pixels, the same as the chart's. Defaults to `200`.
     */
    height?: number;
}

/**
 * Placeholder of an `AreaChart` while its values load, as big as the chart.
 *
 * @example
 * {loading ? <AreaChartSkeleton /> : <AreaChart label="Followers over time" points={points} />}
 */
export function AreaChartSkeleton({ height = DEFAULT_HEIGHT }: AreaChartSkeletonProps) {

    return (
        <div className="backstage-area-chart-skeleton" style={{ height }}>
            <Skeleton />
        </div>
    );
}
