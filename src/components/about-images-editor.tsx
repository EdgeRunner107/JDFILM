'use client';
import {useEffect,useMemo,useState} from 'react';
import {type AboutImage,type Crop} from '@/lib/config-schema';
import {CENTER_CROP,fetchOriginal,newAboutImage,storagePath} from '@/lib/about-images';
import {cloneConfig} from '@/lib/default-config';
import {parseConfig} from '@/lib/config-storage';
import {useSite} from './site-provider';
import {useUploads} from './image-fields';
import {Modal} from './modal';
import {PhotoCropEditor} from './photo-crop-editor';
import {EditorFooter,Errors,Field} from './editor-fields';
import {TextStyleFields} from './text-style-fields';
import {AboutCollage} from './about-collage';

export function AboutImagesEditor({imageId,addPhoto,onClose}:{imageId?:string;addPhoto?:boolean;onClose:()=>void}) {
  const {config,commit,setRecoveryDraft,setPreview}=useSite();const [draft,setDraft]=useState(()=>{const next=cloneConfig(config);if(addPhoto&&next.pages.about.images.length<100){const photo=newAboutImage();next.pages.about.images.push(photo);next.pages.about.featuredImageId??=photo.id;}return next;});
  const [error,setError]=useState<unknown>(),[working,setWorking]=useState(false),[messages,setMessages]=useState<Record<string,string>>({});
  const [target,setTarget]=useState<{id:string;file:File;replace:boolean}|null>(null);const uploads=useUploads();
  const images=draft.pages.about.images,dirty=useMemo(()=>JSON.stringify(config)!==JSON.stringify(draft),[config,draft]);
  useEffect(()=>{if(dirty)setRecoveryDraft(draft);},[dirty,draft,setRecoveryDraft]);
  useEffect(()=>()=>setPreview(null),[setPreview]);
  useEffect(()=>{if(imageId)document.getElementById(`photo-editor-${imageId}`)?.scrollIntoView({block:'center'});},[imageId]);
  function change(id:string,update:Partial<AboutImage>){setDraft(c=>({...c,pages:{...c.pages,about:{...c.pages.about,images:c.pages.about.images.map(x=>x.id===id?{...x,...update}:x)}}}));}
  function move(id:string,delta:number){setDraft(c=>{const list=[...c.pages.about.images],i=list.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=list.length)return c;[list[i],list[j]]=[list[j],list[i]];return {...c,pages:{...c.pages,about:{...c.pages.about,images:list}}};});}
  function remove(id:string){setDraft(c=>{const list=c.pages.about.images.filter(x=>x.id!==id);return {...c,pages:{...c.pages,about:{...c.pages.about,images:list,featuredImageId:c.pages.about.featuredImageId===id?(list[0]?.id??null):c.pages.about.featuredImageId}}};});}
  async function recrop(image:AboutImage){setWorking(true);setMessages(m=>({...m,[image.id]:'원본 사진을 불러오는 중…'}));try{setTarget({id:image.id,file:await fetchOriginal(image),replace:false});setMessages(m=>({...m,[image.id]:''}));}catch(e){setMessages(m=>({...m,[image.id]:e instanceof Error?e.message:'원본 읽기 실패'}));}finally{setWorking(false);}}
  async function apply(file:File,crop:Crop,width:number,height:number){if(!target)return;const current=images.find(x=>x.id===target.id);if(!current)throw new Error('편집 중인 사진을 찾을 수 없습니다.');setWorking(true);setMessages(m=>({...m,[target.id]:'사진 처리·업로드 중…'}));try{
    const original=target.replace?{...await uploads.uploadFile(target.file),width,height,mime:target.file.type as NonNullable<AboutImage['original']>['mime']}:current.original??{url:current.url,path:storagePath(current.url),width,height,mime:target.file.type as NonNullable<AboutImage['original']>['mime']};
    const display={...await uploads.uploadFile(file),width:1200,height:1200,mime:file.type as NonNullable<AboutImage['display']>['mime']};
    change(current.id,{url:display.url,original,display,crop});setMessages(m=>({...m,[current.id]:'업로드 완료 · 사진 목록 저장 전 초안입니다.'}));
  }catch(e){setMessages(m=>({...m,[target.id]:e instanceof Error?e.message:'사진 업로드 실패'}));throw e;}finally{setWorking(false);}}
  async function save(){if(working||uploads.busy)return;try{uploads.preserve();await commit(draft);uploads.confirmed();onClose();}catch(e){setError(e);}}
  return <><Modal title="ABOUT 콜라주 편집" onClose={onClose} className="editor-modal collage-editor" dirty={dirty} busy={working||uploads.busy}>
    <div className="editor-body"><p className="editor-help">사진을 각각 업로드·교체하고 크롭을 적용하세요. 원본과 1200×1200 표시용 사진을 별도로 보관합니다. 저장 전에는 공개 화면이 바뀌지 않습니다. 목록 삭제는 기존 Storage 파일을 영구 삭제하지 않습니다.</p>
      <div className="collage-editor-preview"><AboutCollage images={images} featuredId={draft.pages.about.featuredImageId}/></div>
      {images.map((image,i)=><div className="about-image-editor" id={`photo-editor-${image.id}`} data-image-id={image.id} key={image.id}>
        <h3>사진 {i+1}{draft.pages.about.featuredImageId===image.id?' · 대표 사진':''}</h3>
        <label className="field"><span>이 사진 업로드·교체 (PNG · JPEG · WebP, 5MB 이하)</span><input type="file" aria-label={`ABOUT 이미지 ${i+1} 업로드`} accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)setTarget({id:image.id,file,replace:true});}}/></label>
        <Field label={`ABOUT 이미지 ${i+1} URL`} value={image.url} onChange={url=>change(image.id,{url,original:null,display:null,crop:{...CENTER_CROP}})} help="기존 URL도 정사각형 cover로 표시합니다. 크롭 조정은 원본을 읽을 수 있어야 합니다."/>
        <Field label={`ABOUT 이미지 ${i+1} 대체 텍스트`} value={image.alt} onChange={alt=>change(image.id,{alt})}/>
        <Field label={`이미지 ${i+1} 설명`} value={image.caption} onChange={caption=>change(image.id,{caption})} multiline/>
        <TextStyleFields label={`이미지 ${i+1} 설명`} value={draft.typography.styles[`pages.about.images.${image.id}.caption`]??{}} onChange={style=>setDraft(c=>({...c,typography:{...c.typography,styles:{...c.typography.styles,[`pages.about.images.${image.id}.caption`]:style}}}))}/>
        <div className="row-buttons"><button className="secondary" disabled={!image.url} onClick={()=>void recrop(image)}>크롭 위치 조정</button><button className="secondary" disabled={draft.pages.about.featuredImageId===image.id} onClick={()=>setDraft(c=>({...c,pages:{...c.pages,about:{...c.pages.about,featuredImageId:image.id}}}))}>대표 사진 지정</button><button className="secondary" disabled={i===0} onClick={()=>move(image.id,-1)}>위로</button><button className="secondary" disabled={i===images.length-1} onClick={()=>move(image.id,1)}>아래로</button><button className="secondary danger" onClick={()=>remove(image.id)}>이미지 삭제</button></div>
        {messages[image.id]&&<p className="photo-status" role="status">{messages[image.id]}</p>}
      </div>)}
      <button className="secondary" disabled={images.length>=100} onClick={()=>{const image=newAboutImage();setDraft(c=>({...c,pages:{...c.pages,about:{...c.pages.about,images:[...c.pages.about.images,image],featuredImageId:c.pages.about.featuredImageId??image.id}}}));}}>사진 추가</button><Errors error={error}/>
    </div><EditorFooter onClose={onClose} onSave={save} disabled={working||uploads.busy}><button className="secondary" onClick={()=>{try{setPreview(parseConfig(draft),'edit');}catch(e){setError(e);}}}>페이지에서 미리보기</button></EditorFooter>
  </Modal>{target&&<PhotoCropEditor key={`${target.id}-${target.file.name}-${target.file.lastModified}`} file={target.file} initial={target.replace?{...CENTER_CROP}:images.find(x=>x.id===target.id)!.crop} onApply={apply} onClose={()=>setTarget(null)}/>}</>;
}
