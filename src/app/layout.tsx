import type { Metadata } from 'next';
import { SiteProvider } from '@/components/site-provider';
import { metadataConfig } from '@/lib/server-metadata';
import { buildMetadata } from '@/lib/site-metadata';
import './globals.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> { return buildMetadata(await metadataConfig()); }
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><SiteProvider>{children}</SiteProvider></body></html>;
}
