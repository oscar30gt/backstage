import "./bubblePicker.css";

import { SlideItem } from "@/components/animation";
import { Typography } from "@/components/typography";

/**
 * Props for the `BubblePicker` component.
 */
export interface BubblePickerProps {

    /**
     * Name of the group for screen readers, e.g. `"Genres"`.
     */
    label: string;

    /**
     * Texts to pick from, each shown as a bubble. Unique.
     */
    options: string[];

    /**
     * The picked ones, in the order they were picked.
     */
    values: string[];

    /**
     * Called with the picked ones each time a bubble is pressed.
     */
    onChange: (values: string[]) => void;

    /**
     * How many can be picked:
     *
     * - `1`: picking one deselects the other.
     * - `2` or more: once reached, the rest are disabled until one is deselected. How many
     *   are picked is counted below.
     *
     * Defaults to any number of them, without a counter.
     */
    max?: number;

    /**
     * Inside a `SlideStage`, gap in the stagger between bubbles (see `SlideItem`). The counter
     * slides after them, at `options.length * stagger`. Defaults to `0`, all at once.
     */
    stagger?: number;
}

/**
 * Bubbles to pick one or some of a few texts, e.g. genres. Pressing a picked one deselects it.
 * It doesn't keep its own state: the parent passes `values` and updates it in `onChange`.
 *
 * @example
 * <BubblePicker label="Genres" options={GENRES} values={genres} onChange={setGenres} max={3} />
 */
export function BubblePicker({ label, options, values, onChange, max = Infinity, stagger = 0 }: BubblePickerProps) {

    const single = max === 1;
    const full = !single && values.length >= max;

    function toggle(option: string) {
        if (values.includes(option)) onChange(values.filter((other) => other !== option));
        else if (single) onChange([option]);
        else if (!full) onChange([...values, option]);
    }

    return (
        <div className="backstage-bubble-picker" role="group" aria-label={label}>
            <div className="bubble-picker-list">
                {options.map((option, i) => {
                    const selected = values.includes(option);
                    return <SlideItem key={option} index={i * stagger}>
                        <button
                            type="button" // Inside a form, a plain button would submit it
                            className="bubble-picker-bubble"
                            disabled={!selected && full}
                            onClick={() => toggle(option)}
                            aria-pressed={selected}
                        >
                            <Typography variant="label">{option}</Typography>
                        </button>
                    </SlideItem>;
                })}
            </div>
            {!single && max !== Infinity && <SlideItem index={options.length * stagger}>
                <Typography variant="label" bold>{`${values.length}/${max}`}</Typography>
            </SlideItem>}
        </div>
    );
}
