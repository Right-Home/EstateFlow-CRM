import sharp from "sharp";
import { normalizePhoto, preparePhotos } from "./property-photos";
import { MAX_PHOTO_BYTES, SHARE_TTL_MS, whatsappLink } from "./photo-policy";

const sample=()=>sharp({create:{width:64,height:48,channels:3,background:"#1a735b"}}).jpeg().toBuffer();
test("normalizes a real JPEG and strips EXIF metadata",async()=>{
  const raw=await sharp({create:{width:64,height:48,channels:3,background:"#1a735b"}}).withMetadata().jpeg().toBuffer();
  const photo=await normalizePhoto(raw.toString("base64"));
  const metadata=await sharp(photo.bytes).metadata();
  expect(photo.width).toBe(64);expect(photo.height).toBe(48);expect(metadata.format).toBe("jpeg");expect(metadata.exif).toBeUndefined();
});
test("rejects arbitrary bytes, non-JPEG, oversized and malformed inputs",async()=>{
  await expect(normalizePhoto(Buffer.from("<script>bad</script>").toString("base64"))).rejects.toThrow();
  await expect(normalizePhoto((await sharp(await sample()).png().toBuffer()).toString("base64"))).rejects.toThrow();
  await expect(normalizePhoto(Buffer.alloc(MAX_PHOTO_BYTES+1).toString("base64"))).rejects.toThrow();
  await expect(normalizePhoto("%%%")).rejects.toThrow();
  await expect(normalizePhoto((await sharp({create:{width:1601,height:20,channels:3,background:"white"}}).jpeg().toBuffer()).toString("base64"))).rejects.toThrow();
});
test("limits six photos, rejects duplicate IDs, preserves order and supports old clients",async()=>{
  expect(await preparePhotos(undefined)).toBeUndefined();
  expect(await preparePhotos([])).toEqual([]);
  const jpeg=(await sample()).toString("base64");
  const result=await preparePhotos([{id:"old"},{jpeg}]);
  expect(result?.[0]).toEqual({id:"old"});expect(result?.[1]).toMatchObject({width:64,height:48});
  await expect(preparePhotos(Array.from({length:16},()=>({jpeg})))).rejects.toThrow();
  await expect(preparePhotos([{id:"old"},{id:"old"}])).rejects.toThrow();
});
test("WhatsApp link has exact recipient and encoded text",()=>{
  const message="صور عقار https://example.test/share/test";
  const url=new URL(whatsappLink("201012345678",message));
  expect(url.hostname).toBe("wa.me");expect(url.pathname).toBe("/201012345678");expect(url.searchParams.get("text")).toBe(message);
  expect(()=>whatsappLink("javascript:123",message)).toThrow();
  expect(SHARE_TTL_MS).toBe(604800000);
});
