'use client';
import {useEffect,useState} from 'react';
import {cloneConfig} from '@/lib/default-config';
import {decodePhoto} from '@/lib/about-images';
import {SHARE_IMAGE} from '@/lib/site-identity';
import {useSite} from './site-provider';
import {useUploads} from './image-fields';
import {Modal} from './modal';
import {EditorFooter,Errors,Field} from './editor-fields';
import {SafeImage} from './film-card';

export function SiteSharingEditor({onClose}:{onClose:()=>void}) {
  const {config,commit,setRecoveryDraft}=useSite(),uploads=useUploads();
  const [draft,setDraft]=useState(()=>cloneConfig(config)),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>();
  const dirty=JSON.stringify(draft)!==JSON.stringify(config);
  useEffect(()=>{if(dirty)setRecoveryDraft(draft);},[draft,dirty,setRecoveryDraft]);
  function share(update:Partial<typeof draft.site.shareImage>){setDraft(c=>({...c,site:{...c.site,shareImage:{...c.site.shareImage,...update}}}));}
  async function upload(file:File){setBusy(true);setError(undefined);let bitmap:ImageBitmap|undefined;try{
    bitmap=await decodePhoto(file);const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('이미지 처리를 지원하지 않습니다.');ctx.fillStyle=draft.theme.background;ctx.fillRect(0,0,1200,630);const ratio=Math.min(1080/bitmap.width,530/bitmap.height);ctx.drawImage(bitmap,(1200-bitmap.width*ratio)/2,(630-bitmap.height*ratio)/2,bitmap.width*ratio,bitmap.height*ratio);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('공유 이미지 처리 실패')),'image/png'));
    const url=await uploads.upload(new File([blob],`share-${crypto.randomUUID()}.png`,{type:'image/png'}));share({url,width:1200,height:630});
  }catch(e){setError(e);}finally{bitmap?.close();setBusy(false);}}
  async function save(){if(busy||uploads.busy)return;try{uploads.preserve();await commit(draft);uploads.confirmed();onClose();}catch(e){setError(e);}}
  return <Modal title="사이트·공유 설정" onClose={onClose} dirty={dirty} busy={busy||uploads.busy} className="editor-modal"><div className="editor-body">
    <Field label="사이트·공유 제목" value={draft.site.title} onChange={title=>setDraft(c=>({...c,site:{...c.site,title}}))}/>
    <Field label="공유 설명" value={draft.site.description} onChange={description=>setDraft(c=>({...c,site:{...c.site,description}}))} multiline/>
    <Field label="운영 HTTPS 주소" value={draft.site.url} onChange={url=>setDraft(c=>({...c,site:{...c.site,url}}))}/>
    <Field label="공유 이미지 URL" value={draft.site.shareImage.url} onChange={url=>share({url})}/>
    <label className="field"><span>공유 이미지 업로드 · 1200×630 남색 배경 안에 원본 비율로 배치</span><input aria-label="공유 이미지 업로드" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file);}}/></label>
    <Field label="공유 이미지 대체 설명" value={draft.site.shareImage.alt} onChange={alt=>share({alt})}/>
    <div className="form-row">{(['width','height'] as const).map(key=><label className="field" key={key}><span>이미지 {key==='width'?'너비':'높이'} (px)</span><input aria-label={`공유 이미지 ${key==='width'?'너비':'높이'}`} type="number" min="1" max="12000" value={draft.site.shareImage[key]} onChange={e=>share({[key]:Number(e.target.value)})}/></label>)}</div>
    <div className="share-preview"><SafeImage src={draft.site.shareImage.url} alt={draft.site.shareImage.alt}/><strong>{draft.site.title}</strong><p>{draft.site.description}</p></div>
    <button className="secondary" onClick={()=>share({...SHARE_IMAGE})}>기본 JD STUDIO 공유 이미지</button>
    <p className="editor-help">저장 후 새 페이지 요청의 서버 HTML/OG/Twitter에 반영됩니다. 재배포는 필요하지 않습니다. 이미 공유한 링크는 카카오·SNS 캐시를 갱신해야 할 수 있습니다. 업로드 완료와 DB 저장 완료는 별도입니다.</p><Errors error={error}/>
  </div><EditorFooter onClose={onClose} onSave={save} disabled={busy||uploads.busy}/></Modal>;
}
