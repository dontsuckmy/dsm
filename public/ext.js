let X={mine:[],tickets:[],polls:[]},seen,tab='Tableau de bord';
const btn=(textContent,onclick,cls='ghost')=>el('button',{type:'button',className:cls,textContent,onclick});
const send=async(u,b)=>{try{await post(u,b);await load()}catch(e){alert(e.message)}};
const date=d=>new Date(d).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
const form=(url,fields,label)=>{const f=el('form',{},...fields.map(([name,placeholder,long])=>el(long?'textarea':'input',{name,placeholder,required:true})),el('button',{textContent:label}));f.onsubmit=e=>{e.preventDefault();send(url,Object.fromEntries(new FormData(f)))};return f};
function page(){
  const [k,i]=location.hash.slice(1).split('/'),u=D.user,box=$('#page');
  const need=()=>[el('p',{textContent:'Connecte-toi avec Discord.'}),discord('/auth/login','Se connecter')];
  let c;
  if(k==='fichier'){
    const f=D.files.find(f=>f.id===i);
    c=f?[el('h2',{textContent:f.title}),f.hasImage&&el('img',{src:`/media/${f.id}/image`,alt:''}),f.hasVideo&&el('video',{src:`/media/${f.id}/video`,controls:true}),el('p',{textContent:f.description}),
      el('p',{textContent:`Version : ${f.version||'—'} · Taille : ${f.size?(f.size/1048576).toFixed(2)+' Mo':'—'} · ${f.downloads} téléchargements`}),
      u?el('a',{className:'btn',href:'/download/'+f.id,textContent:'⤓ Télécharger'}):discord('/auth/login','🔒 Se connecter'),
      u&&btn(`${X.mine.includes(f.id)?'✓ Recommandé':'👍 Je recommande'} (${f.recs||0})`,()=>send(`files/${f.id}/recommend`))]:[el('p',{textContent:'Fichier introuvable.'})];
  }else if(k==='profil'){
    const p=X.profile;
    c=p?[el('h2',{textContent:'Mon profil'}),p.avatar&&el('img',{className:'av',alt:'',src:`https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.png?size=128`}),who(p.name,p.role),el('p',{textContent:'Inscrit le '+date(p.joined)}),el('h3',{textContent:'Historique des téléchargements'}),...p.history.map(h=>el('p',{},el('a',{href:'#fichier/'+h.file,textContent:h.title}),' · '+date(h.date)))]:need();
  }else if(k==='tickets'){
    c=u?[el('h2',{textContent:'Support'}),form('tickets',[['subject','Sujet'],['text','Ton message',1]],'Ouvrir un ticket'),D.invite&&discord(D.invite,'Support sur Discord'),
      ...X.tickets.map(t=>el('article',{},el('h3',{textContent:`${t.subject} — ${t.status}`}),...t.messages.map(m=>el('p',{textContent:`${m.staff?'[Admin] ':''}${m.name} (${date(m.date)}) : ${m.text}`})),
        u.admin&&el('div',{},...['Ouvert','En cours','Fermé'].map(s=>btn(s,()=>send(`tickets/${t.id}/status`,{status:s})))),t.status!=='Fermé'&&form(`tickets/${t.id}/msg`,[['text','Répondre',1]],'Envoyer')))]:need();
  }else if(k==='sondages'){
    c=[el('h2',{textContent:'Sondages et idées'}),u&&form('polls',u.admin?[['question','Question'],['options','Choix séparés par des virgules']]:[['question','Propose une nouveauté']],'Publier'),!u&&discord('/auth/login','Se connecter pour voter'),
      ...X.polls.map(p=>{const n=p.results.reduce((a,b)=>a+b,0);return el('article',{},el('h3',{textContent:p.question}),el('small',{textContent:(p.official?'Sondage officiel':'Idée de '+p.by)+` · ${n} vote(s)`}),
        ...p.options.map((o,j)=>el('div',{},btn(`${p.voted===j?'✓ ':''}${o} — ${n?Math.round(p.results[j]*100/n):0}%`,()=>u&&send(`polls/${p.id}/vote`,{i:j})),el('progress',{max:n||1,value:p.results[j]}))),
        u?.admin&&btn('Supprimer',async()=>{await api('/api/polls/'+p.id,{method:'DELETE'});load()}))})];
  }
  document.body.classList.toggle('sub',!!c);box.hidden=!c;
  if(c) box.replaceChildren(el('a',{href:'#top',className:'btn ghost',textContent:'← Retour'}),...c.filter(Boolean));
}
function win(wid,title){
  const body=el('div',{className:'wbody'}),w=el('div',{id:wid,className:'win',hidden:true});
  const bar=el('div',{className:'wbar'},el('b',{textContent:title}),el('span',{},btn('—',()=>w.classList.toggle('min')),btn('✕',()=>w.hidden=true)));
  bar.onpointerdown=e=>{
    if(e.target.closest('button')||innerWidth<700) return;
    const dx=e.clientX-w.offsetLeft,dy=e.clientY-w.offsetTop;bar.setPointerCapture(e.pointerId);
    bar.onpointermove=m=>{w.style.left=Math.max(0,Math.min(innerWidth-80,m.clientX-dx))+'px';w.style.top=Math.max(0,Math.min(innerHeight-40,m.clientY-dy))+'px'};
    bar.onpointerup=()=>bar.onpointermove=null;
  };
  w.append(bar,body);document.body.append(w);return [w,body];
}
const [aw,ab]=win('awin','Panneau admin'),[lw,lb]=win('lwin','Historique admin');
const groups={'Tableau de bord':[],Fichiers:['files','categories'],Contenu:['forums','services'],Membres:['admins','roles','userroles'],Réglages:['settings','socials','invite']};
const tabs=el('div',{className:'tabs'}),dash=el('div'),adm=$('#admin');
adm.querySelector('h2').remove();ab.append(tabs,dash,adm);
const open=btn('⚙ Admin',()=>aw.hidden=!aw.hidden,'fab');document.body.append(open);
function panel(){
  const a=X.admin,u=D.user;open.hidden=!u?.admin;if(!u?.admin){aw.hidden=lw.hidden=true}
  tabs.replaceChildren(...Object.keys(groups).map(n=>btn(n,()=>{tab=n;panel()},n===tab?'on':'ghost')),btn('Historique',()=>lw.hidden=false));
  adm.querySelectorAll('form').forEach(f=>f.style.display=groups[tab].includes(f.dataset.api.split('/')[0])?'':'none');
  dash.hidden=tab!=='Tableau de bord'&&tab!=='Membres';
  if(!a) return;
  const t=a.days[new Date().toISOString().slice(0,10)]||{v:0,d:0};
  dash.replaceChildren(...(tab==='Membres'?a.users.map(m=>el('p',{className:'head'},`${m.name} · ${date(m.joined)} · ${m.n} DL`,btn(m.banned?'Débloquer':'Bloquer',()=>send(`users/${m.uid}/ban`)))):
    [el('div',{className:'row'},...[['Visites aujourd’hui',t.v],['Visites au total',Object.values(a.days).reduce((s,d)=>s+d.v,0)],['Connectés (5 min)',a.online],['Membres',a.users.length]].map(([k,v])=>el('div',{className:'panel'},el('h2',{textContent:v}),k))),
    el('h3',{textContent:'Téléchargements par jour'}),...Object.entries(a.days).slice(-7).map(([d,v])=>el('p',{className:'head'},d,el('progress',{max:Math.max(1,...Object.values(a.days).map(x=>x.d)),value:v.d}),el('b',{textContent:v.d})))]));
  lb.replaceChildren(...a.log.map(l=>el('p',{textContent:`${date(l.date)} · ${l.who} · ${l.action}`})));
}
const draw=()=>{page();panel();const k=location.hash.slice(1);document.body.dataset.v=['drops','cats','forum','avis'].includes(k)?k:''};
const sync=async()=>{X=await api('/api/extra');draw()};
const base=render;
render=function(){base();if(D!==seen){seen=D;sync()}};
addEventListener('hashchange',()=>{if(D){draw();scrollTo(0,0)}});
$('#sort').onchange=()=>render();
setInterval(()=>{if(location.hash==='#sondages'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName))load()},10000);
load();
