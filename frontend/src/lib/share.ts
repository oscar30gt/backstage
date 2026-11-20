/** What `shareLink` ended up doing. */
export type ShareResult =
    /** The device's share sheet was used. */
    | "shared"
    /** There's no share sheet, so the link was copied to the clipboard. */
    | "copied"
    /** The user closed the share sheet without picking anything. */
    | "cancelled";

/**
 * Shares a link: opens the device's share sheet when it has one (mostly phones), and copies the
 * link to the clipboard when it doesn't.
 *
 * Both need a secure context: HTTPS or localhost. Testing from a phone on the local network
 * (http://192.168...) has neither, so it throws there.
 *
 * Browser only.
 *
 * @param url link to share.
 * @param title short title for the share sheet, e.g. the name of the profile.
 * @throws {Error} if the browser can neither share nor copy.
 *
 * @example
 * const result = await shareLink(`${window.location.origin}/u/oscarg`, "Óscar G");
 */
export async function shareLink(url: string, title?: string): Promise<ShareResult> {
    if (navigator.share) {
        try {
            await navigator.share({ url, title });
            return "shared";
        } catch (e) {
            // Closing the share sheet isn't an error
            if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
            throw e;
        }
    }

    if (!navigator.clipboard) throw new Error("This browser can't share links");
    await navigator.clipboard.writeText(url);
    return "copied";
}