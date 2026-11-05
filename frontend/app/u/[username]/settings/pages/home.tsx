import { useRouter } from "next/navigation";
import {
    AccessIcon, ChartLineData01Icon, InformationCircleIcon, Logout01Icon, PaintBrush01Icon,
    QuillWrite01Icon, Shield01Icon, TestTube01Icon, UserIcon, UserSettings01Icon,
} from "@hugeicons/core-free-icons";
import { FormError } from "../../../../../components/forms/formError";
import { ListItem } from "../../../../../components/list/listItem";
import { NavigationLink } from "../../../../../components/navigation/navigationLink";
import { Authentication } from "../../../../../lib/supabase/authentication";

/** Props of `SettingsHome`. */
export interface SettingsHomeProps {
    /** Error to show above the list, e.g. from coming back from linking an account. */
    error: string;
}

/**
 * First page of the settings: a link to each section, and logging out.
 */
export function SettingsHome({ error }: SettingsHomeProps) {
    const router = useRouter();

    async function logOut() {
        await Authentication.logOut();
        router.push("/");
    }

    return <>
        <FormError message={error} />
        <nav>
            <NavigationLink to="account" icon={UserIcon} chevron={false}>Account</NavigationLink>
            <NavigationLink to="privacy" icon={Shield01Icon} chevron={false}>Privacy and Security</NavigationLink>
            <NavigationLink to="accessibility" icon={AccessIcon} chevron={false}>Accessibility</NavigationLink>
            <NavigationLink to="appearance" icon={PaintBrush01Icon} chevron={false}>Appearance</NavigationLink>
            <NavigationLink to="control-panel" icon={UserSettings01Icon} chevron={false}>Control Panel</NavigationLink>
            <NavigationLink to="artist-profile" icon={QuillWrite01Icon} chevron={false}>Artist Profile</NavigationLink>
            <NavigationLink to="metrics" icon={ChartLineData01Icon} chevron={false}>Metrics</NavigationLink>
            <NavigationLink to="help" icon={InformationCircleIcon} chevron={false}>Help</NavigationLink>
            <NavigationLink to="test" icon={TestTube01Icon} chevron={false}>Test</NavigationLink>
            <ListItem icon={Logout01Icon} destructive onClick={logOut}>Log Out</ListItem>
        </nav>
    </>;
}
