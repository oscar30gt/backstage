import "../../menu/menuContent.css";
import "../../menu/menuItem.css";
import "./optionList.css";

import { Tick02Icon } from "@hugeicons/core-free-icons";

import { Icon } from "@/components/icon";
import { Typography } from "@/components/typography";

/**
 * An option of a field with a list of them (`Combobox`, `Select`).
 */
export interface FieldOption {

    /**
     * What's given to `onChange` when it's picked. Unique among the options.
     */
    value: string;

    /**
     * Text shown, and matched against what's typed in a `Combobox`.
     */
    label: string;
}

/**
 * Props for the `OptionList` component.
 */
export interface OptionListProps {

    /**
     * Id of the list. Each option's id is this plus `-` and its index, for `aria-activedescendant`.
     */
    id: string;

    /**
     * Options shown, top to bottom.
     */
    options: FieldOption[];

    /**
     * `value` of the picked option, which gets a check, or `null` for none.
     */
    value: string | null;

    /**
     * Index of the highlighted option, moved with the arrows or the pointer.
     */
    active: number;

    /**
     * Called with the option pressed.
     */
    onPick: (option: FieldOption) => void;

    /**
     * Called with the index of the option under the pointer.
     */
    onActivate: (index: number) => void;

    /**
     * Shown instead of the options when there are none.
     */
    emptyText?: string;
}

/**
 * List of options under a field, looking like a context menu (see `Menu.Content`). The field
 * keeps the focus: the highlighted option is `active`, and presses on the options don't take
 * the focus away from it. Only render it while open.
 *
 * @example
 * {open && <OptionList id={listId} options={options} value={value} active={active}
 *     onPick={pick} onActivate={setActive} />}
 */
export function OptionList({ id, options, value, active, onPick, onActivate, emptyText }: OptionListProps) {

    return (
        <ul className="backstage-glass backstage-menu-content backstage-option-list" id={id} role="listbox" data-align="start">
            {options.map((option, index) => <li
                key={option.value}
                id={`${id}-${index}`}
                className="backstage-menu-item"
                role="option"
                aria-selected={option.value === value}
                data-active={index === active || undefined}
                // Before the field's blur, which would close the list first
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(option)}
                onMouseEnter={() => onActivate(index)}
            >
                <span className="option-check">{option.value === value && <Icon icon={Tick02Icon} size="s" />}</span>
                <Typography variant="label">{option.label}</Typography>
            </li>)}
            {options.length === 0 && <li className="option-list-empty" aria-live="polite">
                <Typography variant="caption">{emptyText ?? ""}</Typography>
            </li>}
        </ul>
    );
}
