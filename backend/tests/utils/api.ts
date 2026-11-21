// Serves the app on a random port while the tests of a file run, and sends requests to it.

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll } from "vitest";
import app from "../../src/app.ts";
import type { ArtistVO } from "../../src/persistence/tables/artists.ts";
import type { UserVO } from "../../src/persistence/tables/users.ts";

// What the API should answer about a user, written by hand to check the routes

/** The public profile of a user */
export const profile = ({ username, name, avatarUrl }: UserVO) => ({ username, name, avatarUrl });

/** The profile of a user, as admins see it */
export const moderated = (user: UserVO) => ({ ...profile(user), isAdmin: user.isAdmin, isBanned: user.isBanned });

/** The account of a user, as the user sees it */
export const account = (user: UserVO, isArtist = false) => ({ ...profile(user), isAdmin: user.isAdmin, isArtist, settings: user.settings });

/** A date as JSON shows it, e.g. 2024-05-02T09:30:00.000Z */
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

/** The artist profile of a user, with its number of followers */
export const artist = (vo: ArtistVO, followers = 0) => ({ ...vo, followers });

export type ApiResponse = {

    /** HTTP status code */
    status: number;

    /** The JSON body, or null if there is none (e.g. 204) */
    body: any;
};

export type RequestOptions = {

    /** Sent as `Authorization: Bearer <token>`. With the Supabase mock, the token is an auth id */
    token?: string;

    /** Sent as JSON */
    body?: unknown;
};

export type Request = (method: string, path: string, options?: RequestOptions) => Promise<ApiResponse>;

/**
 * Starts the app before the tests of the file and stops it after them.
 * Call it once, at the top of the file.
 * @returns a function that sends a request to a path under /api (e.g. "/users/me")
 */
export function startApi(): Request {
    let server: Server;
    let base = "";

    beforeAll(async () => {
        server = await new Promise<Server>(resolve => {
            const listening = app.listen(0, () => resolve(listening));
        });
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
    });

    afterAll(async () => {
        // fetch keeps connections open, which would make close() wait for them
        server.closeAllConnections();
        await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
    });

    return async (method, path, { token, body } = {}) => {
        const headers: Record<string, string> = {};
        if (token !== undefined) headers.authorization = `Bearer ${token}`;
        if (body !== undefined) headers["content-type"] = "application/json";

        const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        const text = await res.text();
        return { status: res.status, body: text === "" ? null : JSON.parse(text) };
    };
}
