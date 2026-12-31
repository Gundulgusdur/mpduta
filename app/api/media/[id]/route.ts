import { prisma } from "@/lib/prisma";

/**
 * GET /api/media/[id] — menyajikan gambar dari tabel Media (foto produk & logo).
 * Cache immutable: URL memuat id unik sehingga isi tidak berubah.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const media = await prisma.media.findUnique({
      where: { id },
      select: { data: true, mimeType: true, size: true },
    });
    if (!media) return new Response("Not found", { status: 404 });
    const bytes = new Uint8Array(media.data);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": media.mimeType,
        "Content-Length": String(media.size),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
