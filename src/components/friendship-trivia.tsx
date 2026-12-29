'use client';
import {useState} from 'react';
export function FriendshipTrivia({title,answer}:{title:string;answer:string}){const [show,setShow]=useState(false);return <div className="paper-card p-6"><p className="eyebrow">From a real memory</p><h3 className="mt-2 text-2xl">Where were we for “{title}”?</h3><button type="button" className="button button-outline mt-4" onClick={()=>setShow(true)}>Reveal place</button>{show&&<p className="mt-4 font-sans" role="status">{answer}</p>}</div>}
