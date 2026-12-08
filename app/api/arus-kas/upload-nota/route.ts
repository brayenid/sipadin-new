import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { uploadToR2WithKey } from "@/lib/r2";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || !session.user.teamId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Berkas foto nota tidak ditemukan." }, { status: 400 });
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "Hanya file gambar yang diperbolehkan." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { url, key } = await uploadToR2WithKey({
      buffer,
      fileName: file.name || "nota.jpg",
      contentType: file.type || "image/jpeg",
      folder: `arus-kas/${session.user.teamId}`,
      maxSizeBytes: 2 * 1024 * 1024, // 2MB max (setelah kompresi biasanya < 200KB)
    });

    return NextResponse.json({ url, key });
  } catch (err: any) {
    console.error("[arus-kas/upload-nota] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal mengunggah foto nota." },
      { status: 500 }
    );
  }
}
