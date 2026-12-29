import { PublicGalleryPage } from '@/components/public-gallery-page';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{year?:string;location?:string;friend?:string;page?:string}>}) {
  return <PublicGalleryPage kind="video" filters={await searchParams}/>;
}
