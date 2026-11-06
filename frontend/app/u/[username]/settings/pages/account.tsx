import { Typography } from "../../../../../components/typography";

/**
 * Account section of the settings: username, profile picture, password, linked accounts, artist request and deleting the account.
 */
export function AccountPage() {
    return <div className="settings-page">
        <Typography variant="subtitle">Username</Typography>
        <Typography variant="subtitle">Profile Picture</Typography>
        <Typography variant="subtitle" className="settings-danger-zone">Danger Zone</Typography>
    </div>;
}
