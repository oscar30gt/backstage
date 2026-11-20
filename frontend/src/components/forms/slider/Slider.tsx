"use client";

import "./slider.css";

import { type CSSProperties, useId } from "react";

import { Typography } from "@/components/typography";

/** Positions along the track, enough for a smooth drag on any scale. */
const STEPS = 1000;

/**
 * How values are spread along the track, e.g. exponentially for distances. Both go from and to
 * a position between 0 (start of the track) and 1 (its end).
 */
export interface SliderScale {

    /**
     * Where a value is along the track, from 0 to 1.
     */
    toPosition: (value: number) => number;

    /**
     * The value at a position along the track, from 0 to 1.
     */
    toValue: (position: number) => number;
}

/**
 * Props for the `Slider` component.
 */
export interface SliderProps {

    /**
     * What it sets, shown above it, e.g. `"Distance"`.
     */
    label: string;

    /**
     * Its value, or the two ends of a range (two thumbs), e.g. `[50]` or `[0, 500]`.
     */
    value: [number] | [number, number];

    /**
     * Called with the new value as it's dragged, in the same shape as `value`.
     */
    onChange: (value: [number] | [number, number]) => void;

    /**
     * Lowest value, at the start of the track.
     */
    min: number;

    /**
     * Highest value, at its end.
     */
    max: number;

    /**
     * Values are rounded to multiples of it. Defaults to `1`.
     */
    step?: number;

    /**
     * How values are spread along the track. Defaults to evenly.
     */
    scale?: SliderScale;

    /**
     * The text of a value, e.g. `(km) => km + " km"`. Defaults to the number.
     */
    format?: (value: number) => string;
}

/**
 * A track with one thumb to pick a value, or two to pick a range, e.g. a distance or a price range.
 * Its label and value show above it. The thumbs are native range inputs, so it works with the
 * keyboard and screen readers.
 *
 * @example
 * <Slider label="Distance" value={[km]} onChange={([km]) => setKm(km)} min={10} max={1000} scale={EXPONENTIAL} format={(km) => `${km} km`} />
 * <Slider label="Price" value={price} onChange={setPrice} min={0} max={500} step={5} format={(euros) => `${euros} €`} />
 */
export function Slider({ label, value, onChange, min, max, step = 1, scale, format = String }: SliderProps) {

    const id = useId();
    const toPosition = (number: number) => scale ? scale.toPosition(number) : (number - min) / (max - min);
    const toValue = (position: number) => {
        const raw = scale ? scale.toValue(position) : min + position * (max - min);
        return Math.min(max, Math.max(min, Math.round(raw / step) * step));
    };

    const positions = value.map((number) => Math.round(toPosition(number) * STEPS));
    const range = value.length === 2;
    // The filled part of the track: from its start, or between the thumbs
    const fill = {
        "--slider-from": `${range ? positions[0] / STEPS * 100 : 0}%`,
        "--slider-to": `${positions[positions.length - 1] / STEPS * 100}%`,
    } as CSSProperties;

    /** Moves the thumb `index` to `position`, keeping a range's thumbs in order. */
    function move(index: number, position: number) {
        const next = [...value];
        next[index] = toValue(position / STEPS);
        if (range && next[0] > next[1]) next[index] = next[1 - index];
        onChange(next as [number] | [number, number]);
    }

    const text = value.map(format).join(" – ");

    return (
        <div className="backstage-slider" data-range={range || undefined}>
            <div className="slider-header">
                <Typography variant="label" id={`${id}-label`}>{label}</Typography>
                <Typography variant="label" className="slider-value" aria-hidden="true">{text}</Typography>
            </div>
            <div className="slider-track" style={fill}>
                {value.map((number, index) => <input
                    key={index}
                    type="range"
                    min={0}
                    max={STEPS}
                    value={positions[index]}
                    onChange={(e) => move(index, Number(e.target.value))}
                    aria-labelledby={`${id}-label`}
                    aria-valuetext={range ? `${index === 0 ? "From" : "To"} ${format(number)}` : format(number)}
                />)}
            </div>
        </div>
    );
}
