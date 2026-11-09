"use client";

import { useEffect, useState } from "react";

import { Authentication, type AuthUser } from "@/lib/supabase/authentication";

/**
 * Hook that gives the user of the session, for its email and login options. It's read from the
 * browser's storage (no request), and follows the session: a just linked login option or a
 * new email shows on its own.
 *
 * @returns the user, `null` if nobody is logged in, or `undefined` while it's read.
 *
 * @example
 * const user = useAuthUser();
 * {user?.email && <Typography>{user.email}</Typography>}
 */
export function useAuthUser(): AuthUser | null | undefined {

    const [user, setUser] = useState<AuthUser | null>();
    useEffect(() => Authentication.onUserChange(setUser), []);
    return user;
}
