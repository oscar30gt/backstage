/**
 * Props for the `TextfieldLabel` component.
 */
export interface TextfieldLabelProps {

    /**
     * Id of the input it names.
     */
    htmlFor: string;

    /**
     * See `TextfieldProps`.
     */
    label?: string;

    /**
     * See `TextfieldProps`.
     */
    placeholder: string;
}

/**
 * Floating label of a field: it draws the placeholder, so it can animate into the label. With
 * both, CSS shows one or the other depending on whether the input is empty. It goes right after
 * the input, inside `.backstage-textfield`, and is styled in textfield.css. Shared by every field
 * that looks like a `Textfield`.
 *
 * @example
 * <input id={id} placeholder="" />
 * <TextfieldLabel htmlFor={id} label="Venue" placeholder="Search a venue" />
 */
export function TextfieldLabel({ htmlFor, label, placeholder }: TextfieldLabelProps) {

    // An explicit empty label: only the placeholder
    if (label === "") return <label htmlFor={htmlFor}>
        <span className="textfield-placeholder">{placeholder}</span>
    </label>;

    // Only one of them: it's used for both
    if (!label || !placeholder) return <label htmlFor={htmlFor}>
        <span>{label || placeholder}</span>
    </label>;

    return (
        <label htmlFor={htmlFor}>
            <span className="textfield-placeholder">{placeholder}</span>
            <span className="textfield-label">{label}</span>
        </label>
    );
}
