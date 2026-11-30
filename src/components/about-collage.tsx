'use client';
import type {AboutImage} from '@/lib/config-schema';
import {orderedAboutImages} from '@/lib/about-images';
import {SafeImage} from './film-card';
export function AboutCollage({images,featuredId,admin=false,onEdit}:{images:AboutImage[];featuredId:string|null;admin?:boolean;onEdit?:(id:string)=>void}) {
  const ordered=orderedAboutImages(images,featuredId);
  if(!ordered.length)return admin?<p className="admin-empty">사진이 없습니다. 콜라주 편집에서 사진을 추가하세요.</p>:null;
  return <div className={`about-collage photo-count-${ordered.length}`} data-photo-count={ordered.length}>
    {ordered.map((image,i)=><figure className={`collage-photo ${i===0?'collage-featured':''}`} key={image.id} data-image-id={image.id}>
      <div className="collage-image"><SafeImage src={image.url} alt={image.alt}/>{admin&&onEdit&&<button className="edit-button" aria-label={`사진 ${i+1} 편집`} onClick={()=>onEdit(image.id)}>사진 편집</button>}</div>
      {image.caption&&<figcaption data-text={`pages.about.images.${image.id}.caption`}>{image.caption}</figcaption>}
    </figure>)}
  </div>;
}
