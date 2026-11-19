import "./not-found.css";

import Image from "next/image";

import { Button } from "@/components/buttons";
import { Header, HeaderLogo } from "@/components/layout";
import { Typography } from "@/components/typography";

import disc from "../assets/disc.png";

// ---- Vinyl ----

/**
 * Spinning vinyl record, standing for the `0` of the 404.
 */
function Vinyl() {

    return <Image src={disc} alt="0" className="vinyl" priority />;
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
                <div className="_404">
                    <span className="digit">4</span>
                    <Vinyl />
                    <span className="digit">4</span>
                </div>
                <Typography variant="label" className="message">Page not found.</Typography>
                <Button label="Go Back Home" href="/" variant="secondary" size="small"/>
            </main>
        </div>
    );
}
