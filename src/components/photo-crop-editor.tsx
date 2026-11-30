'use client';
import {useEffect,useRef,useState} from 'react';
import type {Crop} from '@/lib/config-schema';
import {cropRect,decodePhoto,displayFile,drawSquare} from '@/lib/about-images';
import {Modal} from './modal';
import {Errors} from './editor-fields';
export function PhotoCropEditor({file,initial,onApply,onClose}:{file:File;initial:Crop;onApply:(file:File,crop:Crop,width:number,height:number)=>Promise<void>;onClose:()=>void}) {
  const [image,setImage]=useState<ImageBitmap|null>(null),[crop,setCrop]=useState<Crop>(initial),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>();
  const canvas=useRef<HTMLCanvasElement>(null),drag=useRef<{x:number;y:number;crop:Crop;pointer:number}|null>(null);
  useEffect(()=>{let cancelled=false;let bitmap:ImageBitmap|undefined;void decodePhoto(file).then(value=>{bitmap=value;if(cancelled)value.close();else setImage(value);}).catch(e=>{if(!cancelled)setError(e);});return()=>{cancelled=true;bitmap?.close();};},[file]);
  useEffect(()=>{if(image&&canvas.current)drawSquare(canvas.current,image,crop,600);},[image,crop]);
  const side=image?cropRect(image.width,image.height,crop).side:0;
  async function apply(){if(!image||busy)return;setBusy(true);try{await onApply(await displayFile(image,crop),crop,image.width,image.height);onClose();}catch(e){setError(e);}finally{setBusy(false);}}
  return <Modal title="사진 크롭 · 1200×1200" onClose={onClose} busy={busy} className="editor-modal crop-modal">
    <div className="editor-body"><p className="editor-help">정사각형 안이 실제 표시 영역입니다. 사진을 드래그하거나 위치·확대를 조절하세요.</p>
      <canvas ref={canvas} width="600" height="600" className="crop-canvas" aria-label="정사각형 크롭 미리보기" onPointerDown={e=>{if(!image||busy)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,crop:{...crop},pointer:e.pointerId};}} onPointerMove={e=>{const d=drag.current;if(!d||!image||d.pointer!==e.pointerId)return;const r=e.currentTarget.getBoundingClientRect(),s=cropRect(image.width,image.height,d.crop).side;const dx=r.width*(image.width/s-1),dy=r.height*(image.height/s-1);setCrop({...d.crop,x:dx?Math.max(0,Math.min(1,d.crop.x-(e.clientX-d.x)/dx)):d.crop.x,y:dy?Math.max(0,Math.min(1,d.crop.y-(e.clientY-d.y)/dy)):d.crop.y});}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} />
      {image&&<p className="editor-help">원본 {image.width}×{image.height}px → 표시용 1200×1200px{side<1200&&<strong className="resolution-notice"> · 원본 해상도가 부족합니다. 출력 크기를 늘려도 화질이 좋아지지는 않습니다.</strong>}</p>}
      {(['x','y','zoom'] as const).map(key=><label className="field" key={key}><span>{key==='x'?'가로 위치':key==='y'?'세로 위치':'확대'} {Math.round(crop[key]*100)}{key==='zoom'?'%':''}</span><input aria-label={key==='x'?'크롭 가로 위치':key==='y'?'크롭 세로 위치':'크롭 확대'} type="range" min={key==='zoom'?100:0} max={key==='zoom'?400:100} step="1" value={crop[key]*100} disabled={!image||busy} onChange={e=>setCrop(c=>({...c,[key]:Number(e.target.value)/100}))} /></label>)}
      <Errors error={error}/>
    </div><div className="editor-footer"><button className="secondary" disabled={busy} onClick={onClose}>취소</button><button className="primary" disabled={!image||busy} onClick={()=>void apply()}>{busy?'처리·업로드 중…':'적용'}</button></div>
  </Modal>;
}
