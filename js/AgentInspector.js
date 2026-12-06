// Minimal agent inspection. No simulation intervention while inspecting.
class AgentInspector {
  constructor() {
    this.enabled=false; this.selected=null; this.hovered=null;
    this.panel=document.createElement('section');this.panel.className='sy-inspector';
    this.panel.style.cssText='position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:125;display:none;pointer-events:auto;';
    this.panel.addEventListener('pointerenter',()=>{this.pointerInPanel=true;});
    this.panel.addEventListener('pointerleave',()=>{this.pointerInPanel=false;});
    this.panel.addEventListener('click',e=>{
      if(e.target.closest('[data-inspector-close]')){this.familyId=null;this.selected=null;this.hovered=null;this.pointerInPanel=false;this.detailsOpen=false;this.panel.style.display='none';this.viewAgent=null;if(simulation.isPaused)redraw();}
      else if(e.target.closest('[data-family-id]')){this.openFamily(Number(e.target.closest('[data-family-id]').dataset.familyId));}
      else if(e.target.closest('[data-family-open]')){const a=this.selected||this.hovered;if(a){this.selected=a;this.openFamily(a.agentId);}}
      else if(e.target.closest('[data-family-back]')){this.familyId=null;this.lastRender=0;this.render(true);}
      else if(e.target.closest('[data-inspector-more]')){if(!this.selected)this.selected=this.hovered;this.detailsOpen=!this.detailsOpen;this.lastRender=0;this.render(true);}
      else return;
      try{soundManager.playClick();}catch(e){console.warn(e);}
    });
    document.body.appendChild(this.panel);
    this.button=document.createElement('button');
    this.button.innerHTML='<i class="ph ph-users-three"></i>';
    this.button.title='Population / Inspect agents';
    this.button.setAttribute('aria-label','Population inspection');
    this.button.setAttribute('aria-pressed','false');
    this.button.className='control-btn';
    this.button.addEventListener('click',()=>{try{soundManager.playClick();}catch(e){console.warn(e);}this.enabled=!this.enabled;this.familyId=null;this.detailsOpen=false;if(this.enabled&&uiManager.touchBar){uiManager.touchMode=null;for(const b of uiManager.touchBar.elt.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed','false');uiManager.touchBar.elt.dataset.hint='TAP AN AGENT TO INSPECT';}else if(uiManager.touchBar)uiManager.touchBar.elt.dataset.hint='SELECT A SPECIES';this.selected=null;this.hovered=null;this.button.setAttribute('aria-pressed',String(this.enabled));if(!this.enabled)this.panel.style.display='none';if(simulation.isPaused)redraw();});
    const controls=document.getElementById('btn-theme').parentElement;controls.insertBefore(this.button,controls.querySelector('.sy-touch-about'));
    this.lastRender=0;
    this.clickPulse=null;this.pulseFrame=0;
  }
  active(){return this.enabled;}
  pick(x,y){
    let best=null, dist=24*24;
    for(const a of simulation.bodyGrid.query(x,y,32)){if(a.removed)continue;
      const d=(a.position.x-x)**2+(a.position.y-y)**2;
      if(d<dist){best=a;dist=d;}
    }
    return best;
  }
  select(x,y){
    this.familyId=null;this.selected=this.pick(x,y);this.pointerInPanel=false;this.anchorSide=null;this.detailsOpen=false;this.lastRender=0;
    if(this.pulseFrame){cancelAnimationFrame(this.pulseFrame);this.pulseFrame=0;}
    this.clickPulse=null;
    if(this.selected){
      try{soundManager.playClick();}catch(e){console.warn(e);}
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        this.clickPulse={agent:this.selected,start:performance.now(),duration:220};
        // Use wall-clock time and request redraws even while physics is paused.
        const animate=()=>{
          this.pulseFrame=0;
          if(!this.active()||this.selected!==this.clickPulse?.agent||simulation.state!==2){this.clickPulse=null;return;}
          const finished=performance.now()-this.clickPulse.start>=this.clickPulse.duration;
          if(finished)this.clickPulse=null;
          if(simulation.isPaused)redraw();
          if(!finished)this.pulseFrame=requestAnimationFrame(animate);
        };
        this.pulseFrame=requestAnimationFrame(animate);
      }
    }
    this.render(true);
  }
  outlineScale(a){
    const p=this.clickPulse;if(!p||p.agent!==a)return 1;
    const u=Math.max(0,Math.min(1,(performance.now()-p.start)/p.duration));
    return 1-.22*Math.sin(Math.PI*u);
  }
  render(force=false){
    const active=this.active() && simulation.state===2;
    this.button.style.opacity=active?'1':'.65';
    this.button.style.outline=active?'1px solid currentColor':'';
    if(!active){this.selected=null;this.pointerInPanel=false;this.panel.style.display='none';}
    const canvas=document.getElementById('sy-world');
    this.hovered=active&&!mobileControls()?(this.pointerInPanel?this.hovered:this.pick(mouseX,mouseY)):null;
    if(canvas) canvas.style.cursor=active?(this.hovered?'pointer':'crosshair'):'';
    if(simulation.state!==2){this.selected=null;this.panel.style.display='none';return;}
    if(!active)return;
    if(this.familyId!=null){if(!simulation.familyTree(this.familyId)){this.familyId=null;}else{if(force||performance.now()-this.lastRender>=500){this.lastRender=performance.now();this.renderFamily();}return;}}
    const a=this.selected||this.hovered;
    if(!a){
      if(mobileControls()){this.panel.style.display='none';return;}
      this.resetAnchor();
      const theme=Config.theme[Config.theme.current];
      this.panel.style.background=theme.background;this.panel.style.color=theme.text;this.panel.style.display='block';
      if(force||performance.now()-this.lastRender>=150){this.lastRender=performance.now();this.viewAgent=null;this.panel.textContent='POPULATION · '+simulation.prey.length+' prey / '+simulation.predators.length+' predators · Select an agent';}
      return;
    }
    const alive=!a.removed;
    if(alive){push();noFill();stroke(Config.theme[Config.theme.current].text);strokeWeight(1);ellipse(a.position.x,a.position.y,(a.size+12)*this.outlineScale(a));pop();}
    if(!force && performance.now()-this.lastRender<150){if(!mobileControls())this.positionNear(a,canvas);return;}
    this.lastRender=performance.now();
    const theme=Config.theme[Config.theme.current];
    this.panel.style.background=theme.background;
    this.panel.style.color=theme.text;
    this.panel.style.display='block';
    this.renderProfile(a,alive);
    if(mobileControls())this.fitPanel();else this.positionNear(a,canvas,true);
  }

  openFamily(id){
    if(!simulation.familyTree(id))return;
    this.familyId=id;this.lastRender=0;this.familySignature=null;this.render(true);
  }
  renderFamily(){
    const tree=simulation.familyTree(this.familyId);if(!tree)return;
    const r=tree.record,theme=Config.theme[Config.theme.current];
    this.panel.style.background=theme.background;this.panel.style.color=theme.text;this.panel.style.display='block';
    const signature=JSON.stringify([r.id,...[tree.parents,tree.grandparents,tree.children,[r]].flat().map(x=>[x.id,x.death,x.cause])]);
    if(this.familySignature===signature)return;
    this.familySignature=signature;this.viewAgent=null;
    const el=(tag,cls,value)=>{const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=String(value);return n;};
    const nav=el('div','sy-family-nav'),back=el('button','sy-inspector-more','‹ PROFILE'),close=el('button','sy-inspector-close','×');
    back.type=close.type='button';back.dataset.familyBack='';close.dataset.inspectorClose='';nav.append(back,close);
    const heading=el('div','sy-inspector-name','Family tree');
    const body=el('div','sy-family-tree');
    const node=(p,current=false)=>{
      const b=el('button','sy-family-node'+(current?' current':''));
      b.type='button';b.dataset.familyId=String(p.id);b.disabled=current;
      b.append(el('strong','',p.name),el('span','',p.sex+' · G'+p.generation+' · '+(p.death===null?'Alive':'Deceased')));
      return b;
    };
    const group=(label,items)=>{
      const section=el('section','sy-family-section');section.append(el('div','sy-inspector-section-title',label));
      const row=el('div','sy-family-row');if(items.length){for(const p of items)row.append(node(p));}else row.append(el('span','sy-inspector-label','None recorded'));section.append(row);return section;
    };
    body.append(group('GRANDPARENTS',tree.grandparents),group('PARENTS',tree.parents),el('div','sy-family-connector','│'),node(r,true),el('div','sy-family-connector','│'),group('OFFSPRING · '+tree.children.length,tree.children));
    if(r.death!==null)body.append(el('div','sy-inspector-label','Death: '+r.cause+' · '+r.death.toFixed(1)+'s'));
    this.panel.replaceChildren(nav,heading,body);this.panel.classList.add('expanded');this.panel.scrollTop=0;
    if(mobileControls())this.fitPanel();else this.resetAnchor();
  }

  resetAnchor(){
    this.panel.classList.remove('sy-inspector-anchored');
    this.panel.style.left='50%';this.panel.style.top='24px';this.panel.style.transform='translateX(-50%)';
    this.anchorSide=null;this.anchorGeometry=null;
  }
  static choosePlacement(anchor,size,viewport,obstacles=[],previous=null){
    const margin=10,gap=anchor.r+12,w=Math.min(size.w,Math.max(1,viewport.w-2*margin)),h=Math.min(size.h,Math.max(1,viewport.h-2*margin));
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const candidates=[['right',anchor.x+gap,anchor.y-h*.25],['left',anchor.x-gap-w,anchor.y-h*.25],['below',anchor.x-w*.5,anchor.y+gap],['above',anchor.x-w*.5,anchor.y-gap-h]];
    const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.right)-Math.max(a.x,b.left))*Math.max(0,Math.min(a.y+a.h,b.bottom)-Math.max(a.y,b.top));
    const safeAgent={left:anchor.x-gap,top:anchor.y-gap,right:anchor.x+gap,bottom:anchor.y+gap};
    let best=null;
    for(const [side,x,y] of candidates){
      // Try alignment at the agent and at neighboring component boundaries.
      const options=[[x,y]];
      for(const o of obstacles){
        if(side==='left'||side==='right')options.push([x,o.top-h-8],[x,o.bottom+8]);
        else options.push([o.left-w-8,y],[o.right+8,y]);
      }
      for(const [cx,cy] of options){
        const p={side,x:clamp(cx,margin,viewport.w-w-margin),y:clamp(cy,margin,viewport.h-h-margin),w,h};
        const dx=Math.max(p.x-anchor.x,anchor.x-(p.x+w),0),dy=Math.max(p.y-anchor.y,anchor.y-(p.y+h),0);
        const area=obstacles.reduce((n,o)=>n+overlap(p,o),0);
        const score=area*20+overlap(p,safeAgent)*80+Math.hypot(dx,dy)+Math.hypot(p.x-x,p.y-y)*.15+(previous&&side!==previous?24:0);
        if(!best||score<best.score)best={...p,score};
      }
    }
    return best;
  }
  positionNear(a,canvas,refresh=false){
    if(!canvas)return;
    const wasAnchored=this.panel.classList.contains('sy-inspector-anchored');
    this.panel.classList.add('sy-inspector-anchored');
    this.panel.style.transform='none';
    this.panel.style.removeProperty('--inspector-available');
    const now=performance.now(),g=this.anchorGeometry;
    if(refresh||!g||now-g.time>200||!wasAnchored){
      const rect=canvas.getBoundingClientRect();
      const bounds=[];
      for(const node of document.querySelectorAll('#sy-stats-card,.settings-panel.active,.settings-trigger,.controls-container,.sy-desktop-guide,.sy-desktop-footer,.sy-toast')){
        const r=node.getBoundingClientRect(),style=getComputedStyle(node);
        if(r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)>0)bounds.push({left:r.left-6,top:r.top-6,right:r.right+6,bottom:r.bottom+6});
      }
      this.anchorGeometry={time:now,rect,bounds,w:this.panel.offsetWidth,h:this.panel.offsetHeight,viewport:{w:window.innerWidth,h:window.innerHeight}};
    }
    // A user interacting with a locked profile should not have its controls move under the pointer.
    if(this.pointerInPanel&&wasAnchored&&!refresh)return;
    const info=this.anchorGeometry,rect=info.rect;
    const anchor={x:rect.left+a.position.x*rect.width/width,y:rect.top+a.position.y*rect.height/height,r:(a.size+12)*.5*Math.max(rect.width/width,rect.height/height)};
    const pos=AgentInspector.choosePlacement(anchor,{w:info.w,h:info.h},info.viewport,info.bounds,this.anchorSide);
    if(!pos)return;
    this.anchorSide=pos.side;
    this.panel.style.left=Math.round(pos.x)+'px';this.panel.style.top=Math.round(pos.y)+'px';
  }
  fitPanel(){
    // Prefer a separate vertical region on narrow screens, rather than covering the HUD.
    if(!mobileControls()){this.panel.style.removeProperty('--inspector-available');return;}
    this.resetAnchor();
    const hud=document.getElementById('sy-stats-card'),bar=uiManager?.touchBar?.elt;
    const top=Math.max(8,hud?.getBoundingClientRect().bottom||0)+8;
    const bottom=(bar?.getBoundingClientRect().top||window.innerHeight-126)-20;
    this.panel.style.setProperty('--inspector-available',Math.max(0,bottom-top)+'px');
    // On very short viewports, a foreground panel is preferable to an unusably short card.
    this.panel.classList.toggle('sy-inspector-tight',bottom-top<180);
  }

