import { useId } from "react";
import "./textfield.css";

export interface TextfieldProps {
    label?: string;
    className?: string;
    disabled?: boolean;
    placeholder?: string;

    value?: string;
    onChange?: (value: string) => void;

    type?: "text" | "password" | "email" | "number";
}

export function Textfield({
    label,
    className = "",
    disabled = false,
    placeholder = "",
    value,
    onChange,
    type = "text",
}: TextfieldProps) {
    const classes = `backstage-textfield ${className}`.trim();
    const id = useId();

    return (
        <div className={classes} data-filled={value ? "" : undefined}>
            <input
                id={id}
                type={type}
                placeholder="" // Needed for (:placeholder-shown) to work
                disabled={disabled}
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
            />
            <label htmlFor={id}>
                {label && placeholder ? (
                    <>
                        <span className="placeholder">{placeholder}</span>
                        <span className="label">{label}</span>
                    </>
                ) : (
                    <span>{label ?? placeholder}</span>
                )}
            </label>
        </div>
    );
}