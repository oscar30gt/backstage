import "./helpSettings.css";

import { Bug01Icon, GithubIcon } from "@hugeicons/core-free-icons";

import { ListItem } from "@/components/list";
import { Typography } from "@/components/typography";

/** Version of the app, as in `package.json`. */
const VERSION = "1.0.0";

/** Repository of the project. */
const REPOSITORY_URL = "https://github.com/oscar30gt/backstage";

/** People who made the app. */
const AUTHORS = [
    "Hugo García Sánchez",
    "Marco Benavides Rubia",
    "Óscar Grimal Torres",
];

/**
 * Help section of the settings: what the app is, links to its source code and to report a
 * problem, and who made it.
 */
export function HelpSettings() {

    return (
        <div className="settings-page" id="help-settings">
            <section>
                <Typography variant="subtitle" as="h2">Backstage</Typography>
                <Typography variant="caption">{`Version ${VERSION}`}</Typography>
                <Typography variant="body">
                    A social platform to discover concerts and tours. Artists publish their shows, and fans follow them, browse a feed made for them and get their tickets.
                </Typography>
            </section>

            <div className="settings-list">
                <ListItem icon={GithubIcon} href={REPOSITORY_URL} chevron>Source Code</ListItem>
                <ListItem icon={Bug01Icon} href={`${REPOSITORY_URL}/issues`} chevron>Report a Problem</ListItem>
            </div>

            <section>
                <Typography variant="subtitle" as="h2">Made by</Typography>
                <Typography variant="caption">Information Systems, University of Zaragoza</Typography>
                <ul className="help-settings-authors">
                    {AUTHORS.map((author) => <li key={author}>
                        <Typography variant="body">{author}</Typography>
                    </li>)}
                </ul>
            </section>
        </div>
    );
}
