import { PublicGalleryPage } from '@/components/public-gallery-page';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{year?:string;location?:string;friend?:string;page?:string;collection?:string}>}) {
  return <PublicGalleryPage kind="photo" filters={await searchParams}/>;
}
