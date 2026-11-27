import type { Metadata } from 'next';
import { SiteProvider } from '@/components/site-provider';
import { DEFAULT_CONFIG } from '@/lib/default-config';
import './globals.css';

export const metadata: Metadata = { title: DEFAULT_CONFIG.site.title, description: 'FRAME — Film, music, fashion, culture, people. Cinematography portfolio.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><SiteProvider>{children}</SiteProvider></body></html>;
}
