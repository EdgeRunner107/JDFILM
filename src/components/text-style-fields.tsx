'use client';
import { FONT_IDS, type TextStyle } from '@/lib/config-schema';
import { FONTS } from '@/lib/typography';
export function TextStyleFields({ value, onChange, label = '텍스트', defaultSize }: { value: TextStyle; onChange: (next: TextStyle) => void; label?: string; defaultSize?: number }) {
  return <fieldset className="style-fields"><legend>{label} 글자 스타일</legend>
    <label className="field"><span>폰트</span><select aria-label={`${label} 폰트`} value={value.font ?? ''} onChange={e => onChange({ ...value, font: (e.target.value || undefined) as TextStyle['font'] })}><option value="">전체 기본 폰트</option>{FONT_IDS.map(id => <option key={id} value={id}>{FONTS[id].label}</option>)}</select></label>
    <div className="form-row">{(['desktop', 'mobile'] as const).map(device => <label className="field" key={device}><span>{device === 'desktop' ? 'PC' : '모바일'} 글자 크기 (px)</span><input aria-label={`${label} ${device === 'desktop' ? 'PC' : '모바일'} 크기`} type="number" min="8" max={device === 'desktop' ? 300 : 180} step="1" placeholder={defaultSize === undefined ? '기존 디자인' : `${defaultSize}px 기본값`} value={value[device] ?? defaultSize ?? ''} onChange={e => onChange({ ...value, [device]: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>)}</div>
    <button className="secondary" type="button" onClick={() => onChange({})}>전체 기본값으로 되돌리기</button>
  </fieldset>;
}
