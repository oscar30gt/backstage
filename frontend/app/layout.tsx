import { ReactNode } from "react";
import { Courier_Prime, DM_Sans } from "next/font/google";
import "./layout.css";

const dmSans = DM_Sans({
    subsets: ["latin"],
    style: ["normal", "italic"],
    axes: ["opsz"],
    variable: "--font-dm-sans",
});

const courierPrime = Courier_Prime({
    subsets: ["latin"],
    style: ["normal", "italic"],
    weight: ["400", "700"],
    variable: "--font-courier-prime",
});

export const metadata = {
    title: "Backstage",
    // iOS turns numbers, dates and addresses into links, which changes the page React hydrates
    formatDetection: { telephone: false, date: false, address: false, email: false },
    icons: {
        icon: [
            { url: "/favicon.png?v=2", media: "(prefers-color-scheme: light)" },
            { url: "/favicon-alt.png?v=2", media: "(prefers-color-scheme: dark)" },
        ],
    },
};

/**
 * Props of `RootLayout`.
 */
export interface RootLayoutProps {

    /**
     * The page being shown.
     */
    children: ReactNode;
}

/**
 * Wraps every page: the fonts, the global styles and the `<html>` around them.
 */
export default function RootLayout({ children }: RootLayoutProps) {

    // iOS Safari enlarges some texts on its own in landscape, so they end up bigger than the
    // rest; 100% keeps every text at its size. Inline because the CSS build drops the
    // `-webkit-` version, the only one iOS reads
    return <html lang="en" className={`${dmSans.variable} ${courierPrime.variable}`} style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}>
        <body>{children}</body>
    </html>;
}
