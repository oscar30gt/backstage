"use client";

import "./imagePicker.css";

import { Cancel01Icon, Image01Icon } from "@hugeicons/core-free-icons";
import { type CSSProperties, useRef, useState } from "react";

import { Icon } from "@/components/icon";

/**
 * Props for the `ImagePicker` component.
 */
export interface ImagePickerProps {

    /**
     * Text next to the preview, e.g. "Profile Picture (optional)". Clicking it opens the picker too.
     */
    label: string;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;

    // ---- Picture ----

    /**
     * URL of the current picture: a web URL or one given by `onPick`. Without it, an icon is shown.
     */
    value?: string | null;

    /**
     * Called with a local URL (`blob:`) of the picked file. It works anywhere in the page, as
     * `src` or with `fetch`, until the next pick. Picking the same file again calls it again.
     */
    onPick: (url: string) => void;

    /**
     * Shows a button to remove the picture while there is one, even if it doesn't load.
     */
    onClear?: () => void;

    // ---- State ----

    /**
     * Shows a spinner over the preview and blocks picking, e.g. while the picture is saved.
     */
    busy?: boolean;

    /**
     * Stops the user from picking.
     */
    disabled?: boolean;

    // ---- Styling ----

    /**
     * Width / height of the preview, e.g. `1` square, `16 / 9` wide. Only for looks:
     * the picture is shown covering it, the file isn't cropped.
     */
    ratio?: number;

    /**
     * Round preview: a circle with `ratio` 1, an ellipse otherwise.
     */
    round?: boolean;
}

/**
 * Picture field: a preview with the label beside it. Clicking either opens the device's
 * picker (camera roll on phones). It only picks: it gives a local URL of the file, and
 * processing or uploading it is up to the caller.
 *
 * @example
 * <ImagePicker label="Profile Picture (optional)" value={avatar} onPick={setAvatar} round />
 * <ImagePicker label="Cover" value={cover} onPick={setCover} onClear={() => setCover(null)} ratio={16 / 9} />
 */
export function ImagePicker({
    label,
    className = "",
    value,
    onPick,
    onClear,
    busy = false,
    disabled = false,
    ratio = 1,
    round = false,
}: ImagePickerProps) {

    // Last URL given, freed on the next pick so replaced files don't stay in memory
    const lastUrl = useRef<string | null>(null);

    // A URL that fails (e.g. an old provider picture) shows the icon instead of a broken image
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const showImage = !!value && value !== failedSrc;

    function pick(file: File) {
        if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
        lastUrl.current = URL.createObjectURL(file);
        onPick(lastUrl.current);
    }

    return (
        <div
            className={`backstage-image-picker ${className}`.trim()}
            data-busy={busy || undefined}
            data-disabled={disabled || undefined}
            style={{ "--image-picker-ratio": ratio } as CSSProperties}
        >
            <label>
                <input
                    type="file"
                    accept="image/*"
                    disabled={disabled || busy}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        // Emptied, so picking the same file again still fires a change
                        e.target.value = "";
                        if (file) pick(file);
                    }}
                />
                <span className="image-picker-preview" data-round={round || undefined}>
                    {showImage && <img src={value} alt="" onError={() => setFailedSrc(value)} />}
                    <span className="image-picker-badge"><Icon icon={Image01Icon} /></span>
                    {busy && <span className="image-picker-spinner" aria-hidden="true" />}
                </span>
                <span className="image-picker-text">{label}</span>
            </label>

            {/* Also when the picture doesn't load, so a broken one can be removed */}
            {onClear && value && !busy && !disabled && <button type="button" className="image-picker-clear" aria-label="Remove picture" onClick={onClear}>
                <Icon icon={Cancel01Icon} size="s" />
            </button>}
        </div>
    );
}
