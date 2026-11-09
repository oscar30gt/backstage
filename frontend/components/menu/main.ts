import { MenuContent } from "./Content";
import { MenuItem } from "./Item";
import { MenuRoot } from "./Root";
import { MenuTrigger } from "./Trigger";

/**
 * Compound component that provides a dropdown menu of actions, one level deep, that any
 * element can open.
 *
 * @example
 * <Menu.Root>
 *     <Menu.Trigger>
 *         <button type="button" aria-label="More options"><Icon icon={EllipsisIcon} /></button>
 *     </Menu.Trigger>
 *     <Menu.Content>
 *         <Menu.Item icon={SentIcon} onSelect={share}>Share Profile</Menu.Item>
 *         <Menu.Item icon={UnavailableIcon} onSelect={block}>Block @oscargt</Menu.Item>
 *     </Menu.Content>
 * </Menu.Root>
 */
export class Menu {
    private constructor() { }

    /**
     * The `Menu.Root` component holds the menu's state. It should wrap all the other menu components.
     */
    static Root = MenuRoot;

    /**
     * The `Menu.Trigger` component wraps the element that opens the menu (e.g. a `<button>`, or
     * an `IconButton`). It should be used inside `Menu.Root`.
     */
    static Trigger = MenuTrigger;

    /**
     * The `Menu.Content` component is the panel shown while the menu is open, with a
     * `Menu.Item` per action. It should be used inside `Menu.Root`.
     */
    static Content = MenuContent;

    /**
     * Performs an action when selected.
     */
    static Item = MenuItem;
}
