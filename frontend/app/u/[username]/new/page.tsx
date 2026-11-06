"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { FormError } from "../../../../components/forms/formError";
import { Header } from "../../../../components/layout/header/header";
import { HeaderButton } from "../../../../components/layout/header/headerButton";
import { Typography } from "../../../../components/typography";
import { useProfile } from "../../../../hooks/useProfile";
import { API, ApiError } from "../../../../lib/api/endpoints";
import { errorMessage } from "../../../login/flow";
import { CreatePostForm } from "../components/createPostForm";
import "../page.css";

export default function NewPostPage() {
    const { username } = useParams<{ username: string }>();
    const router = useRouter();
    const [me] = useProfile();
    const [artist, setArtist] = useState<boolean>();
    const [error, setError] = useState("");

    useEffect(() => {
        if (me === undefined) return;
        if (me === null) {
            router.replace("/login");
            return;
        }
        if (me.username !== username) {
            router.replace(`/u/${me.username}/new`);
            return;
        }
        API.getMyArtistProfile()
            .then(() => setArtist(true))
            .catch(error => {
                if (!(error instanceof ApiError && error.status === 404)) setError(errorMessage(error));
                setArtist(false);
            });
    }, [me, router, username]);

    if (artist !== true) return <main id="new-post-page">
        <Header />
        <FormError message={error} />
        {!error && <Typography>Loading...</Typography>}
    </main>;

    return <main id="new-post-page">
        <Header>
            <HeaderButton icon={ArrowLeft01Icon} label="Back to profile" onClick={() => router.push(`/u/${username}`)} />
        </Header>
        <div className="new-post-content">
            <Typography variant="headline">New Post</Typography>
            <CreatePostForm
                onCancel={() => router.push(`/u/${username}`)}
                onCreated={async (createdPost) => {
                    try {
                        const { dates } = await API.listPostDates(createdPost.id, { limit: 10 });
                        if (dates.length === 1 && dates[0]?.id) {
                            router.push(`/concert/${dates[0].id}?postId=${createdPost.id}`);
                            return;
                        }
                    } catch {
                    }
                    router.push(`/u/${username}`);
                }}
            />
        </div>
    </main>;
}
