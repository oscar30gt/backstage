import { type SliderScale } from "@/components/forms";

/** Shortest distance that can be picked, in km. */
export const MIN_DISTANCE_KM = 10;

/** Longest distance that can be picked, in km. */
export const MAX_DISTANCE_KM = 1000;

/** Distance picked at first, in km. */
export const DEFAULT_DISTANCE_KM = 50;

/**
 * A distance rounded to a number that reads well, finer the shorter it is:
 * e.g. `13`, `35`, `120`, `650`.
 */
function round(km: number) {
    const step = km < 20 ? 1 : km < 100 ? 5 : km < 500 ? 10 : 50;
    return Math.round(km / step) * step;
}

/**
 * Exponential scale of the distance slider: each part of the track multiplies the distance by
 * the same amount, so short distances get as much room as long ones (10, 100 and 1000 km are
 * at its start, middle and end).
 */
export const DISTANCE_SCALE: SliderScale = {
    toPosition: (km) => Math.log(km / MIN_DISTANCE_KM) / Math.log(MAX_DISTANCE_KM / MIN_DISTANCE_KM),
    toValue: (position) => round(MIN_DISTANCE_KM * (MAX_DISTANCE_KM / MIN_DISTANCE_KM) ** position),
};

/**
 * A distance as it's shown, e.g. `"50 km"`.
 */
export const formatDistance = (km: number) => `${km} km`;
