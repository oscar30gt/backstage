/**
 * Text to show for a caught error.
 */
export const errorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "Something went wrong, try again";
