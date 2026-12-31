import sharp from "sharp";
import { prisma } from "@/lib/prisma";

/**
 * Penyimpanan media di database (tanpa layanan eksternal).
 * File diunggah → dikompres WebP (maks 1600 px) dengan sharp → baris `Media`
 * → URL publik `/api/media/<id>` yang dilayani app/api/media/[id]/route.ts.
 */

export const MAX_IMAGE_SOURCE_BYTES = 5 * 1024 * 1024;
export const MEDIA_URL_PREFIX = "/api/media/";

export class MediaUploadError extends Error {
  constructor(public readonly code: "foto" | "upload") {
    super(code);
    this.name = "MediaUploadError";
  }
}

export function isMediaUrl(url: string): boolean {
  return url.startsWith(MEDIA_URL_PREFIX);
}

export function mediaIdFromUrl(url: string): string | null {
  if (!isMediaUrl(url)) return null;
  const id = url.slice(MEDIA_URL_PREFIX.length).split(/[?#/]/)[0];
  return id || null;
}

/** Simpan satu file gambar ke tabel Media; kembalikan URL `/api/media/<id>`. */
export async function saveImageToDb(file: File): Promise<string> {
  if (file.size <= 0 || file.size > MAX_IMAGE_SOURCE_BYTES || !file.type.startsWith("image/")) {
    throw new MediaUploadError("foto");
  }
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const output = await sharp(input, { animated: false, limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    const media = await prisma.media.create({
      data: {
        mimeType: "image/webp",
        size: output.length,
        data: new Uint8Array(output),
      },
      select: { id: true },
    });
    return `${MEDIA_URL_PREFIX}${media.id}`;
  } catch (err) {
    if (err instanceof MediaUploadError) throw err;
    throw new MediaUploadError("upload");
  }
}

/**
 * Hapus baris Media untuk URL `/api/media/<id>` yang sudah tidak direferensikan
 * oleh ProductImage maupun nilai SiteSetting (logo, section beranda, dll).
 * Aman untuk produk duplikat yang berbagi URL yang sama.
 */
export async function deleteMediaIfUnused(urls: Iterable<string>): Promise<void> {
  const ids = new Set<string>();
  for (const url of urls) {
    const id = mediaIdFromUrl(url);
    if (id) ids.add(id);
  }
  if (ids.size === 0) return;

  let settingsText = "";
  try {
    const rows = await prisma.siteSetting.findMany({ select: { value: true } });
    settingsText = JSON.stringify(rows);
  } catch {
    // bila gagal membaca setting, jangan hapus apa pun
    return;
  }

  for (const id of ids) {
    const url = `${MEDIA_URL_PREFIX}${id}`;
    try {
      if (settingsText.includes(url)) continue;
      const refs = await prisma.productImage.count({ where: { url } });
      if (refs > 0) continue;
      await prisma.media.delete({ where: { id } });
    } catch {
      // sudah terhapus / masih direferensikan — abaikan
    }
  }
}
