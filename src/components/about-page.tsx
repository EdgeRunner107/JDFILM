'use client';
import {useSite} from './site-provider';
import {Editable,type TextEdit} from './editable';
import {AboutCollage} from './about-collage';
import type {ReactNode} from 'react';
export function AboutPage({admin,onTextEdit,onImagesEdit}:{admin:boolean;onTextEdit:(edit:TextEdit)=>void;onImagesEdit:(id?:string,add?:boolean)=>void}) {
  const {effective:config}=useSite(),about=config.pages.about;
  function text(label:string,field:string,value:string,children:ReactNode,multiline=false){return <Editable admin={admin} label={label} path={['pages','about',field]} value={value} onEdit={onTextEdit} multiline={multiline}>{children}</Editable>;}
  return <section className="about-page" aria-labelledby="about-title">
    <div className="about-heading">{text('ABOUT 제목','title',about.title,<h1 id="about-title">{about.title}</h1>)}{text('ABOUT 우측 소개','subtitle',about.subtitle,<p>{about.subtitle}</p>)}</div>
    {admin&&<div className="about-tools"><button className="admin-button" onClick={()=>onImagesEdit()}>콜라주 편집</button><button className="admin-button" onClick={()=>onImagesEdit(undefined,true)}>사진 추가</button></div>}
    <div className="about-body">
    <AboutCollage images={about.images} admin={admin} onEdit={id=>onImagesEdit(id)} guidance={<>
      <div className="gallery-desktop-hint">{text('ABOUT 드래그 안내','dragLabel',about.dragLabel,<p>{about.dragLabel}</p>,true)}</div>
      <div className="gallery-mobile-hint">{text('ABOUT 스와이프 안내','swipeLabel',about.swipeLabel,<p>{about.swipeLabel}</p>,true)}</div>
    </>}/>
    <div className="about-introduction">
      {text('ABOUT 소개 위 문구','eyebrow',about.eyebrow,<p className="about-eyebrow">{about.eyebrow}</p>)}
      {(about.description||admin)&&text('ABOUT 소개 제목','description',about.description,<h2 className="about-intro-title">{about.description}</h2>,true)}
      {(about.body||admin)&&text('ABOUT 소개 본문','body',about.body,<p className="about-intro-body">{about.body}</p>,true)}
      <div className="about-areas">{about.areas.map((area,i)=><Editable key={area.id} admin={admin} label={`작업 분야 ${i+1}`} path={['pages','about','areas',i,'label']} value={area.label} onEdit={onTextEdit}><p>{area.label}</p></Editable>)}</div>
      {text('ABOUT CONTACT 링크','contactLabel',about.contactLabel,<a className="about-contact" href="#contact">{about.contactLabel}</a>)}
    </div>
    </div>
    <div className="about-page-footer">{text('ABOUT 푸터 왼쪽','footerLeft',about.footerLeft,<p>{about.footerLeft}</p>)}{text('ABOUT 푸터 오른쪽','footerRight',about.footerRight,<p>{about.footerRight}</p>)}</div>
  </section>;
}
