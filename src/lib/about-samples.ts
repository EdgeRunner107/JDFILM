import type {AboutImage} from './config-schema';

const directory='/assets/about-samples/';
const samples=[
  ['camera-operator','01-camera-operator.webp','촬영 현장의 카메라 오퍼레이터'],
  ['cinema-camera','02-cinema-camera.webp','시네마 카메라와 렌즈'],
  ['lit-set','03-lit-film-set.webp','조명과 인물이 있는 촬영 현장'],
  ['monitor','04-camera-monitor.webp','카메라 장비를 조작하는 모습'],
  ['coast','05-coastal-sunset.webp','노을이 비치는 영화적인 해안 풍경'],
  ['studio-team','06-studio-crew.webp','스튜디오 촬영팀과 조명 세팅'],
] as const;

// Stable IDs; each sample can be replaced independently through the normal editor.
// Source files are bundled locally. No runtime stock-photo requests or DB writes.
export function aboutSamples():AboutImage[]{
  return samples.map(([id,file,description])=>({id:`sample-${id}`,url:directory+file,alt:`샘플 사진: ${description}`,caption:'',original:null,display:null,crop:{x:.5,y:.5,zoom:1}}));
}
export function isAboutSample(url:string):boolean{return samples.some(([,file])=>url===directory+file);}
