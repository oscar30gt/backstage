import Image from "next/image";
import { Google_Sans } from "next/font/google";
import googleLogo from "../assets/google-logo.png";
import spotifyLogo from "../assets/spotify-logo.png";
import "./providerButton.css";

/**
 * Google's guidelines require Google Sans Medium on its button.
 * next/font bundles it with the app at build time, so it isn't fetched from Google on each visit.
 */
const googleSans = Google_Sans({ weight: "500", subsets: ["latin"] });

/** What changes between providers. Colors live in providerButton.css, under `data-provider`. */
const PRESETS = {
    google: { name: "Google", logo: googleLogo, fontClass: googleSans.className },
    // Spotify's font (Spotify Mix) can't be bundled, so it keeps the app font
    spotify: { name: "Spotify", logo: spotifyLogo, fontClass: "" },
};

/** Props of {@link ProviderButton}. */
export interface ProviderButtonProps {
    /** External account it logs in with. Sets its logo, text, colors and font. */
    provider: "google" | "spotify";
    /** Called when clicked. */
    onClick?: () => void;
    /** Greys it out and stops it from being clicked. */
    disabled?: boolean;
    /** Extra classes for the button. */
    className?: string;
}

/**
 * "Continue with Google / Spotify" button, styled after each brand's guidelines.
 * It only looks the part: what happens on click is up to `onClick`.
 *
 * @example
 * <ProviderButton provider="google" onClick={() => logInWith("google")} />
 */
export function ProviderButton({ provider, onClick, disabled = false, className = "" }: ProviderButtonProps) {
    const { name, logo, fontClass } = PRESETS[provider];

    return (
        <button
            type="button" // Inside a form, a plain button would submit it
            className={`backstage-provider-button ${fontClass} ${className}`.trim()}
            data-provider={provider}
            disabled={disabled}
            onClick={onClick}
        >
            {/* Decorative: the text already names the provider */}
            <Image src={logo} alt="" width={18} height={18} />
            <span>Continue with {name}</span>
        </button>
    );
}
