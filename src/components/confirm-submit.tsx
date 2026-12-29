'use client';
import { useFormStatus } from 'react-dom';
export function ConfirmSubmit({children,message,className='button button-outline',formId}:{children:React.ReactNode;message:string;className?:string;formId?:string}) {
  const {pending}=useFormStatus();
  return <button className={className} form={formId} disabled={pending} type="submit" onClick={event=>{if(!window.confirm(message))event.preventDefault()}}>{pending?'Working…':children}</button>;
}
