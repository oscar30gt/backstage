// SQL fragments shared by the DAO implementations.


/** Builds a geography point from the $latitude and $longitude placeholders (ST_MakePoint takes longitude first) */
export const point = (latitude: string, longitude: string): string =>
    `ST_SetSRID(ST_MakePoint(${longitude}::float8, ${latitude}::float8), 4326)::geography`;
