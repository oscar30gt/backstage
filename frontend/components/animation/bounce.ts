import "./bounce.css";

/**
 * Plays the bounce on an element, the same one genre bubbles do when picked. Playing it again
 * while it runs starts it over, so it can go on every click.
 *
 * @example
 * <button onClick={(event) => bounce(event.currentTarget)}>...</button>
 */
export function bounce(element: HTMLElement) {
    element.classList.remove("backstage-bounce");
    // Reading the layout makes the browser apply the removal, so adding it back restarts it
    void element.offsetWidth;
    element.classList.add("backstage-bounce");
}
