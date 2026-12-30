import { createMemory,updateMemory } from '@/features/memories/actions';
import { SubmitButton } from '@/components/submit-button';
import { FormMessage } from '@/components/auth-panel';
import { MediaFormGuard } from '@/components/media-form-guard';
import { LocationPicker } from '@/components/location-picker';
import { DatePicker } from '@/components/date-picker';
import { Dropdown } from '@/components/dropdown';
type Album={id:string;title:string;story:string;starts_at:string|null;location_name:string|null;latitude:number|null;longitude:number|null;category:string;visibility:string;recap_location_public?:boolean;public_location_name_consent?:boolean};
type Friend={user_id:string;display_name:string|null;nickname:string|null};
export function MemoryForm({album,friends,attendees,notice,error}:{album?:Album;friends:Friend[];attendees?:string[];notice?:string;error?:string}) {
  const date=album?.starts_at?new Date(new Date(album.starts_at).getTime()+3600000).toISOString().slice(0,16):'';
  if (!album) return <main className="max-w-3xl py-12 pb-24">
    <p className="eyebrow">A NEW CHAPTER</p><h1 className="editorial-heading my-6">Create a hangout.</h1>
    <p className="muted max-w-xl font-sans text-sm">Start with the day. Add photos on the next screen; the story, people and place can wait.</p>
    <FormMessage notice={notice} error={error}/>
    <form action={createMemory} className="paper-card mt-7 space-y-6 p-6 font-sans text-sm sm:p-9">
      <label className="block">What should we call this day?<input name="title" className="field mt-2" maxLength={120} placeholder="A day worth remembering" required/></label>
      <DatePicker name="starts_at" label="When was it? (WAT)" withTime/>
      <input type="hidden" name="category" value="hangout"/><input type="hidden" name="story" value=""/><input type="hidden" name="location_name" value=""/><input type="hidden" name="latitude" value=""/><input type="hidden" name="longitude" value=""/>
      <p className="muted">This album starts private. You can fill in the rest any time.</p>
      <MediaFormGuard/><SubmitButton pendingLabel="Creating…">Continue to photos →</SubmitButton>
    </form>
  </main>;
  return <main className="max-w-3xl py-12 pb-24"><p className="eyebrow">A NEW CHAPTER</p><h1 className="editorial-heading my-6">{album?'Edit this hangout.':'Create a hangout.'}</h1><FormMessage notice={notice} error={error}/><form action={album?updateMemory:createMemory} className="paper-card space-y-5 p-6 font-sans text-sm sm:p-9">{album && <input type="hidden" name="id" value={album.id}/>}
    <label className="block">Album title<input name="title" className="field mt-2" maxLength={120} defaultValue={album?.title} required/></label>
    <div className="grid gap-5 sm:grid-cols-2"><DatePicker name="starts_at" label="Date and time (WAT)" defaultValue={date} withTime/><Dropdown name="category" label="Category" defaultValue={album?.category??'hangout'} options={[{value:'hangout',label:'Hangout'},{value:'moment',label:'Moment'},{value:'celebration',label:'Celebration'},{value:'trip',label:'Trip'},{value:'other',label:'Other'}]}/></div>
    <LocationPicker latitude={album?.latitude} longitude={album?.longitude} name={album?.location_name}/>
    <label className="flex items-start gap-2"><input type="checkbox" name="public_location_name_consent" defaultChecked={album?.public_location_name_consent??false}/>Show this place name in the public yearbook and recap if the album is published.</label>
    <label className="flex items-start gap-2"><input type="checkbox" name="recap_location_public" defaultChecked={album?.recap_location_public??false}/>Allow this pin to appear on a public recap map if the album is published.</label>
    <label className="block">What happened?<textarea name="story" className="field mt-2 min-h-36" maxLength={10000} defaultValue={album?.story??''}/></label>
    <fieldset><legend className="mb-2">Who was there?</legend>{friends.length?<div className="grid max-h-44 gap-2 overflow-auto rounded border border-[#d9cfc0] p-3 sm:grid-cols-2">{friends.map(friend=><label className="flex items-center gap-2" key={friend.user_id}><input type="checkbox" name="attendees" value={friend.user_id} defaultChecked={attendees?.includes(friend.user_id)}/>{friend.display_name||friend.nickname||'Friend'}</label>)}</div>:<p className="muted">Invite friends to tag attendees.</p>}</fieldset>
    <p className="muted font-sans text-sm">Albums begin private. Change visibility from Studio Publishing after saving.</p>
    <MediaFormGuard/><SubmitButton pendingLabel={album?'Saving…':'Creating…'}>{album?'Save album':'Create album'}</SubmitButton>
  </form></main>;
}
