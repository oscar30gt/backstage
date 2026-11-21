// Validation helpers shared by the routes, for the request bodies.

/**
 * Whether the value is a string with something other than whitespace.
 */
export const isNonemptyString = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
