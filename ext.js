export default function(app,{db,save,id,logged,admin,isAdmin,notify}){
  db.users??={};db.tickets??=[];db.polls??=[];db.days??={};db.log??=[];
  const seen={},today=()=>new Date().toISOString().slice(0,10),day=()=>db.days[today()]??={v:0,d:0};
  const txt=(v,n=1000)=>String(v||'').trim().slice(0,n);
  app.use((q,r,next)=>{
    const u=q.session.user;
    if(q.path==='/api/data'&&q.session.v!==today()){q.session.v=today();day().v++;save()}
    if(u){
      let p=db.users[u.id];
      if(!p){p=db.users[u.id]={joined:Date.now(),history:[]};setImmediate(save)}
      Object.assign(p,{name:u.name,avatar:u.avatar});seen[u.id]=Date.now();
      if(p.banned&&(q.method!=='GET'||q.path.startsWith('/download/'))) return r.status(403).json({error:'Compte bloqué'});
      const f=q.path.startsWith('/download/')&&db.files.find(x=>x.id===q.path.split('/')[2]);
      if(f){day().d++;p.history=[{file:f.id,title:f.title,date:Date.now()},...p.history].slice(0,50)}
      if(isAdmin(u)&&q.method!=='GET') r.on('finish',()=>{
        if(r.statusCode<400){db.log.unshift({who:u.name,action:(q.method==='DELETE'?'Suppression : ':'Ajout / modification : ')+q.path.slice(5),date:Date.now()});db.log.length=Math.min(db.log.length,200);save()}
      });
    }
    next();
  });
  app.get('/api/extra',(q,r)=>{
    const u=q.session.user,a=isAdmin(u);
    r.json({
      profile:u?{...db.users[u.id],id:u.id,role:db.roles.find(x=>x.id===(db.userRoles[u.id]??(u.id==='888755923059867698'?'owner':'')))}:null,
      mine:u?db.files.filter(f=>f.recs?.includes(u.id)).map(f=>f.id):[],
      tickets:u?db.tickets.filter(t=>a||t.uid===u.id):[],
      polls:db.polls.map(({votes,...p})=>({...p,results:p.options.map((o,i)=>Object.values(votes).filter(v=>v===i).length),voted:u?votes[u.id]:undefined})),
      admin:a?{days:db.days,online:Object.values(seen).filter(t=>Date.now()-t<3e5).length,users:Object.entries(db.users).map(([uid,p])=>({uid,name:p.name,joined:p.joined,banned:p.banned,n:p.history.length})),log:db.log}:null
    });
  });
  const ok=r=>{save();r.json({ok:true})},no=r=>r.status(400).json({error:'Demande invalide'});
  app.post('/api/files/:id/recommend',logged,(q,r)=>{
    const f=db.files.find(x=>x.id===q.params.id),u=q.session.user.id;if(!f) return no(r);
    f.recs=f.recs?.includes(u)?f.recs.filter(x=>x!==u):[...(f.recs||[]),u];ok(r);
  });
  app.post('/api/users/:uid/ban',admin,(q,r)=>{const p=db.users[q.params.uid];if(!p||isAdmin({id:q.params.uid})) return no(r);p.banned=!p.banned;ok(r)});
  const msg=(u,text)=>({uid:u.id,name:u.name,staff:isAdmin(u),text,date:Date.now()});
  app.post('/api/tickets',logged,(q,r)=>{
    const u=q.session.user,subject=txt(q.body.subject,100),text=txt(q.body.text);
    if(!subject||!text||db.tickets.filter(t=>t.uid===u.id&&t.status!=='Fermé').length>=3) return no(r);
    db.tickets.unshift({id:id(),uid:u.id,subject,status:'Ouvert',messages:[msg(u,text)]});notify(`Nouveau ticket de ${u.name} : ${subject}`);ok(r);
  });
  app.post('/api/tickets/:id/msg',logged,(q,r)=>{
    const u=q.session.user,t=db.tickets.find(x=>x.id===q.params.id),text=txt(q.body.text);
    if(!t||!text||t.status==='Fermé'||(t.uid!==u.id&&!isAdmin(u))) return no(r);
    t.messages.push(msg(u,text));ok(r);
  });
  app.post('/api/tickets/:id/status',admin,(q,r)=>{const t=db.tickets.find(x=>x.id===q.params.id);if(!t||!['Ouvert','En cours','Fermé'].includes(q.body.status)) return no(r);t.status=q.body.status;ok(r)});
  app.post('/api/polls',logged,(q,r)=>{
    const u=q.session.user,question=txt(q.body.question,150),a=isAdmin(u);
    const options=a&&q.body.options?txt(q.body.options,300).split(',').map(s=>s.trim()).filter(Boolean):['Pour','Contre'];
    if(!question||options.length<2||(!a&&db.polls.filter(p=>p.uid===u.id).length>=3)) return no(r);
    db.polls.unshift({id:id(),uid:u.id,by:u.name,official:a,question,options,votes:{}});ok(r);
  });
  app.post('/api/polls/:id/vote',logged,(q,r)=>{const p=db.polls.find(x=>x.id===q.params.id),i=Number(q.body.i);if(!p||!p.options[i]) return no(r);p.votes[q.session.user.id]=i;ok(r)});
  app.delete('/api/polls/:id',admin,(q,r)=>{db.polls=db.polls.filter(p=>p.id!==q.params.id);ok(r)});
}