  profile(a,alive){
    const t=a.deathTime??simulation.timer;
    const age=Math.max(0,t-a.birthTime-(a.agingDelay||0));
    const pct=v=>Math.round((v??0)*100)+'%';
    const number=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
    const energy=v=>Math.max(0,Math.round(v||0))+'%';
    const pregnancy=a.pregnancy?Math.max(0,a.pregnancy.due-t).toFixed(1)+'s remaining':'None';
    return {
      name:a.name||'Agent',
      meta:[a instanceof Prey?'PREY':'PREDATOR',a.sex==='F'?'FEMALE':'MALE',a.lifeStage,'G'+a.generation,...(a.defenseVictories?['DEFENDER']:[]),...(a.specialization&&a.specialization!=='Defender'?[a.specialization]:[]),...(alive?[]:['DECEASED'])].join(' · ').toUpperCase(),
      quick:[['Health',energy(a.health)],['Energy',energy(a.energy)],['Stress',pct(a.stress)]],
      behavior:a.behavior+' · Age '+age.toFixed(1)+'s',
      pregnancy:a.pregnancy?'Pregnant · '+pregnancy:'',
      sections:[
        ['State',[['ID',a.agentId],['Lifetime used',pct(a.ageFraction)],['Biological lifespan',number(a.lifespan,1)+'s'],['Pregnancy',pregnancy],['Mate',a.mateTarget?.name||'None']]],
        ['Biology',[['Vitality',pct(a.vitality)],['Fertility',pct(a.fertility)],['Effective fertility',pct(a.effectiveFertility)],['Offspring',a.offspring],['Nutrition received',number(a.nutritionReceived||0,1)],['Nutrition provided',number(a.nutritionProvided||0,1)],...(a instanceof Predator?[['Defense avoidance',pct(a.defenseAvoidance)],['Defensive retreats',a.defenseRetreats||0],['Meal reserve',number(a.mealReserve||0,1)],['Hunt attempts',a.huntAttempts||0],['Abandoned hunts',a.abandonedHunts||0],['Hunting energy spent',number(a.huntEnergySpent||0,1)],['Hunting energy gained',number(a.huntEnergyGained||0,1)]]:[])]],
        ['Traits',[['Speed',number(a.speed)+' / '+number(a.dna.speed)+' genetic'],['Size',number(a.size)+' / '+number(a.dna.size)+' genetic'],['Sense',number(a.dna.sense,1)],['Genetic strength',number(a.dna.strength)+'×'],['Metabolic cost',number(a.metabolicCost?.()??1)+'×'],['Sprint cost',number(a.enduranceCost?.()??1)+'×'],['Personality',a.personality||'Unclassified'],['Curiosity',number(a.dna.curiosity)],['Sociability',number(a.dna.sociability)]]],
        ['Lineage',[['Parents',a.parents?.join(' / ')||'Founder'],['Lineage',a.lineage],['Mutations',a.dna.mutations||0],['Mutation probability',pct(a.mutationProbability?.()??Config.sim.mutationRate)],['Mutated traits',a.dna.mutationDetails?.map(m=>m.trait).join(', ')||'None recorded']]],
        ['Motivations',[['Current priority',a.motivation||'Exploring'],...['safety','food','reproduction','rest','exploration','family','social','shelter'].map(k=>[k[0].toUpperCase()+k.slice(1),Math.round((a.utilityScores?.[k]||0)*100)+'/100'])]],
        ['Environment',[['Local cover',Math.round((a.cover||0)*100)+'%'],['Shelter preference',number(a.shelterPreference||0)],['Object preference',number(a.objectPreference||0)],['Object goal',a.objectIntent?'Repositioning':'None']]],
        ['Community',[['Group',a.communityId?((a instanceof Prey?'Herd ':'Pack ')+a.communityId):'Independent'],['Members',a.communitySize||1],['Reciprocal bonds',a.communityPeers?.filter(p=>a.hasBond?.(p)).length||0],['Trusted alerts',a.sharedAlerts||0],['Defensive hits',a.defenseHits||0],['Defense victories',a.defenseVictories||0],['Defense strength',number(a.defenseStrength?.()??1)+'×'],['Learned courage',number(a.defenseCourage?.()??a.dna.boldness)],['Cooperative pursuits',a.cooperativeHunts||0],['Local influence',a.socialLeader?.removed?'Independent':a.socialLeader?.name||'Independent'],['Nearby rival agents',a.localCompetition||0],['Shared shelter',a.sharedShelter?'Known':'Unknown'],['Lessons learned',a.culturalLessons||0],['Lessons taught',a.lessonsTaught||0],['Home area',a.territory?Math.round(a.territory.x)+', '+Math.round(a.territory.y):'Unknown']]],
        ['Learning',[['Specialization',a.specialization||'Generalist'],['Skill scores',Object.entries(a.skills||{}).map(([k,v])=>k+' '+Math.round(v*100)+'%').join(' / ')||'None'],['Experience',pct(a.experience)],['Learning scores',a.learning.map(v=>number(v)).join(' / ')],['Impacts',a.collisions],['Object contacts',a.objectInteractions],['Memory',a.memory.length+' locations'],['Familiar agents',a.contacts.size],['Nearby',a.nearby],['Social learning',a.knowledgeShared]]]
      ]
    };
  }
  renderProfile(a,alive){
    const mobile=mobileControls(),expanded=!!this.detailsOpen,p=this.profile(a,alive);
    const el=(tag,cls,value)=>{const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=String(value);return n;};
    // Keep controls and scroll container mounted while live metrics update.
    // Rebuilding them every 150ms would interrupt touch clicks and scrolling.
    if(this.viewAgent!==a||this.viewMobile!==mobile||!this.profileNodes?.header?.isConnected){
      const header=el('div','sy-inspector-header');
      const close=el('button','sy-inspector-close','×');close.type='button';close.dataset.inspectorClose='';close.setAttribute('aria-label','Close agent details');
      const name=el('div','sy-inspector-name'),meta=el('div','sy-inspector-meta');
      header.append(close,name,meta);
      const quick=el('div','sy-inspector-quick'),quickValues=[];
      for(const [label] of p.quick){const cell=el('div','sy-inspector-stat'),value=el('strong','sy-inspector-stat-value');cell.append(el('span','sy-inspector-label',label),value);quick.appendChild(cell);quickValues.push(value);}
      const behavior=el('div','sy-inspector-behavior'),pregnancy=el('div','sy-inspector-pregnancy');
      header.append(quick,behavior,pregnancy);
      const more=el('button','sy-inspector-more');more.type='button';more.dataset.inspectorMore='';more.setAttribute('aria-controls','sy-inspector-detail-body');
      const body=el('div','sy-inspector-details');body.id='sy-inspector-detail-body';
      const values=[];
      for(const [title,rows] of p.sections){
        const section=el('section','sy-inspector-section');section.appendChild(el('div','sy-inspector-section-title',title));
        for(const [label] of rows){const row=el('div','sy-inspector-row'),value=el('span','sy-inspector-value');row.append(el('span','sy-inspector-label',label),value);section.appendChild(row);values.push(value);}
        body.appendChild(section);
      }
      const family=el('button','sy-inspector-more','FAMILY TREE');family.type='button';family.dataset.familyOpen='';body.appendChild(family);
      this.panel.replaceChildren(header,more,body);
      this.profileNodes={header,name,meta,quickValues,behavior,pregnancy,more,body,values};
      this.viewAgent=a;this.viewMobile=mobile;this.panel.scrollTop=0;
    }
    const n=this.profileNodes;
    const update=(node,value)=>{const text=String(value??'—');if(node.textContent!==text)node.textContent=text;};
    update(n.name,p.name);update(n.meta,p.meta);
    p.quick.forEach((v,i)=>update(n.quickValues[i],v[1]));
    update(n.behavior,p.behavior);update(n.pregnancy,p.pregnancy);n.pregnancy.hidden=!p.pregnancy;
    n.more.hidden=false;n.body.hidden=!expanded;this.panel.classList.toggle('expanded',expanded);
    update(n.more,expanded?'LESS −':'DETAILS +');n.more.setAttribute('aria-expanded',String(expanded));
    let i=0;for(const [,rows] of p.sections)for(const [,value] of rows)update(n.values[i++],value);
    if(!expanded)this.panel.scrollTop=0;

  }
}