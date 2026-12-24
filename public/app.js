const $=s=>document.querySelector(s);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(Boolean));return e};
let D,cat='',all=false;
const sorters={pop:(a,b)=>b.downloads-a.downloads,new:(a,b)=>(b.date||0)-(a.date||0),old:(a,b)=>(a.date||0)-(b.date||0),rec:(a,b)=>b.recs-a.recs,cat:(a,b)=>String(a.category).localeCompare(String(b.category))};
const icon=n=>{const k=['discord','youtube','tiktok','instagram','x'].find(k=>k==='x'?/^(x\b|twitter)/i.test(n):n.toLowerCase().includes(k));
  if(!k) return null;const i=document.createElement('img');i.src=`https://cdn.simpleicons.org/${k}/white`;i.alt='';i.onerror=()=>i.remove();return i};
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
    ...t.replies.map(r=>el('article',{},r.avatar&&el('img',{className:'av',alt:'',src:`https://cdn.discordapp.com/avatars/${r.uid}/${r.avatar}.png?size=64`}),who(r.name,r.role),r.date&&el('small',{textContent:new Date(r.date).toLocaleDateString('fr-FR')+' '}),el('p',{textContent:r.text}),del(`topics/${t.id}/replies`,r.id))),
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
  $('header p').textContent=D.subtitle||'Téléchargez, partagez, découvrez.';
  $('#hook').textContent=D.webhookSet?'Webhook actif. Laisse vide pour le garder.':'Aucun webhook.';
  $('#account').replaceChildren(...(u?[u.name+' ',el('a',{href:'/auth/logout',textContent:'Déconnexion'})]:[discord('/auth/login','Se connecter')]));
  $('#join').replaceChildren(...[!u&&discord('/auth/login','Se connecter avec Discord →'),D.invite&&discord(D.invite,'Rejoindre le serveur')].filter(Boolean));
  const count=i=>D.files.filter(f=>!i||f.category===i).length;
  $('#filters').replaceChildren(...[{id:'',name:'Tous les fichiers'},...D.categories].map(c=>el('button',{type:'button',className:'cat'+(c.id===cat?' on':''),onclick:()=>{cat=c.id;all=true;render()}},el('span',{textContent:c.name}),el('em',{textContent:count(c.id)}))));
  const q=$('#search').value.toLowerCase();
  let list=D.files.filter(f=>(!cat||f.category===cat)&&(f.title+' '+(f.description||'')).toLowerCase().includes(q)).sort(sorters[$('#sort').value]);
  if(!all&&!q) list=list.slice(0,4);
  $('#stats').replaceChildren(...[['Fichiers disponibles',D.files.length],['Membres',D.members||0],['Téléchargements',D.files.reduce((n,f)=>n+f.downloads,0)]].map(([k,v])=>el('p',{className:'head'},k,el('b',{textContent:v}))));
  $('#about').textContent=D.about||'DSM DROP est une plateforme de partage et de téléchargement de fichiers : scripts, mods, outils et plus encore.';
  $('#login').hidden=!!u;
  $('#ticket').href=D.invite||'#socials';
  fill('#files',list.map(f=>el('article',{},
    f.hasImage&&el('img',{src:`/media/${f.id}/image`,alt:f.title}),
    f.hasVideo&&el('video',{src:`/media/${f.id}/video`,controls:true,preload:'metadata'}),
    el('h3',{},el('a',{href:'#fichier/'+f.id,textContent:(u?'':'🔒 ')+f.title})),el('p',{textContent:f.description}),f.author&&who(f.author,f.role),el('small',{textContent:'⤓ '+f.downloads+' téléchargements'}),el('br'),
    u?el('a',{className:'btn',href:'/download/'+f.id,textContent:'Télécharger'}):discord('/auth/login','🔒 Se connecter pour télécharger'),
    u?.admin&&el('button',{type:'button',className:'ghost',textContent:'Modifier',onclick:()=>edit(f)}),
    del('files',f.id))),'Aucun fichier ici pour le moment.');
  fill('#services',D.services.map(s=>el('article',{},el('h3',{textContent:s.name}),el('p',{textContent:s.text}),del('services',s.id))),'Les offres arrivent bientôt.');
  fill('#reviews',D.reviews.map(r=>el('article',{},r.avatar&&el('img',{className:'av',alt:'',src:`https://cdn.discordapp.com/avatars/${r.uid}/${r.avatar}.png?size=64`}),who(r.name,r.role),r.date&&el('small',{textContent:new Date(r.date).toLocaleDateString('fr-FR')+' '}),el('b',{textContent:'★'.repeat(r.stars)}),el('p',{textContent:r.text}),del('reviews',r.id))),'Pas encore d’avis. Donne le premier.');
  $('#reviewForm').hidden=!u;
  forums();
  document.querySelectorAll('[data-owner]').forEach(e=>e.hidden=!u?.owner);
  $('#roleSelect').replaceChildren(el('option',{value:'',textContent:'Aucun rôle'}),...D.roles.map(r=>el('option',{value:r.id,textContent:r.name})));
  $('#roleList').replaceChildren(...D.roles.map(r=>el('p',{},badge(r),del('roles',r.id))));
  $('#userRoleList').replaceChildren(...Object.entries(D.userRoles).map(([uid,rid])=>el('p',{},uid+' ',badge(D.roles.find(r=>r.id===rid)))));
  fill('#socials',D.socials.map(s=>el('span',{},el('a',{className:'btn',href:s.url,target:'_blank',rel:'noopener',textContent:s.name},icon(s.name)),del('socials',s.id))),'Aucun contact ajouté.');
  $('#admin').hidden=!u?.admin;
  $('#catSelect').replaceChildren(...D.categories.map(c=>el('option',{value:c.id,textContent:c.name})));
  $('#catList').replaceChildren(...D.categories.map(c=>el('p',{},c.name,del('categories',c.id))));
  $('#adminForm').hidden=!u?.owner;
  $('#adminList').replaceChildren(...D.admins.map(a=>el('p',{},a,del('admins',a))));
}
const load=async()=>{
  D=await api('/api/data');render();
  const s=$('#settings');s.about.value=D.about||'';s.title.value=D.title||'';s.subtitle.value=D.subtitle||'';
};
const fileForm=$('form[data-api=files]');
function edit(f){
  fileForm.reset();fileForm.dataset.api='files/'+f.id;fileForm.file.required=false;
  fileForm.title.value=f.title;fileForm.version.value=f.version||'';fileForm.description.value=f.description||'';fileForm.category.value=f.category||'';
  fileForm.querySelector('h3').textContent='Modifier : '+f.title;fileForm.scrollIntoView({block:'nearest'});
}
fileForm.onreset=()=>{fileForm.dataset.api='files';fileForm.file.required=true;fileForm.querySelector('h3').textContent='Ajouter un fichier'};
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
$('#search').oninput=()=>render();
$('#all').onclick=()=>{all=!all;cat='';render()};
// Fond animé : rubans de fumée
const c=$('#bg'),x=c.getContext('2d');
const size=()=>{c.width=innerWidth;c.height=innerHeight};size();addEventListener('resize',size);
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
function smoke(t){
  const W=c.width,H=c.height;x.clearRect(0,0,W,H);x.lineWidth=1;
  for(let band=0;band<2;band++) for(let i=0;i<28;i++){
    x.beginPath();x.strokeStyle=`rgba(255,255,255,${.015+.09*Math.sin(Math.PI*i/28)})`;
    for(let X=0;X<=W+12;X+=12){
      const p=X/W*5+t/4000*(band?-1:1)+band*2;
      const Y=H*(.3+band*.12)+Math.sin(p)*H*.1+Math.sin(p*1.7+i*.07)*i*2.6;
      X?x.lineTo(X,Y):x.moveTo(X,Y);
    }
    x.stroke();
  }
  if(!still) requestAnimationFrame(smoke);
}
smoke(0);
