import { DM_Sans } from "next/font/google";
import { ToastProvider } from "../components/toast/toastContext";
import "./layout.css";

const dmSans = DM_Sans({
    subsets: ["latin"],
    style: ["normal", "italic"],
    axes: ["opsz"],
    variable: "--font-dm-sans",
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
        <html lang="es" className={dmSans.variable}>
            <head>
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css" />
                <link rel="stylesheet" href="https://use.hugeicons.com/font/icons.css" />
            </head>
            <body><ToastProvider>{children}</ToastProvider></body>
        </html>
    );
}