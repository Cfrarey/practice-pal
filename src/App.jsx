import React, { useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
  : null;
const studentColumns = 'id,family_id,name,instrument,weekly_goal_minutes,created_at';
const sessionColumns = 'id,family_id,student_id,practice_date,minutes,category,focus,notes,teacher_notes,created_at';
const instruments = ['Piano','Guitar','Violin','Viola','Cello','Flute','Clarinet','Saxophone','Trumpet','Trombone','French Horn','Drums','Percussion','Voice','Other'];
const categories = ['Other','Warm-up','Scales','Technique','Repertoire','Sight Reading','Ear Training','Performance Preparation'];
const palette = { navy:'var(--pp-text)',blue:'var(--pp-accent)',purple:'var(--pp-purple)',bg:'var(--pp-bg)',gray:'var(--pp-muted)',border:'var(--pp-border)',green:'var(--pp-green)',red:'var(--pp-red)' };
const surface='var(--pp-surface)';
const style = {
  page:{minHeight:'100vh',background:palette.bg,color:palette.navy,fontFamily:'Arial,sans-serif',padding:'20px 14px',boxSizing:'border-box'},
  shell:{maxWidth:1100,margin:'0 auto'},
  card:{background:surface,border:`1px solid ${palette.border}`,borderRadius:18,padding:22,marginBottom:16},
  button:{background:palette.blue,color:'#fff',border:0,borderRadius:10,padding:'12px 18px',fontSize:15,fontWeight:700,cursor:'pointer'},
  secondary:{background:surface,color:palette.navy,border:`1px solid ${palette.border}`,borderRadius:10,padding:'11px 15px',cursor:'pointer'},
  input:{display:'block',width:'100%',boxSizing:'border-box',padding:12,marginTop:6,marginBottom:16,border:`1px solid ${palette.border}`,borderRadius:10,fontSize:16,background:surface,color:palette.navy}
};
const blankStudent = {name:'',instrument:'',weekly_goal_minutes:'60'};
const blankEntry = {student_id:'',practice_date:'',minutes:'',category:'Other',focus:'',notes:'',teacher_notes:''};
function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function parseLocalDate(value) {
  const [y,m,d] = value.split('-').map(Number);
  return new Date(y,m-1,d);
}
function mondayOf(date = new Date()) {
  const d = new Date(date.getFullYear(),date.getMonth(),date.getDate());
  d.setDate(d.getDate() - (d.getDay()+6)%7);
  return d;
}
function sundayOf(monday) {
  const d = new Date(monday);
  d.setDate(d.getDate()+6);
  return d;
}
function formatDate(date) {return date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});}
function formatClock(seconds) {
  const n = Math.max(0,Math.floor(seconds));
  const h=Math.floor(n/3600),m=Math.floor((n%3600)/60),s=n%60;
  const two = v => String(v).padStart(2,'0');
  return h ? `${two(h)}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
function weeklyMinutes(sessions,studentId,monday) {
  const first=localDate(monday),last=localDate(sundayOf(monday));
  return sessions.filter(s=>s.student_id===studentId&&s.practice_date>=first&&s.practice_date<=last)
    .reduce((sum,s)=>sum+Number(s.minutes||0),0);
}
function Progress({value,goal}) {
  const pct=goal>0?Math.min(100,Math.round(value/goal*100)):0;
  return <div><div style={{display:'flex',justifyContent:'space-between',fontSize:13,marginBottom:8}}><span>{value} / {goal} minutes</span><strong>{pct}%</strong></div><div style={{height:11,borderRadius:20,background:palette.border,overflow:'hidden'}}><div style={{width:`${pct}%`,height:'100%',background:palette.purple}}/></div></div>;
}
function FormField({label,id,children}) {return <label htmlFor={id} style={{display:'block',fontWeight:600}}>{label}{children}</label>;}

const themeCss = `
:root{--pp-text:#172554;--pp-accent:#2563eb;--pp-purple:#7c3aed;--pp-bg:#f3f6ff;--pp-surface:#ffffff;--pp-muted:#64748b;--pp-border:#e2e8f0;--pp-green:#15803d;--pp-red:#b91c1c;color-scheme:light}
:root[data-practice-pal-theme=dark]{--pp-text:#e8efff;--pp-accent:#3b82f6;--pp-purple:#a78bfa;--pp-bg:#0f172a;--pp-surface:#1e293b;--pp-muted:#aab9ce;--pp-border:#475569;--pp-green:#86efac;--pp-red:#fca5a5;color-scheme:dark}
:root[data-practice-pal-theme=dark] input,:root[data-practice-pal-theme=dark] select,:root[data-practice-pal-theme=dark] textarea{color:var(--pp-text);background:var(--pp-surface);border-color:var(--pp-border)}
:root[data-practice-pal-theme=dark] input::placeholder,:root[data-practice-pal-theme=dark] textarea::placeholder{color:var(--pp-muted)}
`;
function HomeAdminRecovery({onClose}) {
  const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false),[parent,setParent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[done,setDone]=useState(false);
  const [client]=useState(()=>createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'pp-admin-recovery'}}));
  async function submit(e){e.preventDefault();setBusy(true);setMessage('');try{
    if(!sent){await client.auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:false}});setSent(true);setMessage('If the account is eligible, check its email for a verification code.');}
    else {const {error}=await client.auth.verifyOtp({email:email.trim(),token:code.trim(),type:'email'});if(error)throw error;
      const result=await client.rpc('practice_pal_home_admin_recovery',{p_parent:parent});if(result.error)throw result.error;
      setDone(true);setMessage('Recovery completed. Sign in again with your existing family password and create new passwords.');}
  }catch{setMessage('Recovery could not be completed. Check the code, request a new one, or contact support.');}finally{if(sent)await client.auth.signOut({scope:'local'});setBusy(false);}}
  return <main style={style.page}><section style={{...style.card,maxWidth:460,margin:'40px auto'}}><h1>Administrator Recovery</h1><p>For registered platform administrators only. Verify your email to reset your own administrator password.</p>{!done&&<form onSubmit={submit}><FormField id="recoverEmail" label="Administrator email"><input id="recoverEmail" type="email" required disabled={sent||busy} value={email} onChange={e=>setEmail(e.target.value)} style={style.input}/></FormField>{sent&&<><FormField id="recoverCode" label="Email verification code"><input id="recoverCode" required autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e=>setCode(e.target.value)} style={style.input}/></FormField><label><input type="checkbox" checked={parent} onChange={e=>setParent(e.target.checked)}/> Also reset Parent Mode for my own family</label><p>Existing unlock sessions will be revoked.</p></>}<button disabled={busy} style={style.button}>{sent?'Verify and reset':'Send verification code'}</button></form>}{message&&<p role="status">{message}</p>}<button disabled={busy} style={style.secondary} onClick={onClose}>Back to sign in</button></section></main>;
}

export default function App() {
  const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('practice_pal_theme')==='dark'?'dark':'light';}catch{return 'light';}});
  useEffect(()=>{let el=document.getElementById('practice-pal-theme-css');if(!el){el=document.createElement('style');el.id='practice-pal-theme-css';document.head.appendChild(el);}el.textContent=themeCss;document.documentElement.dataset.practicePalTheme=theme;try{localStorage.setItem('practice_pal_theme',theme);}catch{}},[theme]);
  const themeButton=<button type="button" style={style.secondary} onClick={()=>setTheme(v=>v==='dark'?'light':'dark')}>{theme==='dark'?'☀️ Light Mode':'🌙 Dark Mode'}</button>;
  const [homeRecovery,setHomeRecovery]=useState(false);
  const [session,setSession]=useState(null),[authLoading,setAuthLoading]=useState(true);
  const [activationSetup,setActivationSetup]=useState(false),[activationCode,setActivationCode]=useState(''),[activationError,setActivationError]=useState('');
  const [registerMode,setRegisterMode]=useState(false),[registerEmail,setRegisterEmail]=useState(''),[registerPassword,setRegisterPassword]=useState(''),[registerMessage,setRegisterMessage]=useState('');
  const [issuedCode,setIssuedCode]=useState('');
  const [platformAdmin,setPlatformAdmin]=useState(false),[adminView,setAdminView]=useState(false),[adminData,setAdminData]=useState(null),[adminError,setAdminError]=useState(''),[adminBusy,setAdminBusy]=useState(false);
  const [adminUnlocked,setAdminUnlocked]=useState(false),[adminConfigured,setAdminConfigured]=useState(null),[adminPassword,setAdminPassword]=useState(''),[adminConfirm,setAdminConfirm]=useState('');
  const [newInviteEmail,setNewInviteEmail]=useState(''),[newInviteFamily,setNewInviteFamily]=useState('');
  const [managedFamily,setManagedFamily]=useState(''),[managedStudents,setManagedStudents]=useState([]),[recoveryMessage,setRecoveryMessage]=useState('');
  const [familyDetail,setFamilyDetail]=useState(null),[familyForm,setFamilyForm]=useState({}),[familyAction,setFamilyAction]=useState(''),[familySearch,setFamilySearch]=useState('');
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[authError,setAuthError]=useState('');
  const [familyId,setFamilyId]=useState(null),[familyLoading,setFamilyLoading]=useState(false),[familyError,setFamilyError]=useState('');
  const [students,setStudents]=useState([]),[sessions,setSessions]=useState([]),[dataLoading,setDataLoading]=useState(false);
  const [studentError,setStudentError]=useState(''),[sessionError,setSessionError]=useState(''),[notice,setNotice]=useState('');
  const [tab,setTab]=useState('dashboard'),[busy,setBusy]=useState(false);
  const [screen,setScreen]=useState(() => { try { return sessionStorage.getItem('practice_pal_roster') ? 'splash' : 'family-login'; } catch { return 'family-login'; } });
  const [transitioning,setTransitioning]=useState(false);
