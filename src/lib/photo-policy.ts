export const MAX_PHOTOS = 15;
export const MAX_PHOTO_BYTES = 180 * 1024;
export const MAX_PHOTO_DIMENSION = 1600;
export const SHARE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const PHOTO_PATH = (id: string) => "/api/photos/" + encodeURIComponent(id);
export function whatsappLink(phone: string, message: string) {
  if (!/^[1-9]\d{7,14}$/.test(phone)) throw new Error("رقم واتساب غير صحيح");
  return "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);
}
