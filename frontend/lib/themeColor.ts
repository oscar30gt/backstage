// Reading the theme color of a picture from its URL, e.g. to tint the page behind a profile picture.

// ---- Helpers ----

/** Side of the thumbnail that's read. Small, so it takes well under a millisecond. */
const SAMPLE_SIZE = 32;

/** Brightest the strongest channel of a dark theme color gets (0-255), so white text reads well over it. */
const MAX_CHANNEL = 72;

/** Strongest channel of a light theme color (0-255): bright, but dark text still reads well over it. */
const LIGHT_CHANNEL = 210;

/** Average colors already read, by picture URL. Each picture is read once per page load. */
const cache = new Map<string, Promise<[number, number, number] | null>>();

/**
 * Average color of a picture as `[red, green, blue]`, counting colorful pixels more than greys,
 * or `null` if it can't be read.
 */
async function readAverageColor(url: string): Promise<[number, number, number] | null> {
    const image = new Image();
    // Without it the canvas can't be read back. Usually served from the browser's cache,
    // as the page already loaded it
    image.crossOrigin = "anonymous";
    image.src = url;
    try {
        await image.decode();
    } catch {
        return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

    let pixels: Uint8ClampedArray;
    try {
        pixels = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
    } catch {
        // The server didn't allow reading it
        return null;
    }

    let red = 0, green = 0, blue = 0, total = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], alpha = pixels[i + 3];
        // From 1 for a grey to 9 for a pure color; transparent pixels don't count
        const weight = (alpha / 255) * (1 + (Math.max(r, g, b) - Math.min(r, g, b)) / 32);
        red += r * weight;
        green += g * weight;
        blue += b * weight;
        total += weight;
    }
    if (!total) return null;
    return [red / total, green / total, blue / total];
}

// ---- Theme color ----

/**
 * A dark color that represents a picture, meant as a background behind white text, as a CSS
 * `rgb()`. Rough but fast: it averages a tiny thumbnail of the picture, counting colorful pixels
 * more than greys so a white or black background doesn't wash it out. Then it darkens it,
 * keeping its hue.
 *
 * With `light`, it's a bright color for dark text instead: brightened or darkened to the same
 * lightness whatever the picture, keeping its hue, e.g. the background of a post's ticket.
 *
 * The picture is read once per URL, so asking again (in either version) doesn't read it again.
 *
 * Browser only.
 * @returns `null` if the picture can't be read: it doesn't load, or its server doesn't allow
 * other sites to read it (CORS).
 */
export async function themeColor(url: string, { light = false } = {}): Promise<string | null> {
    let average = cache.get(url);
    if (!average) {
        average = readAverageColor(url);
        cache.set(url, average);
    }
    const color = await average;
    if (!color) return null;

    // Scaling all channels alike changes its lightness without changing its hue
    const strongest = Math.max(...color, 1);
    const scale = light ? LIGHT_CHANNEL / strongest : Math.min(1, MAX_CHANNEL / strongest);
    const [red, green, blue] = color.map((channel) => Math.round(Math.min(255, channel * scale)));
    return `rgb(${red} ${green} ${blue})`;
}

/**
 * `rgb(r g b)`, as `themeColor` gives it, as the `#rrggbb` the backend takes. Other colors stay as they are.
 */
export function toHex(color: string) {
    const channels = color.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\)$/);
    if (!channels) return color;
    return `#${channels.slice(1).map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}`;
}
