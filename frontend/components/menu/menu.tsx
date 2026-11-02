import { MenuContent } from "./menuContent";
import { MenuItem } from "./menuItem";
import { MenuRoot } from "./menuRoot";
import { MenuTrigger } from "./menuTrigger";

/**
 * Dropdown menu of actions, one level deep, that any element can open. Built from parts:
 * - `Menu.Root` holds the state and wraps the rest.
 * - `Menu.Trigger` wraps the element that opens it (e.g. a `<button>`, or a `HeaderButton`).
 * - `Menu.Content` is the panel, with a `Menu.Item` per action.
 *
 * @example
 * <Menu.Root>
 *     <Menu.Trigger>
 *         <button type="button" aria-label="More options"><i className="hgi hgi-stroke hgi-rounded hgi-ellipsis" /></button>
 *     </Menu.Trigger>
 *     <Menu.Content>
 *         <Menu.Item icon="sent" onSelect={share}>Share Profile</Menu.Item>
 *         <Menu.Item icon="unavailable" onSelect={block}>Block @oscargt</Menu.Item>
 *     </Menu.Content>
 * </Menu.Root>
 */
export class Menu {
    private constructor() { }

    static Root = MenuRoot;
    static Trigger = MenuTrigger;
    static Content = MenuContent;
    static Item = MenuItem;
}
