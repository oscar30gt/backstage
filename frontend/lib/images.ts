/** Options of `Images.toSquareWebp`. */
export interface SquareWebpOptions {
    /** Width and height of the result, in pixels. */
    size?: number;
    /** From 0 (smallest file) to 1 (best looking). */
    quality?: number;
}

/** Thrown when a picture can't be read or converted. Its message can be shown to the user. */
export class ImageError extends Error {
    name = "ImageError";
}

/**
 * Picture processing done in the browser: converting before uploading, so files arrive small
 * and in one format, and reading a picture's theme color. Static only: its only state is the
 * cache of theme colors.
 *
 * Browser only.
 */
export class Images {

    /** Defaults of `toSquareWebp`: 300×300, good quality at a few tens of KB. */
    static readonly DEFAULT_SIZE = 300;
    static readonly DEFAULT_QUALITY = 0.85;

    /** Side of the thumbnail `themeColor` reads. Small, so it takes well under a millisecond. */
    private static readonly THEME_SAMPLE_SIZE = 32;

    /** Brightest a theme color's strongest channel gets (0-255), so white text reads well over it. */
    private static readonly THEME_MAX_CHANNEL = 72;

    /** Theme colors already read, by picture URL. Each picture is read once per page load. */
    private static readonly themeColors = new Map<string, Promise<string | null>>();

    private constructor() { }

    /**
     * A dark color that represents a picture, meant as a background behind white text,
     * as a CSS `rgb()`. Rough but fast: it averages a tiny thumbnail of the picture, counting
     * colorful pixels more than greys so a white or black background doesn't wash it out.
     * Then it darkens it, keeping its hue.
     *
     * Its result is cached by URL, so asking again doesn't read the picture again.
     * @returns `null` if the picture can't be read: it doesn't load, or its server doesn't
     * allow other sites to read it (CORS).
     */
    static themeColor(url: string): Promise<string | null> {
        let color = Images.themeColors.get(url);
        if (!color) {
            color = Images.readThemeColor(url);
            Images.themeColors.set(url, color);
        }
        return color;
    }

    /** Works out `themeColor`, without the cache. */
    private static async readThemeColor(url: string): Promise<string | null> {
        const image = new Image();
        // Without it the canvas can't be read back. Usually served from the browser's cache,
        // as the avatar already loaded it
        image.crossOrigin = "anonymous";
        image.src = url;
        try {
            await image.decode();
        } catch {
            return null;
        }

        const size = Images.THEME_SAMPLE_SIZE;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return null;
        context.drawImage(image, 0, 0, size, size);

        let pixels: Uint8ClampedArray;
        try {
            pixels = context.getImageData(0, 0, size, size).data;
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
        const scale = Math.min(1, Images.THEME_MAX_CHANNEL / Math.max(red, green, blue, 1));
        return `rgb(${Math.round(red * scale)} ${Math.round(green * scale)} ${Math.round(blue * scale)})`;
    }

    /**
     * Converts a picture (JPEG, PNG, WebP, GIF...) to a `size`×`size` WebP. Pictures that aren't
     * square are cropped around their center, never stretched; small ones are scaled up.
     * The phone's rotation is applied.
     *
     * The browser's own encoder is used when it can make WebP. Safari can't (it returns PNG),
     * so there a WebAssembly encoder is downloaded the first time it's needed.
     * A WebP that already has the right size is returned as it is, so converting twice costs nothing.
     * @throws {ImageError} if the file isn't a picture the browser can read.
     */
    static async toSquareWebp(file: Blob, { size = Images.DEFAULT_SIZE, quality = Images.DEFAULT_QUALITY }: SquareWebpOptions = {}): Promise<Blob> {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
            .catch(() => { throw new ImageError("That file isn't a picture we can read"); });

        try {
            if (file.type === "image/webp" && bitmap.width === size && bitmap.height === size) return file;

            // Largest centered square of the picture
            const side = Math.min(bitmap.width, bitmap.height);
            const left = (bitmap.width - side) / 2;
            const top = (bitmap.height - side) / 2;

            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const context = canvas.getContext("2d");
            if (!context) throw new ImageError("Your browser can't process pictures");
            context.imageSmoothingQuality = "high";
            context.drawImage(bitmap, left, top, side, side, 0, 0, size, size);

            const native = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
            if (native?.type === "image/webp") return native;

            // Loaded only here, so other browsers never download it
            const { default: encode } = await import("@jsquash/webp/encode");
            const pixels = context.getImageData(0, 0, size, size);
            const webp = await encode(pixels, { quality: Math.round(quality * 100) });
            return new Blob([webp], { type: "image/webp" });
        } finally {
            bitmap.close();
        }
    }
}
