/**
 * Client-side image compression and unsigned upload helper for Cloudinary.
 * Keeps Firestore product documents lightweight by storing only the CDN URL.
 */

const DEFAULT_CLOUD_NAME = "dqtuvlznb";
const DEFAULT_UPLOAD_PRESET = "tanabrew_products";
const MAX_DIMENSION = 1200;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB Cloudinary free plan limit

export const getCloudinaryConfig = () => ({
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || DEFAULT_CLOUD_NAME,
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || DEFAULT_UPLOAD_PRESET,
});

/**
 * Compresses and resizes an image file in the browser before upload.
 */
const compressImageForWeb = async (file: File): Promise<Blob> => {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, atau WebP).");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Ukuran file melebihi batas maksimal 10 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca file gambar."));
      el.src = objectUrl;
    });

    let { width, height } = img;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      if (width >= height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung kompresi gambar.");
    }

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/webp", 0.84);
    });

    if (blob && blob.size > 0) return blob;

    // Fallback to JPEG if WebP encoding is unavailable
    const jpegBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.85);
    });

    if (!jpegBlob) {
      throw new Error("Gagal mengompres gambar.");
    }
    return jpegBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

/**
 * Compresses and uploads a product image to Cloudinary via unsigned preset.
 * Returns the secure HTTPS URL of the uploaded image.
 */
export const uploadProductImageToCloudinary = async (file: File): Promise<string> => {
  const { cloudName, uploadPreset } = getCloudinaryConfig();
  const compressed = await compressImageForWeb(file);

  const formData = new FormData();
  const baseName = file.name.replace(/\.[^.]+$/, "") || "product";
  const ext = compressed.type === "image/webp" ? "webp" : "jpg";
  formData.append("file", compressed, `${baseName}.${ext}`);
  formData.append("upload_preset", uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const payload = (await response.json().catch(() => null)) as
    | { secure_url?: string; error?: { message?: string } }
    | null;

  if (!response.ok || !payload?.secure_url) {
    throw new Error(
      payload?.error?.message || "Gagal mengunggah gambar ke Cloudinary. Silakan coba lagi."
    );
  }

  return payload.secure_url;
};
