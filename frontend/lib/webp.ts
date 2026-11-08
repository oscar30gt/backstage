// Converting pictures to WebP in the browser before uploading, so files arrive small and in one format.

// ---- Types ----

/** A WebP picture, ready to upload with `ImageStorage.upload`. Made by `toWebp`. */
export type Webp = Blob & {

    /** Always WebP. */
    readonly type: "image/webp";
};

/**
 * Options of `toWebp`. Without `width` nor `height`, the picture keeps its size.
 */
export type WebpOptions = {

    /**
     * Width of the result, in pixels. Never larger than the picture.
     */
    width?: number;

    /**
     * Height of the result, in pixels. Never larger than the picture.
     */
    height?: number;

    /**
     * From 0 (smallest file) to 1 (best looking). Default `0.85`, good quality at a few tens of KB.
     */
    quality?: number;
};

/** Thrown when a picture can't be read or converted. Its message can be shown to the user. */
export class ImageError extends Error {
    name = "ImageError";
}

// ---- Helpers ----

/** Quality used when none is given. */
const DEFAULT_QUALITY = 0.85;

/**
 * Where a picture is drawn: the part of it that's kept, and the size of the result.
 */
type Layout = {

    /**
     * Left edge of the part kept, in pixels of the picture.
     */
    left: number;

    /**
     * Top edge of the part kept, in pixels of the picture.
     */
    top: number;

    /**
     * Width of the part kept, in pixels of the picture.
     */
    cropWidth: number;

    /**
     * Height of the part kept, in pixels of the picture.
     */
    cropHeight: number;

    /**
     * Width of the result, in pixels.
     */
    width: number;

    /**
     * Height of the result, in pixels.
     */
    height: number;
};

/**
 * Lays out a `pictureWidth`×`pictureHeight` picture for `toWebp`. With both sizes, the result has
 * their aspect ratio, covered by the largest centered part of the picture; with one or none, it
 * keeps the picture's. Then it's made as large as asked, but never larger than the part kept.
 */
function layout(pictureWidth: number, pictureHeight: number, width?: number, height?: number): Layout {
    const ratio = width && height ? width / height : pictureWidth / pictureHeight;

    // Largest centered part of the picture with that aspect ratio
    const cropWidth = Math.min(pictureWidth, pictureHeight * ratio);
    const cropHeight = cropWidth / ratio;

    // Each size asked limits the width; the height follows the ratio
    const resultWidth = Math.min(cropWidth, width ?? Infinity, height ? height * ratio : Infinity);
    return {
        left: (pictureWidth - cropWidth) / 2,
        top: (pictureHeight - cropHeight) / 2,
        cropWidth,
        cropHeight,
        width: Math.max(1, Math.round(resultWidth)),
        height: Math.max(1, Math.round(resultWidth / ratio)),
    };
}

// ---- Conversion ----

/**
 * Converts a picture (JPEG, PNG, WebP, GIF...) to WebP, optionally resized:
 * - Never larger than the picture: small ones keep their size.
 * - Always keeps the aspect ratio, never stretched: with only `width` or `height`, the picture's;
 *   with both, theirs, cropping the picture around its center to cover it.
 *
 * The phone's rotation is applied. The browser's own encoder is used when it can make WebP.
 * Safari can't (it returns PNG), so there a WebAssembly encoder is downloaded the first time
 * it's needed. A WebP that would come out the same is returned as it is, so converting twice
 * costs nothing.
 *
 * Browser only.
 * @throws {ImageError} if the file isn't a picture the browser can read.
 *
 * @example
 * const avatar = await toWebp(file, { width: 300, height: 300 }); // square, at most 300×300
 * const banner = await toWebp(file, { width: 1200 });              // same shape, at most 1200 wide
 */
export async function toWebp(file: Blob, { width, height, quality = DEFAULT_QUALITY }: WebpOptions = {}): Promise<Webp> {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
        .catch(() => { throw new ImageError("That file isn't a picture we can read"); });

    try {
        const place = layout(bitmap.width, bitmap.height, width, height);
        if (file.type === "image/webp" && place.width === bitmap.width && place.height === bitmap.height) return file as Webp;

        const canvas = document.createElement("canvas");
        canvas.width = place.width;
        canvas.height = place.height;
        const context = canvas.getContext("2d");
        if (!context) throw new ImageError("Your browser can't process pictures");
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, place.left, place.top, place.cropWidth, place.cropHeight, 0, 0, place.width, place.height);

        const native = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
        if (native?.type === "image/webp") return native as Webp;

        // Loaded only here, so other browsers never download it
        const { default: encode } = await import("@jsquash/webp/encode");
        const pixels = context.getImageData(0, 0, place.width, place.height);
        const webp = await encode(pixels, { quality: Math.round(quality * 100) });
        return new Blob([webp], { type: "image/webp" }) as Webp;
    } finally {
        bitmap.close();
    }
}
