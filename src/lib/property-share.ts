import { prisma } from "./prisma";
import { tokenHash } from "./crm-core";
export const publicPhotoSelect={id:true,position:true,width:true,height:true} as const;
export async function getSharedProperty(token:string) {
  if(!/^[a-f0-9]{64}$/.test(token))return null;
  const share=await prisma.propertyShare.findFirst({
    where:{tokenHash:tokenHash(token),expiresAt:{gt:new Date()},customer:{whatsappConsent:true},
      property:{status:"AVAILABLE",organization:{slug:"right-home",status:{in:["ACTIVE","TRIAL"]}}}},
    select:{expiresAt:true,property:{select:{id:true,reference:true,title:true,city:true,district:true,type:true,transactionType:true,price:true,bedrooms:true,bathrooms:true,areaSqm:true,photos:{select:publicPhotoSelect,orderBy:{position:"asc"}}}}},
  });
  return share;
}
