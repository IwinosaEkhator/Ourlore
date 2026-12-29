import { redirect } from 'next/navigation';
export default async function Page({params}:{params:Promise<{year:string}>}){const {year}=await params;redirect(/^\d{4}$/.test(year)?`/recaps/${year}`:'/recaps');}
