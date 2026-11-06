import Link from "next/link";
import Image from "next/image";
// Ruta actualizada: desde app/ hasta assets/
import logoFull from "../assets/logo/logo.png";
import "./not-found.css";

export default function NotFound() {
    return (
        <div className="backstage-404-page">
            {/* Cabecera con el logo arriba a la izquierda */}
            <header className="backstage-404-header">
                <Link href="/" aria-label="Volver al feed">
                    <Image
                        src={logoFull}
                        alt="Backstage Logo"
                        className="backstage-404-logo"
                        priority
                    />
                </Link>
            </header>

            {/* Contenido principal centrado */}
            <main className="backstage-404-content">
                <div className="backstage-404-hero">
                    <span className="backstage-404-number">4</span>
                    
                    <div className="backstage-404-vinyl-wrapper">
                        {/* SVG del vinilo estilizado */}
                        <svg viewBox="0 0 100 100" className="backstage-404-vinyl" aria-label="0">
                            {/* Disco blanco base */}
                            <circle cx="50" cy="50" r="48" fill="#ffffff" />
                            {/* Agujero central negro */}
                            <circle cx="50" cy="50" r="15" fill="#000000" />
                            
                            {/* Simulación de los surcos/reflejos del vinilo */}
                            <path d="M 50 8 A 42 42 0 0 1 92 50" fill="none" stroke="#000000" strokeWidth="1" opacity="0.6" />
                            <path d="M 50 14 A 36 36 0 0 1 86 50" fill="none" stroke="#000000" strokeWidth="1.5" opacity="0.4" />
                            <path d="M 50 20 A 30 30 0 0 1 80 50" fill="none" stroke="#000000" strokeWidth="2" opacity="0.5" />
                            <path d="M 50 26 A 24 24 0 0 1 74 50" fill="none" stroke="#000000" strokeWidth="1" opacity="0.3" />
                            
                            <path d="M 50 92 A 42 42 0 0 1 8 50" fill="none" stroke="#000000" strokeWidth="1" opacity="0.6" />
                            <path d="M 50 86 A 36 36 0 0 1 14 50" fill="none" stroke="#000000" strokeWidth="1.5" opacity="0.4" />
                            <path d="M 50 80 A 30 30 0 0 1 20 50" fill="none" stroke="#000000" strokeWidth="2" opacity="0.5" />
                            <path d="M 50 74 A 24 24 0 0 1 26 50" fill="none" stroke="#000000" strokeWidth="1" opacity="0.3" />
                        </svg>
                    </div>

                    <span className="backstage-404-number">4</span>
                </div>

                <p className="backstage-404-text">Page not found.</p>

                <Link href="/" className="backstage-404-btn">
                    Go Back Home
                </Link>
            </main>
        </div>
    );
}