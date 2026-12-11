const sharp = require("sharp");
const crypto = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs/promises");

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FORMATS = [
    "jpeg",
    "png",
    "webp"
];

const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const UPLOAD_DIRECTORY = path.join(
    __dirname,
    "..",
    "public",
    "uploads"
);

// ==================================================
// VALIDATE AND SAVE IMAGE
// ==================================================

const saveImage = async (file) => {

    if (
        !file ||
        Array.isArray(file) ||
        !Buffer.isBuffer(file.data)
    ) {
        return {
            valid: false,
            error: "Invalid image file."
        };
    }

    // Validate file size.

    if (
        file.truncated ||
        file.data.length === 0 ||
        file.data.length > MAX_FILE_SIZE
    ) {
        return {
            valid: false,
            error: "Image must not exceed 5 MB."
        };
    }

    // Validate declared MIME type.

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        return {
            valid: false,
            error: "Only JPEG, PNG and WebP images are allowed."
        };
    }

    let imageBuffer;

    try {

        // Inspect the actual file contents.

        const image = sharp(file.data, {
            limitInputPixels: 16000000,
            failOn: "warning"
        });

        const metadata = await image.metadata();

        if (
            !ALLOWED_FORMATS.includes(metadata.format)
        ) {
            return {
                valid: false,
                error: "Unsupported image format."
            };
        }

        if (metadata.pages && metadata.pages > 1) {
            return {
                valid: false,
                error: "Animated images are not allowed."
            };
        }

        // Decode and re-encode the image.

        imageBuffer = await image
            .rotate()
            .resize({
                width: 1920,
                height: 1920,
                fit: "inside",
                withoutEnlargement: true
            })
            .webp({
                quality: 85
            })
            .toBuffer();

    } catch (error) {

        return {
            valid: false,
            error: "Invalid or corrupted image."
        };
    }

    // Generate a safe filename.

    const filename = `${crypto.randomUUID()}.webp`;

    await fs.mkdir(UPLOAD_DIRECTORY, {
        recursive: true
    });

    const destination = path.join(
        UPLOAD_DIRECTORY,
        filename
    );

    await fs.writeFile(destination, imageBuffer, {
        flag: "wx"
    });

    return {
        valid: true,
        path: `/uploads/${filename}`
    };
};

module.exports = {
    saveImage
};