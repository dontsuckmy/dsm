import express from 'express';
import session from 'cookie-session';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import ext from './extras.js';

const OWNER='888755923059867698';
const {DISCORD_CLIENT_ID:CID,DISCORD_CLIENT_SECRET:SECRET,BASE_URL='http://localhost:3000',SESSION_SECRET,DATA_DIR='./data',PORT=3000}=process.env;
if(!SESSION_SECRET) throw new Error('SESSION_SECRET manquant dans .env');
const UP=path.resolve(DATA_DIR,'uploads'), DB=path.resolve(DATA_DIR,'db.json');
fs.mkdirSync(UP,{recursive:true});
const db=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB)):{admins:[],categories:[],files:[],reviews:[],services:[],socials:[],invite:''};
db.forums??=[];db.topics??=[];db.userRoles??={};
db.roles??=[{id:'owner',name:'Owner',color:'#ffcc4d'},{id:'coadmin',name:'Co-admin',color:'#4de8ff'},{id:'admin',name:'Admin',color:'#7c6cff'}];
const role=uid=>db.roles.find(x=>x.id===(db.userRoles[uid]??(uid===OWNER?'owner':'')))||null;
const staff=uid=>uid===OWNER?{name:'Admin',color:'#ff5a5a'}:db.admins.includes(uid)?{name:'Co-admin',color:'#ffb347'}:null;
const author=x=>({...x,role:staff(x.uid)||role(x.uid)});
const last={};
const slow=(q,r,n)=>{const u=q.session.user.id;if(Date.now()-last[u]<5000)return r.status(429).json({error:'Attends quelques secondes'});last[u]=Date.now();n()};
const save=()=>{fs.writeFileSync(DB+'.tmp',JSON.stringify(db));fs.renameSync(DB+'.tmp',DB)};
const id=()=>crypto.randomUUID();
if(!db.categories.length) db.categories=['Scripts','Mods','Outils','Ressources','Autres'].map((name,i)=>({id:'cat'+i,name}));
const isAdmin=u=>!!u&&(u.id===OWNER||db.admins.includes(u.id));
if(!db.forums?.length) db.forums=[{id:'general',name:'Général',text:'Discute avec la communauté.'}];

const app=express();
app.set('trust proxy',1);
app.use(express.json());
app.use(session({name:'dsm',secret:SESSION_SECRET,maxAge:7*864e5,sameSite:'lax',httpOnly:true,secure:BASE_URL.startsWith('https')}));
app.use(express.static('public'));
const logged=(q,r,n)=>q.session.user?n():r.status(401).json({error:'Connecte-toi avec Discord'});
const admin=(q,r,n)=>isAdmin(q.session.user)?n():r.status(403).json({error:'Réservé aux admins'});
const owner=(q,r,n)=>q.session.user?.id===OWNER?n():r.status(403).json({error:'Réservé au propriétaire'});

const notify=content=>{if(db.webhook) fetch(db.webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content,allowed_mentions:{parse:[]}})}).catch(()=>{})};
ext(app,{db,save,id,logged,admin,isAdmin,notify});

