"use client";

import { AlertCircleIcon, Cancel01Icon, SentIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type FormEvent, type KeyboardEvent, type RefObject, useState } from "react";

import { Icon } from "@/components/icon";
import { Notification } from "@/components/notification";
import { Typography } from "@/components/typography";
import { API, ApiError } from "@/lib/api/endpoints";
import { type AccountRes, type CommentRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";

/** Longest comment the backend takes. */
const MAX_LENGTH = 2000;

/** Clear message for the errors sending a comment can run into, the rest keep the backend's message. */
function commentError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to comment";
        if (e.status === 403) return "Comments are turned off on this post";
        if (e.status === 404) return "This post or comment no longer exists";
    }
    return errorMessage(e);
}

/** Makes the field as tall as its text, up to the most its CSS allows. */
function fitHeight(field: HTMLTextAreaElement) {
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
}

/**
 * Props for the `CommentField` component.
 */
export interface CommentFieldProps {

    /**
     * Id of the post commented on.
     */
    postId: number;

    /**
     * Whether the post takes comments. Without them, it only says so.
     */
    enabled: boolean;

    /**
     * The logged in user, `null` when logged out (pressing it goes to the login), `undefined` while loading.
     */
    me: AccountRes | null | undefined;

    /**
     * Comment it replies to, `null` for a new one.
     */
    replyingTo: CommentRes | null;

    /**
     * Called by its ✕, to stop replying.
     */
    onCancelReply: () => void;

    /**
     * Called with the comment once it's sent.
     */
    onSent: (comment: CommentRes) => void;

    /**
     * Ref of the text field, to focus it.
     */
    inputRef: RefObject<HTMLTextAreaElement | null>;
}

/**
 * Field at the bottom of a `CommentsSheet` to write a comment, or a reply to `replyingTo`, as
 * its placeholder says. It grows with the text, and sends it with its button, or with Enter on a
 * keyboard (Shift+Enter for a new line). It goes in a `BottomActions`, so it floats at the bottom.
 *
 * @example
 * <BottomActions>
 *     <CommentField postId={post.id} enabled me={me} replyingTo={null} onCancelReply={stop} onSent={show} inputRef={field} />
 * </BottomActions>
 */
export function CommentField({ postId, enabled, me, replyingTo, onCancelReply, onSent, inputRef }: CommentFieldProps) {

    const router = useRouter();
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    if (!enabled) return <Typography variant="caption" align="center" className="comment-field-off">Comments are turned off</Typography>;

    const content = text.trim();

    async function send(e?: FormEvent) {
        e?.preventDefault();
        if (!content || sending) return;
        setSending(true);
        try {
            const { comment } = await API.commentOnPost(postId, { content, parent: replyingTo?.id ?? null });
            setText("");
            if (inputRef.current) {
                inputRef.current.value = "";
                fitHeight(inputRef.current);
            }
            onSent(comment);
        } catch (e) {
            setError(commentError(e));
        } finally {
            setSending(false);
        }
    }

    /** Enter sends on a keyboard. On a touch screen it's the new line, as there's the button. */
    function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
        if (matchMedia("(pointer: coarse)").matches) return;
        e.preventDefault();
        send();
    }

    return (
        <>
            <form className="comment-field" onSubmit={send} aria-busy={sending || undefined}>
                <textarea
                    ref={inputRef}
                    rows={1}
                    maxLength={MAX_LENGTH}
                    value={text}
                    placeholder={replyingTo ? `Replying to @${replyingTo.author}` : "Write a comment..."}
                    aria-label={replyingTo ? `Reply to @${replyingTo.author}` : "Write a comment"}
                    enterKeyHint="send"
                    // Commenting needs a session: without one, it goes to the login instead
                    onFocus={() => { if (me === null) router.push("/login"); }}
                    onChange={(e) => {
                        setText(e.target.value);
                        fitHeight(e.target);
                    }}
                    onKeyDown={onKeyDown}
                />
                {replyingTo && <button type="button" className="comment-field-button" aria-label="Stop replying" title="Stop replying" onClick={onCancelReply}>
                    <Icon icon={Cancel01Icon} size="s" />
                </button>}
                {content && <button type="submit" className="comment-field-button" data-send disabled={sending} aria-label="Send" title="Send">
                    <Icon icon={SentIcon} size="s" />
                </button>}
            </form>

            {error && <Notification label={error} icon={AlertCircleIcon} destructive onClose={() => setError("")} />}
        </>
    );
}
