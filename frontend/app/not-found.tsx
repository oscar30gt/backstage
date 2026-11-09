import "./not-found.css";

import { Button } from "@/components/buttons";
import { Header, HeaderLogo } from "@/components/layout";
import { Typography } from "@/components/typography";

// ---- Vinyl ----

/** Grooves of the vinyl: radius, stroke width and opacity of each, drawn on both halves. */
const GROOVES = [
    { radius: 42, width: 1, opacity: 0.6 },
    { radius: 36, width: 1.5, opacity: 0.4 },
    { radius: 30, width: 2, opacity: 0.5 },
    { radius: 24, width: 1, opacity: 0.3 },
];

/**
 * Spinning vinyl record, standing for the `0` of the 404.
 */
function Vinyl() {

    return (
        <svg viewBox="0 0 100 100" className="vinyl" role="img" aria-label="0">
            <circle cx="50" cy="50" r="48" fill="#fff" />
            <circle cx="50" cy="50" r="15" fill="#000" />
            {GROOVES.map(({ radius, width, opacity }) => <g key={radius} fill="none" stroke="#000" strokeWidth={width} opacity={opacity}>
                <path d={`M 50 ${50 - radius} A ${radius} ${radius} 0 0 1 ${50 + radius} 50`} />
                <path d={`M 50 ${50 + radius} A ${radius} ${radius} 0 0 1 ${50 - radius} 50`} />
            </g>)}
        </svg>
    );
}

// ---- Page ----

/**
 * Shown for any URL that isn't a page: a big 404 with a spinning vinyl as its `0`, and a way home.
 */
export default function Page() {

    return (
        <div id="not-found-page">
            <Header><HeaderLogo /></Header>

            <main>
                <div className="hero">
                    <span className="digit">4</span>
                    <Vinyl />
                    <span className="digit">4</span>
                </div>
                <Typography variant="subtitle" className="message">Page not found.</Typography>
                <Button label="Go Back Home" href="/" variant="secondary" />
            </main>
        </div>
    );
}
