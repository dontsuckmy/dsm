const $=s=>document.querySelector(s);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(Boolean));return e};
let D,cat='';
async function api(url,opt){
  const r=await fetch(url,opt), j=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error||'Erreur '+r.status);
  return j;
}
const del=(type,i)=>D.user?.admin&&el('button',{type:'button',className:'ghost',textContent:'Supprimer',onclick:async()=>{await api(`/api/${type}/${i}`,{method:'DELETE'});load()}});
const fill=(s,items,empty)=>$(s).replaceChildren(...(items.length?items:[el('p',{textContent:empty})]));
const discord=(href,text)=>el('a',{className:'btn',href},el('img',{src:'https://cdn.simpleicons.org/discord/white',alt:''}),text);
function render(){
  const u=D.user;
  $('#account').replaceChildren(...(u?[u.name+' ',el('a',{href:'/auth/logout',textContent:'Déconnexion'})]:[discord('/auth/login','Se connecter')]));
  $('#join').replaceChildren(...(D.invite?[discord(D.invite,'Rejoindre le serveur')]:[]));
  $('#filters').replaceChildren(...[{id:'',name:'Tout'},...D.categories].map(c=>el('button',{className:c.id===cat?'':'ghost',textContent:c.name,onclick:()=>{cat=c.id;render()}})));
  fill('#files',D.files.filter(f=>!cat||f.category===cat).map(f=>el('article',{},
    f.hasImage&&el('img',{src:`/media/${f.id}/image`,alt:f.title}),
    f.hasVideo&&el('video',{src:`/media/${f.id}/video`,controls:true,preload:'metadata'}),
    el('h3',{textContent:f.title}),el('p',{textContent:f.description}),el('small',{textContent:f.downloads+' téléchargements'}),el('br'),
    u?el('a',{className:'btn',href:'/download/'+f.id,textContent:'Télécharger'}):discord('/auth/login','Se connecter pour télécharger'),
    del('files',f.id))),'Aucun fichier ici pour le moment.');
  fill('#services',D.services.map(s=>el('article',{},el('h3',{textContent:s.name}),el('p',{textContent:s.text}),del('services',s.id))),'Les offres arrivent bientôt.');
  fill('#reviews',D.reviews.map(r=>el('article',{},el('b',{textContent:r.name+'  '+'★'.repeat(r.stars)}),el('p',{textContent:r.text}),del('reviews',r.id))),'Pas encore d’avis. Donne le premier.');
  $('#reviewForm').hidden=!u;
  fill('#socials',D.socials.map(s=>el('span',{},el('a',{className:'btn',href:s.url,target:'_blank',rel:'noopener',textContent:s.name}),del('socials',s.id))),'Aucun contact ajouté.');
  $('#admin').hidden=!u?.admin;
  $('#catSelect').replaceChildren(...D.categories.map(c=>el('option',{value:c.id,textContent:c.name})));
  $('#catList').replaceChildren(...D.categories.map(c=>el('p',{},c.name,del('categories',c.id))));
  $('#adminForm').hidden=!u?.owner;
  $('#adminList').replaceChildren(...D.admins.map(a=>el('p',{},a,del('admins',a))));
}
const load=async()=>{D=await api('/api/data');render()};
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
