import express from 'express';
import session from 'cookie-session';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const OWNER='888755923059867698';
const {DISCORD_CLIENT_ID:CID,DISCORD_CLIENT_SECRET:SECRET,BASE_URL='http://localhost:3000',SESSION_SECRET,DATA_DIR='./data',PORT=3000}=process.env;
if(!SESSION_SECRET) throw new Error('SESSION_SECRET manquant dans .env');
const UP=path.resolve(DATA_DIR,'uploads'), DB=path.resolve(DATA_DIR,'db.json');
fs.mkdirSync(UP,{recursive:true});
const db=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB)):{admins:[],categories:[],files:[],reviews:[],services:[],socials:[],invite:''};
const save=()=>{fs.writeFileSync(DB+'.tmp',JSON.stringify(db));fs.renameSync(DB+'.tmp',DB)};
const id=()=>crypto.randomUUID();
const isAdmin=u=>!!u&&(u.id===OWNER||db.admins.includes(u.id));

const app=express();
app.set('trust proxy',1);
app.use(express.json());
app.use(session({name:'dsm',secret:SESSION_SECRET,maxAge:7*864e5,sameSite:'lax',httpOnly:true,secure:BASE_URL.startsWith('https')}));
app.use(express.static('public'));
const logged=(q,r,n)=>q.session.user?n():r.status(401).json({error:'Connecte-toi avec Discord'});
const admin=(q,r,n)=>isAdmin(q.session.user)?n():r.status(403).json({error:'Réservé aux admins'});
const owner=(q,r,n)=>q.session.user?.id===OWNER?n():r.status(403).json({error:'Réservé au propriétaire'});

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
    if(u.id) q.session.user={id:u.id,name:u.global_name||u.username};
  }catch(e){console.error(e)}
  r.redirect('/');
});
app.get('/auth/logout',(q,r)=>{q.session=null;r.redirect('/')});

app.get('/api/data',(q,r)=>{
  const u=q.session.user;
  r.json({user:u&&{...u,admin:isAdmin(u),owner:u.id===OWNER},categories:db.categories,reviews:db.reviews,services:db.services,socials:db.socials,invite:db.invite,
    admins:isAdmin(u)?db.admins:[],
    files:db.files.map(({file,image,video,...f})=>({...f,hasImage:!!image,hasVideo:!!video}))});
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
  db.files.unshift({id:id(),title:q.body.title,description:q.body.description,category:q.body.category,file:f.filename,
    name:Buffer.from(f.originalname,'latin1').toString(),image:q.files.image?.[0].filename,video:q.files.video?.[0].filename,downloads:0});
  save();r.json({ok:true});
});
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
  const {id:uid,name}=q.session.user;
  db.reviews=db.reviews.filter(x=>x.uid!==uid);
  db.reviews.unshift({id:id(),uid,name,text,stars});save();r.json({ok:true});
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
app.delete('/api/admins/:id',owner,(q,r)=>{db.admins=db.admins.filter(a=>a!==q.params.id);save();r.json({ok:true})});
app.delete('/api/:type/:id',admin,(q,r)=>{
  const {type,id:i}=q.params;
  if(!['files','categories','services','socials','reviews'].includes(type)) return r.sendStatus(404);
  const x=db[type].find(v=>v.id===i);
  if(type==='files'&&x) for(const n of [x.file,x.image,x.video]) if(n) fs.rmSync(path.join(UP,n),{force:true});
  db[type]=db[type].filter(v=>v.id!==i);save();r.json({ok:true});
});
app.use((e,q,r,n)=>{console.error(e);r.status(400).json({error:e.message})});
app.listen(PORT,'0.0.0.0',()=>console.log('DSM en ligne sur le port '+PORT));
