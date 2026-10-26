'use client';

import { Textfield } from "../components/forms/textfield";
import "./page.css";

export default function Home() {
    return <main>
        <Textfield label="Mail" placeholder="mail@example.com" type="email" />
        <Textfield label="Password" type="password" />
    </main>;
}
