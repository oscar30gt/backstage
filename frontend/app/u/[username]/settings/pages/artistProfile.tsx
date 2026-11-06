import { ArtistProfileForm } from "../components/artistProfileForm";

/**
 * Artist Profile section of the settings: the city, genres and biography of the user's artist profile.
 */
export function ArtistProfilePage() {
    return <div className="settings-page">
        <ArtistProfileForm />
    </div>;
}
