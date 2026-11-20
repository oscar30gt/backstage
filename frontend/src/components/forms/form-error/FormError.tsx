import "./formError.css";

/**
 * Props for the `FormError` component.
 */
export interface FormErrorProps {

    /**
     * Text to show. Nothing is rendered when it's empty.
     */
    message: string;

    /**
     * Extra classes for the message.
     */
    className?: string;
}

/**
 * Error shown in a form, e.g. under its fields. It fades in when it appears,
 * and screen readers announce it right away.
 *
 * @example
 * <FormError message={error} />
 */
export function FormError({ message, className = "" }: FormErrorProps) {

    if (!message) return null;
    return <p className={`backstage-form-error ${className}`.trim()} role="alert">{message}</p>;
}
