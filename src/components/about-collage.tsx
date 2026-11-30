'use client';
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import type {AboutImage} from '@/lib/config-schema';
import {orderedAboutImages} from '@/lib/about-images';
import {isAboutSample} from '@/lib/about-samples';
import {ABOUT_HINT_DEFAULTS} from '@/lib/about-hints';
import {SafeImage} from './film-card';

export function AboutCollage({images,admin=false,onEdit,guidance}:{images:AboutImage[];admin?:boolean;onEdit?:(id:string)=>void;guidance?:ReactNode}) {
  const ordered=orderedAboutImages(images),trackRef=useRef<HTMLDivElement>(null),trackId=useId();
  const drag=useRef({pointer:-1,x:0,y:0,left:0,moved:false});
  const [dragging,setDragging]=useState(false),[position,setPosition]=useState({previous:false,next:false});
  const count=ordered.length;
  useEffect(()=>{
    const track=trackRef.current;if(!track)return;
    const update=()=>{
      const max=Math.max(0,track.scrollWidth-track.clientWidth);
      setPosition({previous:track.scrollLeft>1,next:track.scrollLeft<max-1});
    };
    const move=(event:PointerEvent)=>{
      const current=drag.current;if(current.pointer!==event.pointerId)return;
      const dx=event.clientX-current.x,dy=event.clientY-current.y;
      if(!current.moved){
        if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>6){current.pointer=-1;return;}
        if(Math.abs(dx)<=6)return;
        current.moved=true;setDragging(true);
      }
      event.preventDefault();track.scrollLeft=current.left-dx;
    };
    const end=(event:PointerEvent)=>{if(drag.current.pointer===event.pointerId){drag.current.pointer=-1;setDragging(false);}};
    const observer=new ResizeObserver(update);observer.observe(track);update();
    track.addEventListener('scroll',update,{passive:true});
    window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
    return()=>{observer.disconnect();track.removeEventListener('scroll',update);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);};
  },[images,count]);
  function advance(direction:number){
    const track=trackRef.current,photo=track?.querySelector<HTMLElement>('.collage-photo');if(!track||!photo)return;
    track.scrollBy({left:direction*(photo.getBoundingClientRect().width+parseFloat(getComputedStyle(track).columnGap)),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  if(!count)return admin?<p className="admin-empty">사진이 없습니다. 콜라주 편집에서 사진을 추가하세요.</p>:null;
  const sampleIndex=ordered.findIndex(image=>isAboutSample(image.url)),overflow=position.previous||position.next;
  return <div className="about-collage" data-photo-count={count}>
    <div ref={trackRef} id={trackId} className={`collage-track ${count>4?'has-more':''} ${dragging?'dragging':''}`} role="region" aria-label="ABOUT 사진 갤러리" tabIndex={0}
      onPointerDown={event=>{
        drag.current.moved=false;
        if(event.button!==0||!['mouse','pen'].includes(event.pointerType)||(event.target as HTMLElement).closest('button,figcaption'))return;
        drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,left:event.currentTarget.scrollLeft,moved:false};
      }}
      onDragStart={event=>event.preventDefault()}
      onClickCapture={event=>{if(drag.current.moved){event.preventDefault();event.stopPropagation();drag.current.moved=false;}}}
      onKeyDown={event=>{
        if(event.target!==event.currentTarget)return;
        if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();advance(event.key==='ArrowLeft'?-1:1);}
        if(event.key==='Home'||event.key==='End'){event.preventDefault();event.currentTarget.scrollTo({left:event.key==='Home'?0:event.currentTarget.scrollWidth});}
      }}>
      {ordered.map((image,i)=><figure className="collage-photo" key={image.id} data-image-id={image.id}>
        <div className="collage-image"><SafeImage src={image.url} alt={image.alt}/>{i===sampleIndex&&<span className="collage-sample-label">샘플 이미지</span>}{admin&&onEdit&&<button className="edit-button" aria-label={`사진 ${i+1} 편집`} onClick={()=>onEdit(image.id)}>사진 편집</button>}</div>
        {image.caption&&<figcaption data-text={`pages.about.images.${image.id}.caption`}>{image.caption}</figcaption>}
      </figure>)}
    </div>
    {overflow&&<div className="collage-controls">
      <div className="collage-guidance">{guidance??<p><span className="gallery-desktop-hint">{ABOUT_HINT_DEFAULTS.dragLabel}</span><span className="gallery-mobile-hint">{ABOUT_HINT_DEFAULTS.swipeLabel}</span></p>}</div>
      <div className="arrows"><button className="arrow" aria-label="이전 사진 열" aria-controls={trackId} disabled={!position.previous} onClick={()=>advance(-1)}>‹</button><button className="arrow" aria-label="다음 사진 열" aria-controls={trackId} disabled={!position.next} onClick={()=>advance(1)}>›</button></div>
    </div>}
  </div>;
}
