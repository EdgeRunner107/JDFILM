import type { AboutImage, Crop } from './config-schema';
import { validateImage } from './asset-storage';
export const CENTER_CROP: Crop = {x:0.5,y:0.5,zoom:1};
export const DISPLAY_SIZE = 1200;
export function newAboutImage(): AboutImage { return {id:`image-${crypto.randomUUID()}`,url:'',alt:'',caption:'',original:null,display:null,crop:{...CENTER_CROP}}; }
export function cropRect(width:number,height:number,crop:Crop) {
  const side = Math.min(width,height)/crop.zoom;
  return {sx:(width-side)*crop.x,sy:(height-side)*crop.y,side};
}
export async function decodePhoto(file:File):Promise<ImageBitmap> {
  await validateImage(file);
  const image = await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>{throw new Error('사진을 읽을 수 없습니다. PNG/JPEG/WebP 파일을 확인하세요.');});
  if (!image.width || !image.height || image.width*image.height>40000000) {image.close();throw new Error('사진은 4천만 화소 이하로 선택하세요.');}
  return image;
}
export function drawSquare(canvas:HTMLCanvasElement,image:ImageBitmap,crop:Crop,size:number) {
  canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('브라우저에서 사진 처리를 지원하지 않습니다.');
  const {sx,sy,side}=cropRect(image.width,image.height,crop);
  ctx.clearRect(0,0,size,size);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,sx,sy,side,side,0,0,size,size);
}
export async function displayFile(image:ImageBitmap,crop:Crop):Promise<File> {
  const canvas=document.createElement('canvas');drawSquare(canvas,image,crop,DISPLAY_SIZE);
  for(const quality of [0.9,0.82,0.72]) {
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('사진 압축에 실패했습니다.')),'image/webp',quality));
    if(blob.size<=5*1024*1024) {const ext=blob.type==='image/webp'?'webp':'png';return new File([blob],`display-${crypto.randomUUID()}.${ext}`,{type:blob.type});}
  }
  throw new Error('표시용 이미지가 5MB를 넘습니다. 다른 사진을 선택하세요.');
}
export function storagePath(url:string):string {
  try { const marker='/storage/v1/object/public/jdfilm-assets/'; const path=new URL(url).pathname;return path.includes(marker)?decodeURIComponent(path.split(marker)[1]):'';}catch{return '';}
}
export async function fetchOriginal(image:AboutImage):Promise<File> {
  const url=image.original?.url||image.url;
  const response=await fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('원본 사진을 불러오지 못했습니다. 원본 파일을 선택해 교체하세요.');
  const blob=await response.blob(),ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'} as Record<string,string>)[blob.type];
  if(!ext)throw new Error('원본 사진 형식을 확인하세요. PNG/JPEG/WebP 파일을 업로드할 수 있습니다.');
  return new File([blob],`original.${ext}`,{type:blob.type});
}
export function orderedAboutImages(images:AboutImage[]) {
  // The saved array is the gallery order: top/bottom, then the next column.
  // Keep the legacy featuredImageId in JSON without overriding this order.
  return images.filter(image=>image.url);
}
