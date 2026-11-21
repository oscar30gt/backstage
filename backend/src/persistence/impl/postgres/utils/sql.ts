// SQL fragments shared by the DAO implementations.


/** The ILIKE pattern that matches any text containing the given one, taken literally */
export const contains = (text: string): string => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

/** The ILIKE pattern that matches any text starting with the given one, taken literally */
export const startsWith = (text: string): string => `${text.replace(/[\\%_]/g, "\\$&")}%`;


/** Builds a geography point from the $latitude and $longitude placeholders (ST_MakePoint takes longitude first) */
export const point = (latitude: string, longitude: string): string =>
    `ST_SetSRID(ST_MakePoint(${longitude}::float8, ${latitude}::float8), 4326)::geography`;
