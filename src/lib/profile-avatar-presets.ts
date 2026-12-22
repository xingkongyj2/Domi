export const PROFILE_AVATAR_STORED_SIDE = 512;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("avatar-image-load-failed"));
    image.src = src;
  });
}

async function canvasToAvatarFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.92));
  if (webp) return new File([webp], `${name}.webp`, { type: "image/webp" });
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("avatar-encode-failed");
  return new File([png], `${name}.png`, { type: "image/png" });
}

export async function renderPresetAvatarFile(src: string): Promise<File> {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = PROFILE_AVATAR_STORED_SIDE;
  canvas.height = PROFILE_AVATAR_STORED_SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas-unavailable");
  ctx.drawImage(image, 0, 0, PROFILE_AVATAR_STORED_SIDE, PROFILE_AVATAR_STORED_SIDE);
  return canvasToAvatarFile(canvas, "profile-avatar");
}

/** Crops an uploaded user photo around its center with the requested zoom factor, stripping EXIF metadata. */
export async function cropPhotoToAvatarFile(file: File, zoom: number): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    if (image.naturalWidth <= 0 || image.naturalHeight <= 0) throw new Error("invalid-image");
    const side = Math.min(image.naturalWidth, image.naturalHeight) / Math.max(1, zoom);
    const canvas = document.createElement("canvas");
    canvas.width = PROFILE_AVATAR_STORED_SIDE;
    canvas.height = PROFILE_AVATAR_STORED_SIDE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas-unavailable");
    ctx.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      PROFILE_AVATAR_STORED_SIDE,
      PROFILE_AVATAR_STORED_SIDE,
    );
    return await canvasToAvatarFile(canvas, "profile-photo");
  } finally {
    URL.revokeObjectURL(url);
  }
}
