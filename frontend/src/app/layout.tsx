import "./layout.css";

import { DM_Sans, Roboto_Mono } from "next/font/google";
import { type ReactNode } from "react";

import favicon from "@/assets/favicon.png";
import faviconAlt from "@/assets/favicon-alt.png";
import { PostCacheProvider } from "@/contexts/post-cache-context";
import { SessionProvider } from "@/contexts/session-context";
import { UserCacheProvider } from "@/contexts/user-cache-context";

const dmSans = DM_Sans({
    subsets: ["latin"],
    style: ["normal", "italic"],
    axes: ["opsz"],
    variable: "--font-dm-sans",
});

const robotoMono = Roboto_Mono({
    subsets: ["latin"],
    style: ["normal", "italic"],
    weight: ["600"],
    variable: "--font-roboto-mono",
});

export const metadata = {
    title: "Backstage",
    // iOS turns numbers, dates and addresses into links, which changes the page React hydrates
    formatDetection: { telephone: false, date: false, address: false, email: false },
    icons: {
        icon: [
            { url: favicon.src, media: "(prefers-color-scheme: light)" },
            { url: faviconAlt.src, media: "(prefers-color-scheme: dark)" },
        ],
    },
};

/**
 * Props for the `RootLayout` component.
 */
export interface RootLayoutProps {

    /**
     * The page being shown.
     */
    children: ReactNode;
}

/**
 * Wraps every page: the fonts, the global styles, the profiles and posts already loaded (see
 * `UserCacheProvider` and `PostCacheProvider`), the logged in user (see `SessionProvider`) and
 * the `<html>` around them.
 */
export default function RootLayout({ children }: RootLayoutProps) {

    // iOS Safari enlarges some texts on its own in landscape, so they end up bigger than the
    // rest; 100% keeps every text at its size. Inline because the CSS build drops the
    // `-webkit-` version, the only one iOS reads
    return (
        <html lang="en" className={`${dmSans.variable} ${robotoMono.variable}`} style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}>
            <body>
                <UserCacheProvider>
                    <PostCacheProvider>
                        <SessionProvider>{children}</SessionProvider>
                    </PostCacheProvider>
                </UserCacheProvider>
            </body>
        </html>
    );
}
