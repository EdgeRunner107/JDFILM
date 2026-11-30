'use client';
import type {AboutImage} from '@/lib/config-schema';
import {orderedAboutImages} from '@/lib/about-images';
import {isAboutSample} from '@/lib/about-samples';
import {SafeImage} from './film-card';
export function AboutCollage({images,featuredId,admin=false,onEdit}:{images:AboutImage[];featuredId:string|null;admin?:boolean;onEdit?:(id:string)=>void}) {
  const ordered=orderedAboutImages(images,featuredId);
  if(!ordered.length)return admin?<p className="admin-empty">사진이 없습니다. 콜라주 편집에서 사진을 추가하세요.</p>:null;
  const sampleIndex=ordered.findIndex(image=>isAboutSample(image.url));
  function photo(image:AboutImage,i:number){return <figure className={`collage-photo ${i===0?'collage-featured':''}`} key={image.id} data-image-id={image.id}>
    <div className="collage-image"><SafeImage src={image.url} alt={image.alt}/>{i===sampleIndex&&<span className="collage-sample-label">샘플 이미지</span>}{admin&&onEdit&&<button className="edit-button" aria-label={`사진 ${i+1} 편집`} onClick={()=>onEdit(image.id)}>사진 편집</button>}</div>
    {image.caption&&<figcaption data-text={`pages.about.images.${image.id}.caption`}>{image.caption}</figcaption>}
  </figure>;}
  return <div className="about-collage" data-photo-count={ordered.length}>
    <div className="collage-primary">{ordered.slice(0,6).map(photo)}</div>
    {ordered.length>6&&<div className="collage-additional">{ordered.slice(6).map((image,i)=>photo(image,i+6))}</div>}
  </div>;
}
