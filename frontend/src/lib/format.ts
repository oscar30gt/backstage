/**
 * Formats shown across the app. They all use the same English locale as the UI, not the
 * device's: pages are rendered on the server first, and a different text on the device (e.g.
 * `4K` against `4 mil`) breaks hydration.
 */
export class Format {

    /** Locale of every format. */
    private static readonly LOCALE = "en-US";

    /** Counts in short, e.g. `20M`. */
    private static readonly COUNT = new Intl.NumberFormat(Format.LOCALE, { notation: "compact" });

    /** Month and day, e.g. `August 21`. */
    private static readonly DAY = new Intl.DateTimeFormat(Format.LOCALE, { month: "long", day: "numeric" });

    /** Month, day and year, e.g. `August 21, 2026`. */
    private static readonly FULL_DATE = new Intl.DateTimeFormat(Format.LOCALE, { month: "long", day: "numeric", year: "numeric" });

    /** Month, day and year in numbers, e.g. `08/21/2026`. */
    private static readonly NUMERIC_DATE = new Intl.DateTimeFormat(Format.LOCALE, { month: "2-digit", day: "2-digit", year: "numeric" });

    /** Hour and minutes, e.g. `8:00 PM`. */
    private static readonly TIME = new Intl.DateTimeFormat(Format.LOCALE, { hour: "numeric", minute: "2-digit" });

    /** Short month, e.g. `Aug`. */
    private static readonly SHORT_MONTH = new Intl.DateTimeFormat(Format.LOCALE, { month: "short" });

    private constructor() { }

    /**
     * A count in short, e.g. `4012` as `4K`.
     */
    static count(value: number) {
        return Format.COUNT.format(value);
    }

    /**
     * Month and day of a date, e.g. `"August 21"`.
     */
    static day(date: string | Date) {
        return Format.DAY.format(new Date(date));
    }

    /**
     * Month, day and year of a date, e.g. `"August 21, 2026"`.
     */
    static fullDate(date: string | Date) {
        return Format.FULL_DATE.format(new Date(date));
    }

    /**
     * Month, day and year of a date in numbers, e.g. `"08/21/2026"`.
     */
    static numericDate(date: string | Date) {
        return Format.NUMERIC_DATE.format(new Date(date));
    }

    /**
     * Short month of a date, in lowercase, e.g. `"aug"`.
     */
    static shortMonth(date: string | Date) {
        return Format.SHORT_MONTH.format(new Date(date)).toLowerCase().replace(".", "");
    }

    /**
     * Short month and day of a date, in lowercase, e.g. `"aug 21"`.
     */
    static shortDay(date: string | Date) {
        const day = new Date(date);
        return `${Format.shortMonth(day)} ${day.getDate()}`;
    }

    /**
     * Names in a list, the last one after an `&`, e.g. `"A"`, `"A & B"` or `"A, B & C"`.
     */
    static names(names: string[]) {
        if (names.length <= 1) return names[0] ?? "";
        return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
    }

    /**
     * First word of a name, e.g. to greet the user. Empty if there is none.
     */
    static firstName(name: string) {
        return name.trim().split(/\s+/)[0] ?? "";
    }

    /**
     * How long ago something happened, e.g. `"Just now"`, `"5m ago"`, `"19h ago"`, `"3d ago"`,
     * `"Last week"` or `"3w ago"`. Older than that, its day (`"August 21"`), with the year when
     * it isn't this one. It depends on the time it's called: only for what's shown on the device.
     */
    static timeAgo(date: string | Date) {
        const then = new Date(date);
        const minutes = Math.floor((Date.now() - then.getTime()) / 60_000);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        const weeks = Math.floor(days / 7);

        if (minutes < 1) return "Just now";
        if (hours < 1) return `${minutes}m ago`;
        if (days < 1) return `${hours}h ago`;
        if (weeks < 1) return `${days}d ago`;
        if (weeks < 2) return "Last week";
        if (weeks < 5) return `${weeks}w ago`;
        return then.getFullYear() === new Date().getFullYear() ? Format.day(then) : Format.fullDate(then);
    }

    /**
     * Hour and minutes of a date, e.g. `"8:00 PM"`. Empty without a date.
     */
    static time(date: string | Date | null | undefined) {
        return date ? Format.TIME.format(new Date(date)) : "";
    }

    /**
     * Day of the month and short month of a `YYYY-MM-DD`, for a ticket stub,
     * e.g. `{ day: "21", month: "aug" }`.
     */
    static dayAndMonth(date: string) {
        const day = new Date(`${date}T00:00`);
        return {
            day: String(day.getDate()).padStart(2, "0"),
            month: Format.shortMonth(day),
        };
    }

    /**
     * Biography of an artist as it's shown: escaped `\n` and `<br>` become line breaks, and a
     * placeholder stands in when there's none.
     */
    static biography(biography: string | null | undefined) {
        if (!biography) return "This artist has not added a biography yet.";
        return biography.replace(/\\n/g, "\n").replace(/<br\s*\/?>/gi, "\n");
    }
}
