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
 * Picture processing done in the browser before uploading, so files arrive small and in one format.
 * Static only: it keeps no state.
 *
 * Browser only.
 */
export class Images {

    /** Defaults of `toSquareWebp`: 300×300, good quality at a few tens of KB. */
    static readonly DEFAULT_SIZE = 300;
    static readonly DEFAULT_QUALITY = 0.85;

    private constructor() { }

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
