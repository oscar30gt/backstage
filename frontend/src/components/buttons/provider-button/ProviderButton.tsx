import "./providerButton.css";

import { Google_Sans } from "next/font/google";
import Image from "next/image";

import googleLogo from "../../../assets/brands/google-logo.png";
import spotifyLogo from "../../../assets/brands/spotify-logo.png";

/**
 * Google's guidelines require Google Sans Medium on its button.
 * next/font bundles it with the app at build time, so it isn't fetched from Google on each visit.
 *
 * next/font has no metrics for Google Sans, so it can't size-match a fallback font and warns.
 * `adjustFontFallback: false` skips that and uses the plain `fallback` fonts while it loads.
 */
const googleSans = Google_Sans({
    weight: "500",
    subsets: ["latin"],
    adjustFontFallback: false,
    fallback: ["Roboto", "Arial", "sans-serif"],
});

/**
 * What changes between providers. Colors live in providerButton.css, under `data-provider`.
 */
const PRESETS = {
    // Spotify's font (Spotify Mix) is not available as a web font, so it keeps the app font
    // For future updates, this should be changed if possible
    spotify: { text: "Continue with Spotify", logo: spotifyLogo, fontClass: "" },
    google: { text: "Continue with Google", logo: googleLogo, fontClass: googleSans.className },
};

/**
 * Props for the `ProviderButton` component.
 */
export interface ProviderButtonProps {

    /**
     * External account it logs in with. Sets its logo, text, colors and font.
     */
    provider: keyof typeof PRESETS;

    /**
     * Called when clicked.
     */
    onClick?: () => void;

    /**
     * Greys it out and stops it from being clicked.
     */
    disabled?: boolean;

    /**
     * Extra classes for the button.
     */
    className?: string;
}

/**
 * "Continue with Google / Spotify" button, styled after each brand's guidelines
 * while keeping a consistent look with the rest of the app.
 *
 * @example
 * <ProviderButton provider="google" onClick={() => logInWith("google")} />
 */
export function ProviderButton({ provider, onClick, disabled = false, className = "" }: ProviderButtonProps) {

    const { text, logo, fontClass } = PRESETS[provider];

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
            <span>{text}</span>
        </button>
    );
}
