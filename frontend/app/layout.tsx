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
    icons: {
        icon: [
            { url: "/favicon.png?v=2", media: "(prefers-color-scheme: light)" },
            { url: "/favicon-alt.png?v=2", media: "(prefers-color-scheme: dark)" },
        ],
    },
};

export default function RootLayout({ children }: { children: React.ReactNode; }) {
    return (
        // iOS Safari enlarges some texts on its own in landscape, so they end up bigger than the
        // rest; 100% keeps every text at its size. Inline because the CSS build drops the
        // `-webkit-` version, the only one iOS reads
        <html lang="es" className={`${dmSans.variable} ${courierPrime.variable}`} style={{ WebkitTextSizeAdjust: "100%", textSizeAdjust: "100%" }}>
            <head>
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css" />
            </head>
            <body>{children}</body>
        </html>
    );
}