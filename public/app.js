const $=s=>document.querySelector(s);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(Boolean));return e};
let D,cat='';
async function api(url,opt){
  const r=await fetch(url,opt), j=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error||'Erreur '+r.status);
  return j;
}
const del=(type,i)=>D.user?.admin&&el('button',{type:'button',className:'ghost',textContent:'Supprimer',onclick:async()=>{await api(`/api/${type}/${i}`,{method:'DELETE'});load()}});
const badge=r=>r&&el('span',{className:'badge',textContent:r.name,style:`color:${r.color};border-color:${r.color}`});
const who=(name,role)=>el('div',{},el('b',{textContent:name+' '}),badge(role));
const act=(text,url,body)=>D.user?.admin&&el('button',{type:'button',className:'ghost',textContent:text,onclick:async()=>{await post(url,body);load()}});
const post=(url,body={})=>api('/api/'+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
function writer(url,extra,withTitle){
  const f=el('form',{},withTitle&&el('input',{name:'title',placeholder:'Titre du sujet',required:true,maxLength:100}),
    el('textarea',{name:'text',placeholder:'Ton message',required:true,maxLength:2000}),el('button',{textContent:withTitle?'Créer le sujet':'Répondre'}));
  f.onsubmit=async e=>{e.preventDefault();try{await post(url,{...Object.fromEntries(new FormData(f)),...extra});await load()}catch(x){alert(x.message)}};
  return f;
}
const opened=new Set();
function topic(t){
  const d=el('details',{open:opened.has(t.id)},
    el('summary',{textContent:`${t.pinned?'📌 ':''}${t.locked?'🔒 ':''}${t.title} (${t.replies.length})`}),
    who(t.name,t.role),el('p',{textContent:t.text}),
    act(t.pinned?'Désépingler':'Épingler',`topics/${t.id}/pinned`),act(t.locked?'Rouvrir':'Fermer',`topics/${t.id}/locked`),del('topics',t.id),
    ...t.replies.map(r=>el('article',{},who(r.name,r.role),el('p',{textContent:r.text}),del(`topics/${t.id}/replies`,r.id))),
    !t.locked&&D.user&&writer(`topics/${t.id}/replies`));
  d.ontoggle=()=>d.open?opened.add(t.id):opened.delete(t.id);
  return d;
}
function forums(){
  fill('#forums',D.forums.map(f=>el('article',{},el('h3',{textContent:f.name}),el('p',{textContent:f.text}),
    act('↑',`forums/${f.id}/move`,{dir:-1}),act('↓',`forums/${f.id}/move`,{dir:1}),del('forums',f.id),
    ...D.topics.filter(t=>t.forum===f.id).sort((a,b)=>!!b.pinned-!!a.pinned).map(topic),
    D.user?writer('topics',{forum:f.id},true):discord('/auth/login','Se connecter pour participer'))),'Aucune catégorie de forum pour le moment.');
}
const fill=(s,items,empty)=>$(s).replaceChildren(...(items.length?items:[el('p',{textContent:empty})]));
const discord=(href,text)=>el('a',{className:'btn',href},el('img',{src:'https://cdn.simpleicons.org/discord/white',alt:''}),text);
function render(){
  const u=D.user, title=D.title||'DSM Drop';
  document.title=$('h1').textContent=title;
  $('header p').textContent=D.subtitle||'Les fichiers de la communauté. Connecte-toi avec Discord pour télécharger.';
  $('#hook').textContent=D.webhookSet?'Webhook actif. Laisse vide pour le garder.':'Aucun webhook.';
  $('#account').replaceChildren(...(u?[u.name+' ',el('a',{href:'/auth/logout',textContent:'Déconnexion'})]:[discord('/auth/login','Se connecter')]));
  $('#join').replaceChildren(...(D.invite?[discord(D.invite,'Rejoindre le serveur')]:[]));
  $('#filters').replaceChildren(...[{id:'',name:'Tout'},...D.categories].map(c=>el('button',{className:c.id===cat?'':'ghost',textContent:c.name,onclick:()=>{cat=c.id;render()}})));
  fill('#files',D.files.filter(f=>!cat||f.category===cat).map(f=>el('article',{},
    f.hasImage&&el('img',{src:`/media/${f.id}/image`,alt:f.title}),
    f.hasVideo&&el('video',{src:`/media/${f.id}/video`,controls:true,preload:'metadata'}),
    el('h3',{textContent:(u?'':'🔒 ')+f.title}),el('p',{textContent:f.description}),f.author&&who(f.author,f.role),el('small',{textContent:f.downloads+' téléchargements'}),el('br'),
    u?el('a',{className:'btn',href:'/download/'+f.id,textContent:'Télécharger'}):discord('/auth/login','🔒 Se connecter pour télécharger'),
    u?.admin&&el('button',{type:'button',className:'ghost',textContent:'Modifier',onclick:()=>edit(f)}),
    del('files',f.id))),'Aucun fichier ici pour le moment.');
  fill('#services',D.services.map(s=>el('article',{},el('h3',{textContent:s.name}),el('p',{textContent:s.text}),del('services',s.id))),'Les offres arrivent bientôt.');
  fill('#reviews',D.reviews.map(r=>el('article',{},who(r.name,r.role),el('b',{textContent:'★'.repeat(r.stars)}),el('p',{textContent:r.text}),del('reviews',r.id))),'Pas encore d’avis. Donne le premier.');
  $('#reviewForm').hidden=!u;
  forums();
  document.querySelectorAll('[data-owner]').forEach(e=>e.hidden=!u?.owner);
  $('#roleSelect').replaceChildren(el('option',{value:'',textContent:'Aucun rôle'}),...D.roles.map(r=>el('option',{value:r.id,textContent:r.name})));
  $('#roleList').replaceChildren(...D.roles.map(r=>el('p',{},badge(r),del('roles',r.id))));
  $('#userRoleList').replaceChildren(...Object.entries(D.userRoles).map(([uid,rid])=>el('p',{},uid+' ',badge(D.roles.find(r=>r.id===rid)))));
  fill('#socials',D.socials.map(s=>el('span',{},el('a',{className:'btn',href:s.url,target:'_blank',rel:'noopener',textContent:s.name}),del('socials',s.id))),'Aucun contact ajouté.');
  $('#admin').hidden=!u?.admin;
  $('#catSelect').replaceChildren(...D.categories.map(c=>el('option',{value:c.id,textContent:c.name})));
  $('#catList').replaceChildren(...D.categories.map(c=>el('p',{},c.name,del('categories',c.id))));
  $('#adminForm').hidden=!u?.owner;
  $('#adminList').replaceChildren(...D.admins.map(a=>el('p',{},a,del('admins',a))));
}
const load=async()=>{
  D=await api('/api/data');render();
  const s=$('#settings');s.title.value=D.title||'';s.subtitle.value=D.subtitle||'';
};
const form=$('form[data-api=files]');
function edit(f){
  form.reset();form.dataset.api='files/'+f.id;form.file.required=false;
  form.title.value=f.title;form.description.value=f.description||'';form.category.value=f.category||'';
  form.querySelector('h3').textContent='Modifier : '+f.title;form.scrollIntoView();
}
form.onreset=()=>{form.dataset.api='files';form.file.required=true;form.querySelector('h3').textContent='Ajouter un fichier'};
$('#noHook').onclick=async()=>{await api('/api/webhook',{method:'DELETE'});load()};
document.querySelectorAll('form[data-api]').forEach(f=>f.onsubmit=async e=>{
  e.preventDefault();
  const b=f.querySelector('button'), multi='multipart' in f.dataset;
  b.disabled=true;
  try{
    const data=new FormData(f);
    await api('/api/'+f.dataset.api,{method:'POST',body:multi?data:JSON.stringify(Object.fromEntries(data)),headers:multi?{}:{'Content-Type':'application/json'}});
    f.reset();await load();
  }catch(x){alert(x.message)}
  b.disabled=false;
});
$('#refresh').onclick=()=>load();
load();
// Fond animé : pluie de « drops »
const c=$('#bg'),x=c.getContext('2d');
const size=()=>{c.width=innerWidth;c.height=innerHeight};size();addEventListener('resize',size);
const P=Array.from({length:90},()=>({x:Math.random(),y:Math.random(),v:.0006+Math.random()*.002}));
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
(function draw(){
  x.clearRect(0,0,c.width,c.height);
  for(const p of P){
    p.y=(p.y+p.v)%1;
    const X=p.x*c.width,Y=p.y*c.height,L=p.v*40000,g=x.createLinearGradient(X,Y-L,X,Y);
    g.addColorStop(0,'transparent');g.addColorStop(1,p.v>.0016?'#4de8ff':'#7c6cff');
    x.fillStyle=g;x.fillRect(X,Y-L,2,L);
  }
  if(!still) requestAnimationFrame(draw);
})();
