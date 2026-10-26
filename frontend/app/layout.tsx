import "./layout.css";

export const metadata = { title: "Backstage" };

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