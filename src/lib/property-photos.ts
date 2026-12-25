import sharp from "sharp";
import { z } from "zod";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, MAX_PHOTO_DIMENSION } from "./photo-policy";
import { ApiError } from "./crm-auth";

const photoItem = z.union([
  z.object({id:z.string().min(1).max(100)}).strict(),
  z.object({jpeg:z.string().min(4).max(Math.ceil(MAX_PHOTO_BYTES/3)*4)}).strict(),
]);
const photoSchema = z.array(photoItem).max(MAX_PHOTOS).refine(items => {
  const ids=items.flatMap(item=>"id" in item?[item.id]:[]);
  return new Set(ids).size===ids.length;
}, "الصور مكررة");

export async function normalizePhoto(jpeg:string) {
  try {
    if(!/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)) throw new Error("invalid encoding");
    const source=Buffer.from(jpeg,"base64");
    if(source.length>MAX_PHOTO_BYTES || source.toString("base64")!==jpeg) throw new Error("invalid size");
    const image=sharp(source,{limitInputPixels:MAX_PHOTO_DIMENSION**2,failOn:"warning"});
    const meta=await image.metadata();
    if(meta.format!=="jpeg" || !meta.width || !meta.height || meta.width>MAX_PHOTO_DIMENSION || meta.height>MAX_PHOTO_DIMENSION) throw new Error("invalid image");
    // Decode and encode instead of storing arbitrary input. EXIF/GPS and other metadata are stripped.
    for(const quality of [82,70,56,42]) {
      const {data,info}=await image.clone().rotate().jpeg({quality,mozjpeg:true}).toBuffer({resolveWithObject:true});
      if(data.length<=MAX_PHOTO_BYTES)return {bytes:new Uint8Array(data),width:info.width,height:info.height};
    }
    throw new Error("image too large");
  } catch {
    throw new ApiError(400,"تعذر حفظ الصورة. اختر صورة JPG أو PNG أو WebP واضحة وحاول مجدداً.");
  }
}
export async function preparePhotos(input:unknown) {
  if(input===undefined)return undefined;
  const photos=photoSchema.parse(input);
  return Promise.all(photos.map(async item=>"id" in item?item:normalizePhoto(item.jpeg)));
}
export const photoSelect={id:true,position:true,width:true,height:true} as const;