// Connexion Discord
const redirect=BASE_URL+'/auth/callback';
app.get('/auth/login',(q,r)=>{
  q.session.state=id();
  r.redirect('https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:CID,response_type:'code',redirect_uri:redirect,scope:'identify',state:q.session.state}));
});
app.get('/auth/callback',async(q,r)=>{
  if(!q.query.code||q.query.state!==q.session.state) return r.redirect('/');
  try{
    const t=await (await fetch('https://discord.com/api/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:CID,client_secret:SECRET,grant_type:'authorization_code',code:q.query.code,redirect_uri:redirect})})).json();
    const u=await (await fetch('https://discord.com/api/users/@me',{headers:{Authorization:'Bearer '+t.access_token}})).json();
    if(u.id) {
      q.session.user={id:u.id,name:u.global_name||u.username,avatar:u.avatar};
      db.members??=[];if(!db.members.includes(u.id)){db.members.push(u.id);save()}
      if(db.webhook) fetch(db.webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({allowed_mentions:{parse:[]},
        embeds:[{title:'Nouvelle connexion au site',description:`**${q.session.user.name}** (<@${u.id}>)\nID : ${u.id}`,color:0x7c6cff,timestamp:new Date().toISOString()}]})}).catch(e=>console.error('Webhook',e.message));
    }
  }catch(e){console.error(e)}
  r.redirect('/');
});
app.get('/auth/logout',(q,r)=>{q.session=null;r.redirect('/')});

app.get('/api/data',(q,r)=>{
  const u=q.session.user;
  r.json({user:u&&{...u,admin:isAdmin(u),owner:u.id===OWNER},categories:db.categories,reviews:db.reviews.map(author),forums:db.forums,roles:db.roles,
    topics:db.topics.map(t=>({...author(t),replies:t.replies.map(author)})),
    userRoles:u?.id===OWNER?db.userRoles:{},services:db.services,socials:db.socials,invite:db.invite,title:db.title,about:db.about,members:db.members?.length||0,subtitle:db.subtitle,webhookSet:isAdmin(u)&&!!db.webhook,
    admins:isAdmin(u)?db.admins:[],
    files:db.files.map(({file,image,video,recs,...f})=>({...author(f),recs:recs?.length||0,hasImage:!!image,hasVideo:!!video}))});
});

// Fichiers
const upload=multer({
  storage:multer.diskStorage({destination:UP,filename:(q,f,cb)=>cb(null,id()+path.extname(f.originalname).toLowerCase())}),
  limits:{fileSize:500*1024*1024},
  fileFilter:(q,f,cb)=>{
    const ok={image:/\.(png|jpe?g|webp|gif)$/i,video:/\.(mp4|webm)$/i}[f.fieldname];
    cb(null,!ok||ok.test(f.originalname));
  }
});
app.post('/api/files',admin,upload.fields([{name:'file',maxCount:1},{name:'image',maxCount:1},{name:'video',maxCount:1}]),(q,r)=>{
  const f=q.files?.file?.[0];
  if(!f||!q.body.title) return r.status(400).json({error:'Titre et fichier obligatoires'});
  db.files.unshift({id:id(),uid:q.session.user.id,author:q.session.user.name,title:q.body.title,description:q.body.description,category:q.body.category,file:f.filename,
    name:Buffer.from(f.originalname,'latin1').toString(),image:q.files.image?.[0].filename,video:q.files.video?.[0].filename,downloads:0,version:q.body.version,size:f.size,date:Date.now()});
  save();r.json({ok:true});
});
app.post('/api/files/:id',admin,upload.fields([{name:'file',maxCount:1},{name:'image',maxCount:1},{name:'video',maxCount:1}]),(q,r)=>{
  const f=db.files.find(x=>x.id===q.params.id);
  if(!f) return r.sendStatus(404);
  Object.assign(f,{title:q.body.title||f.title,description:q.body.description,category:q.body.category,version:q.body.version});
  if(q.files?.file) f.size=q.files.file[0].size;
  for(const k of ['file','image','video']){
    const n=q.files?.[k]?.[0]; if(!n) continue;
    if(f[k]) fs.rmSync(path.join(UP,f[k]),{force:true});
    f[k]=n.filename; if(k==='file') f.name=Buffer.from(n.originalname,'latin1').toString();
  }
  save();r.json({ok:true});
});
app.post('/api/settings',admin,(q,r)=>{
  const {title,subtitle,webhook}=q.body;
  if(webhook&&!/^https:\/\/(ptb\.|canary\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(webhook)) return r.status(400).json({error:'URL de webhook Discord invalide'});
  db.about=String(q.body.about||'');db.title=String(title||'');db.subtitle=String(subtitle||'');
  if(webhook) db.webhook=webhook;
  save();r.json({ok:true});
});
app.delete('/api/webhook',admin,(q,r)=>{delete db.webhook;save();r.json({ok:true})});
app.get('/media/:id/:kind',(q,r)=>{
  const f=db.files.find(x=>x.id===q.params.id), k=q.params.kind;
  if(!f||!['image','video'].includes(k)||!f[k]) return r.sendStatus(404);
  r.sendFile(path.join(UP,f[k]));
});
app.get('/download/:id',(q,r)=>{
  if(!q.session.user) return r.redirect('/auth/login');
  const f=db.files.find(x=>x.id===q.params.id);
  if(!f) return r.sendStatus(404);
  f.downloads++;save();
  r.download(path.join(UP,f.file),f.name);
});

// Avis (vrais membres connectés uniquement)
app.post('/api/reviews',logged,(q,r)=>{
  const text=String(q.body.text||'').trim().slice(0,500), stars=Math.min(5,Math.max(1,parseInt(q.body.stars)||5));
  if(!text) return r.status(400).json({error:'Avis vide'});
  const {id:uid,name,avatar}=q.session.user;
  db.reviews=db.reviews.filter(x=>x.uid!==uid);
  db.reviews.unshift({id:id(),uid,name,avatar,text,stars,date:Date.now()});save();r.json({ok:true});
});

// Admin
app.post('/api/categories',admin,(q,r)=>{if(q.body.name)db.categories.push({id:id(),name:String(q.body.name)});save();r.json({ok:true})});
app.post('/api/services',admin,(q,r)=>{db.services.push({id:id(),name:String(q.body.name||''),text:String(q.body.text||'')});save();r.json({ok:true})});
app.post('/api/socials',admin,(q,r)=>{
  if(!/^https?:\/\//.test(q.body.url)) return r.status(400).json({error:'Le lien doit commencer par https://'});
  db.socials.push({id:id(),name:String(q.body.name||'Lien'),url:q.body.url});save();r.json({ok:true});
});
app.post('/api/invite',admin,(q,r)=>{
  if(!/^https:\/\/discord\.(gg|com)\//.test(q.body.url)) return r.status(400).json({error:'Lien discord.gg attendu'});
  db.invite=q.body.url;save();r.json({ok:true});
});
app.post('/api/admins',owner,(q,r)=>{
  if(!/^\d{17,20}$/.test(q.body.uid)) return r.status(400).json({error:'ID Discord invalide'});
  if(!db.admins.includes(q.body.uid))db.admins.push(q.body.uid);save();r.json({ok:true});
});
app.post('/api/forums',admin,(q,r)=>{
  if(!q.body.name) return r.status(400).json({error:'Nom obligatoire'});
  const f={id:id(),name:String(q.body.name),text:String(q.body.text||'')};
  q.body.place==='top'?db.forums.unshift(f):db.forums.push(f);save();r.json({ok:true});
});
app.post('/api/forums/:id/move',admin,(q,r)=>{
  const a=db.forums,i=a.findIndex(f=>f.id===q.params.id),j=i+(q.body.dir<0?-1:1);
  if(i>=0&&a[j]){[a[i],a[j]]=[a[j],a[i]];save()}
  r.json({ok:true});
});
app.post('/api/topics',logged,slow,(q,r)=>{
  const title=String(q.body.title||'').trim().slice(0,100),text=String(q.body.text||'').trim().slice(0,2000);
  if(!title||!text||!db.forums.some(f=>f.id===q.body.forum)) return r.status(400).json({error:'Sujet incomplet'});
  const {id:uid,name}=q.session.user;
  db.topics.unshift({id:id(),forum:q.body.forum,title,text,uid,name,replies:[]});save();r.json({ok:true});
});
app.post('/api/topics/:id/replies',logged,slow,(q,r)=>{
  const t=db.topics.find(x=>x.id===q.params.id),text=String(q.body.text||'').trim().slice(0,2000);
  if(!t||t.locked||!text) return r.status(400).json({error:'Réponse impossible'});
  const {id:uid,name}=q.session.user;
  t.replies.push({id:id(),uid,name,text});save();r.json({ok:true});
});
app.post('/api/topics/:id/:flag',admin,(q,r)=>{
  const t=db.topics.find(x=>x.id===q.params.id),k=q.params.flag;
  if(t&&['pinned','locked'].includes(k)){t[k]=!t[k];save()}
  r.json({ok:true});
});
app.delete('/api/topics/:id/replies/:rid',admin,(q,r)=>{
  const t=db.topics.find(x=>x.id===q.params.id);
  if(t){t.replies=t.replies.filter(x=>x.id!==q.params.rid);save()}
  r.json({ok:true});
});
app.post('/api/roles',owner,(q,r)=>{
  if(!q.body.name) return r.status(400).json({error:'Nom obligatoire'});
  db.roles.push({id:id(),name:String(q.body.name).slice(0,30),color:/^#[0-9a-f]{6}$/i.test(q.body.color)?q.body.color:'#7c6cff'});save();r.json({ok:true});
});
app.post('/api/userroles',owner,(q,r)=>{
  if(!/^\d{17,20}$/.test(q.body.uid)) return r.status(400).json({error:'ID Discord invalide'});
  db.userRoles[q.body.uid]=String(q.body.role||'');save();r.json({ok:true});
});
app.delete('/api/roles/:id',owner,(q,r)=>{db.roles=db.roles.filter(x=>x.id!==q.params.id);save();r.json({ok:true})});
app.delete('/api/admins/:id',owner,(q,r)=>{db.admins=db.admins.filter(a=>a!==q.params.id);save();r.json({ok:true})});
app.delete('/api/:type/:id',admin,(q,r)=>{
  const {type,id:i}=q.params;
  if(!['files','categories','services','socials','reviews','forums','topics'].includes(type)) return r.sendStatus(404);
  const x=db[type].find(v=>v.id===i);
  if(type==='files'&&x) for(const n of [x.file,x.image,x.video]) if(n) fs.rmSync(path.join(UP,n),{force:true});
  if(type==='forums') db.topics=db.topics.filter(t=>t.forum!==i);
  db[type]=db[type].filter(v=>v.id!==i);save();r.json({ok:true});
});
app.use((e,q,r,n)=>{console.error(e);r.status(400).json({error:e.message})});
app.listen(PORT,()=>console.log('DSM en ligne : '+BASE_URL));
