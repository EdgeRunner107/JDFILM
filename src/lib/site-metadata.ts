import type { Metadata } from 'next';
import type { SiteConfig } from './config-schema';
import { SHARE_IMAGE } from './site-identity';
export function buildMetadata(c: SiteConfig): Metadata {
  const image = c.site.shareImage.url ? c.site.shareImage : SHARE_IMAGE;
  const imageUrl = new URL(image.url, c.site.url).href;
  return {
    metadataBase: new URL(c.site.url),
    title: { absolute:c.site.title }, description:c.site.description,
    alternates:{canonical:c.site.url},
    openGraph:{title:c.site.title,description:c.site.description,type:'website',url:c.site.url,locale:'ko_KR',images:[{url:imageUrl,width:image.width,height:image.height,alt:image.alt}]},
    twitter:{card:'summary_large_image',title:c.site.title,description:c.site.description,images:[{url:imageUrl,alt:image.alt}]},
  };
}
