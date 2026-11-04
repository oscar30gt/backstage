// Reading the theme color of a picture from its URL, e.g. to tint the page behind a profile picture.

// ---- Helpers ----

/** Side of the thumbnail that's read. Small, so it takes well under a millisecond. */
const SAMPLE_SIZE = 32;

/** Brightest the strongest channel of a theme color gets (0-255), so white text reads well over it. */
const MAX_CHANNEL = 72;

/** Theme colors already read, by picture URL. Each picture is read once per page load. */
const cache = new Map<string, Promise<string | null>>();

/** Works out `themeColor`, without the cache. */
async function readThemeColor(url: string): Promise<string | null> {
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

    // Scaling all channels alike darkens it without changing its hue
    red /= total;
    green /= total;
    blue /= total;
    const scale = Math.min(1, MAX_CHANNEL / Math.max(red, green, blue, 1));
    return `rgb(${Math.round(red * scale)} ${Math.round(green * scale)} ${Math.round(blue * scale)})`;
}

// ---- Theme color ----

/**
 * A dark color that represents a picture, meant as a background behind white text, as a CSS
 * `rgb()`. Rough but fast: it averages a tiny thumbnail of the picture, counting colorful pixels
 * more than greys so a white or black background doesn't wash it out. Then it darkens it,
 * keeping its hue.
 *
 * Its result is cached by URL, so asking again doesn't read the picture again.
 *
 * Browser only.
 * @returns `null` if the picture can't be read: it doesn't load, or its server doesn't allow
 * other sites to read it (CORS).
 */
export function themeColor(url: string): Promise<string | null> {
    let color = cache.get(url);
    if (!color) {
        color = readThemeColor(url);
        cache.set(url, color);
    }
    return color;
}
