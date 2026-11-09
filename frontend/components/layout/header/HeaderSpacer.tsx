/**
 * Empty space of a `Header` that takes all the room left, pushing what comes after it to the
 * right. Several of them share the room equally. Styled in header.css.
 *
 * @example
 * <Header>
 *     <HeaderLogo />
 *     <HeaderSpacer />
 *     <IconButton icon={Settings02Icon} label="Settings" href="/settings" />
 * </Header>
 */
export function HeaderSpacer() {

    return <span className="backstage-header-spacer" aria-hidden="true" />;
}
