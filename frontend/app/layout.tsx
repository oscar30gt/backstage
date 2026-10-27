import "./layout.css";

export const metadata = { 
    title: "Backstage",
    icons: {
      icon: [
        { url: "/favicon.png", media: "(prefers-color-scheme: light)" },
        { url: "/favicon-alt.png", media: "(prefers-color-scheme: dark)" },
      ],
    },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="es">
            <head>
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css" />
            </head>
            <body>{children}</body>
        </html>
    );
}