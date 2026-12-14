'use client';
import React,{useEffect,useState} from 'react';
import {Factory,LogOut,RotateCcw} from 'lucide-react';
import {roleNames} from '@/lib/permissions';
import {isTestMode,testWorkspace} from '@/lib/app-fetch';
const descriptions:Record<string,string>={Admin:'Alle Funktionen und Benutzerverwaltung',Geschäftsführung:'Betrieb, Auswertungen und Finanzen','Arbeitsvorbereitung / Disposition':'Aufträge, Personal, Material und Planung',Büro:'Kunden, Aufträge und Zeitfreigaben',Werkstatt:'Eigene Werkstatteinsätze und Zeiten',Monteur:'Eigene Montageeinsätze und Zeiten',Service:'Eigene Serviceeinsätze und Zeiten'};
export default function TestAccess({children}:{children:React.ReactNode}){
 const [mode,setMode]=useState<boolean|null>(null),[role,setRole]=useState<string|null>(null),[error,setError]=useState('');
 useEffect(()=>{setMode(isTestMode())},[]);
 async function select(value:string){try{(await testWorkspace()).select(value);setRole(value);setError('')}catch(e:any){setError(e.message)}}
 async function logout(){(await testWorkspace()).logout();setRole(null)}
 if(mode===null)return <div className="loading"><h1>KREIDL</h1><p>Betriebsplanung wird geladen …</p></div>;
 if(!mode)return <>{children}</>;
 if(!role)return <main className="test-login"><section><div className="brand"><div className="brand-symbol"><Factory size={25}/></div><div>KREIDL<small>ROLLENTEST</small></div></div><span className="badge blue">Testzugang ohne Passwort</span><h1>Benutzerrolle auswählen</h1><p>Prüfe Ansichten und Berechtigungen mit Beispieldaten. Änderungen bleiben für diesen geöffneten Test im Browser erhalten. Neuladen setzt die Testdaten zurück.</p><div className="test-role-grid">{roleNames.map(name=><button key={name} onClick={()=>select(name)}><strong>{name}</strong><span>{descriptions[name]}</span></button>)}</div>{error&&<p role="alert">{error}</p>}<a className="btn" href="/">Zur Betriebsanwendung</a></section></main>;
 return <div className="test-shell"><div className="test-banner" role="region" aria-label="Rollentest"><span><strong>TESTMODUS · {role}</strong><small>Beispieldaten · nur in diesem Browser</small></span><div><button className="btn" onClick={logout}><LogOut size={16}/> Test-Abmelden / Rolle wechseln</button><button className="btn" onClick={()=>window.location.reload()}><RotateCcw size={16}/> Test zurücksetzen</button><a className="btn" href="/">Betriebsanwendung</a></div></div><React.Fragment key={role}>{children}</React.Fragment></div>;
}
