import { supabase } from "@/integrations/supabase/client";

/** Shrinks a photo in the browser before upload, to spare mobile data. */
export async function compressImage(file: File, maxSide = 1280, quality = 0.72): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob ?? file;
  } catch {
    return file;
  }
}

/** Uploads a public-facing image (listing photo, project image) to the public "media" bucket and returns its link. */
export async function uploadPublicImage(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Seules les images sont acceptées.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Image trop lourde (15 Mo maximum).");
  const blob = await compressImage(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
}

/** Temporary link (10 minutes) to a private file: KYC piece or business plan. */
export async function signedLink(bucket: "kyc-documents" | "business-plans", path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 600);
  if (error || !data) throw error ?? new Error("Lien indisponible");
  return data.signedUrl;
}

export async function uploadPrivateFile(bucket: "kyc-documents" | "business-plans", userId: string, label: string, file: File): Promise<string> {
  const isPdf = file.type === "application/pdf";
  if (!file.type.startsWith("image/") && !isPdf) throw new Error("Formats acceptés : image (JPG, PNG) ou PDF.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Fichier trop lourd (10 Mo maximum).");
  const isImage = file.type.startsWith("image/");
  const body = isImage ? await compressImage(file, 1800, 0.8) : file;
  const ext = isImage ? "jpg" : "pdf";
  const path = `${userId}/${label}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: isImage ? "image/jpeg" : "application/pdf" });
  if (error) throw error;
  return path;
}
