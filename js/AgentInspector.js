class AgentInspector {
  constructor() {
    this.enabled=true; this.selected=null; this.hovered=null;
    this.panel=document.createElement('section');this.panel.className='sy-inspector';
    this.panel.style.cssText='position:fixed;z-index:125;display:none;pointer-events:auto;';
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
    this.button=document.getElementById('setting-inspection');
    if(this.button)this.button.addEventListener('click',()=>{this.setEnabled(!this.enabled);try{soundManager.playClick();}catch(e){console.warn(e);}});
    this.syncToggle();
    window.addEventListener('resize',()=>{if(this.active())this.fitPanel();});
    this.lastRender=0;
    this.clickPulse=null;this.pulseFrame=0;
  }
  active(){return this.enabled;}
  syncToggle(){if(this.button){this.button.setAttribute('aria-pressed',String(this.enabled));this.button.querySelector('[data-inspection-state]').textContent=this.enabled?'ON':'OFF';}}
  setEnabled(enabled){this.enabled=!!enabled;this.familyId=null;this.detailsOpen=false;this.selected=null;this.hovered=null;this.viewAgent=null;this.pointerInPanel=false;this.panel.style.display='none';this.syncToggle();if(simulation.isPaused)redraw();}
  pick(x,y){
    let best=null, dist=Infinity;
    for(const a of simulation.bodyGrid.query(x,y,36)){if(a.removed)continue;
      const d=(a.position.x-x)**2+(a.position.y-y)**2;
      const radius=Math.max(mobileControls()?26:19,a.size*.5+10);if(d<=radius*radius&&d<dist){best=a;dist=d;}
    }
    return best;
  }
  inspectAt(x,y){if(!this.active()||!this.pick(x,y))return false;this.select(x,y);return true;}
  select(x,y,candidate=this.pick(x,y)){
    if(candidate&&mobileControls())uiManager?.setAnalytics?.(false);
    this.familyId=null;this.selected=candidate;this.pointerInPanel=false;this.anchorSide=null;this.detailsOpen=false;this.lastRender=0;
    if(this.pulseFrame){cancelAnimationFrame(this.pulseFrame);this.pulseFrame=0;}
    this.clickPulse=null;
    if(this.selected){
      try{soundManager.playClick();}catch(e){console.warn(e);}
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        this.clickPulse={agent:this.selected,start:performance.now(),duration:220};
        // use real time here so the inspector still works while paused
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
    if(!active){this.selected=null;this.pointerInPanel=false;this.panel.style.display='none';}
    const canvas=document.getElementById('sy-world');
    this.hovered=active&&!uiManager.armed&&!mobileControls()?(this.pointerInPanel?this.hovered:this.pick(mouseX,mouseY)):null;
    if(canvas) canvas.style.cursor=uiManager.armed?'crosshair':this.hovered?'pointer':'';
    if(this.hovered&&this.hovered!==this.selected){push();noFill();stroke(Config.theme[Config.theme.current].text+'55');strokeWeight(1);ellipse(this.hovered.position.x,this.hovered.position.y,this.hovered.size+9);pop();}
    if(simulation.state!==2){this.selected=null;this.panel.style.display='none';return;}
    if(simulation.state===2&&uiManager.armed==='remove'&&!uiManager.hudHidden&&uiManager.removalPointer){
      const p=uiManager.removalPointer,target=this.pick(p.x,p.y);
      if(target){push();noFill();stroke('#d74444');strokeWeight(2);ellipse(target.position.x,target.position.y,target.size+13);pop();}
    }
    if(!active)return;
    if(this.familyId!=null){if(!simulation.familyTree(this.familyId)){this.familyId=null;}else{if(force||performance.now()-this.lastRender>=500){this.lastRender=performance.now();this.renderFamily();}return;}}
    const a=this.selected;
    if(!a){this.panel.style.display='none';this.viewAgent=null;return;}
    const alive=!a.removed;
    if(alive){push();noFill();stroke(Config.theme[Config.theme.current].text);strokeWeight(1);ellipse(a.position.x,a.position.y,(a.size+12)*this.outlineScale(a));pop();}
    if(!force && performance.now()-this.lastRender<150)return;
    this.lastRender=performance.now();
    const theme=Config.theme[Config.theme.current];
    this.panel.style.background=theme.background+'eb';
    this.panel.style.color=theme.text;
    this.panel.style.display='block';
    this.renderProfile(a,alive);
    this.fitPanel();
  }

  openFamily(id){
    if(!simulation.familyTree(id))return;
    this.familyId=id;this.lastRender=0;this.familySignature=null;this.render(true);
  }
  static deathCause(cause){return ({age:'Old age',predation:'Predation',starvation:'Starvation',injury:'Injury',defense:'Collective defense',observer:'Observer removal'})[cause]||'Unknown';}
  renderFamily(){
    const tree=simulation.familyTree(this.familyId);if(!tree)return;
    const r=tree.record,theme=Config.theme[Config.theme.current];
    this.panel.style.background=theme.background+'eb';this.panel.style.color=theme.text;this.panel.style.display='block';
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
      b.append(el('strong','',p.name),el('span','',p.sex+' · G'+p.generation+' · '+(p.death===null?'Alive':'Deceased ('+AgentInspector.deathCause(p.cause)+')')));
      return b;
    };
    const group=(label,items)=>{
      const section=el('section','sy-family-section');section.append(el('div','sy-inspector-section-title',label));
      const row=el('div','sy-family-row');if(items.length){for(const p of items)row.append(node(p));}else row.append(el('span','sy-inspector-label','None recorded'));section.append(row);return section;
    };
    body.append(group('GRANDPARENTS',tree.grandparents),group('PARENTS',tree.parents),el('div','sy-family-connector','│'),node(r,true),el('div','sy-family-connector','│'),group('OFFSPRING · '+tree.children.length,tree.children));
    if(r.death!==null)body.append(el('div','sy-inspector-label','Death: '+AgentInspector.deathCause(r.cause)+' · '+r.death.toFixed(1)+'s'));
    this.panel.replaceChildren(nav,heading,body);this.panel.classList.add('expanded');this.panel.scrollTop=0;
    this.fitPanel();
  }

  resetAnchor(){this.fitPanel();}
  static dockLayout(viewport,mobile,hudBottom=0,barTop=0,footerTop=0,controlsRight=0){
    const w=viewport.w,h=viewport.h;
    if(mobile){
      const bottom=Math.max(12,h-(barTop||h-150)+12),available=h-bottom-Math.max(8,hudBottom+8);
      return {right:12,bottom,width:Math.min(460,w-24),height:Math.max(100,Math.min(h*.60,available))};
    }
    const width=Math.max(260,Math.min(560,w-48));
    const bottom=controlsRight>0&&w-24-width<controlsRight+12?Math.max(18,h-(barTop||h-92)+12):18;
    return {right:24,bottom,width,height:Math.max(100,Math.min(h*.72,h-bottom-80))};
  }
  fitPanel(){
    const mobile=mobileControls(),rect=node=>node?.getBoundingClientRect();
    const hud=rect(document.getElementById('sy-stats-card')),bar=rect(uiManager?.touchBar?.elt),footer=rect(document.querySelector('.sy-desktop-footer'));
    const modes=rect(uiManager?.mapDock);
    const layout=AgentInspector.dockLayout({w:window.innerWidth,h:window.innerHeight},mobile,mobile?(uiManager?.globalBar?.getBoundingClientRect().bottom||0):Math.max(hud?.bottom||0,modes?.height?modes.bottom:0),bar?.height?bar.top:0,0,bar?.height?bar.right:0);
    this.panel.classList.remove('sy-inspector-anchored');
    this.panel.classList.toggle('sy-inspector-docked-mobile',mobile);
    this.panel.style.setProperty('--dock-right',layout.right+'px');
    this.panel.style.setProperty('--dock-bottom',layout.bottom+'px');
    this.panel.style.setProperty('--dock-width',layout.width+'px');
    this.panel.style.setProperty('--dock-height',layout.height+'px');
  }

  profile(a,alive){
    const record=alive?null:simulation.genealogy?.get(a.agentId);
    const t=alive?simulation.timer:(a.deathTime??record?.death??simulation.timer);
    const age=Math.max(0,t-a.birthTime-(a.agingDelay||0));
    const pct=v=>Math.round((v??0)*100)+'%';
    const number=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
    const energy=v=>Math.max(0,Math.round(v||0))+'%';
    const pregnancy=a.pregnancy?Math.max(0,a.pregnancy.due-t).toFixed(1)+'s remaining':'None';
    return {
      name:a.name||'Agent',
      meta:[a instanceof Prey?'PREY':'PREDATOR',a.sex==='F'?'FEMALE':'MALE',a.lifeStage,'G'+a.generation,...(a.defenseVictories?['DEFENDER']:[]),...(a.specialization&&a.specialization!=='Defender'?[a.specialization]:[]),...(alive?[]:['DECEASED'])].join(' · ').toUpperCase(),
      quick:[['Health',energy(a.health)],['Energy',energy(a.energy)],['Stress',pct(a.stress)]],
      behavior:(alive?a.behavior:'Cause of death: '+AgentInspector.deathCause(record?.cause))+' · Age '+age.toFixed(1)+'s',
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
  static portraitStyle(a,alive){
    const size=Number.isFinite(a.size)?a.size:6;
    return {color:a.pigment?.()||(a instanceof Prey?'#398caa':'#963b29'),diameter:Math.max(18,Math.min(54,size*5.2)),swell:a.pregnancy?1.12:1,alive:!!alive};
  }
  renderProfile(a,alive){
    const mobile=mobileControls(),expanded=!!this.detailsOpen,p=this.profile(a,alive);
    const el=(tag,cls,value)=>{const n=document.createElement(tag);n.className=cls;if(value!==undefined)n.textContent=String(value);return n;};
    // dont rebuild the controls every 150ms or touch/scroll gets messed up
    if(this.viewAgent!==a||this.viewMobile!==mobile||!this.profileNodes?.header?.isConnected){
      const header=el('div','sy-inspector-header');
      const close=el('button','sy-inspector-close','×');close.type='button';close.dataset.inspectorClose='';close.setAttribute('aria-label','Close agent details');
      const name=el('div','sy-inspector-name'),meta=el('div','sy-inspector-meta');
      const identity=el('div','sy-inspector-identity'),portrait=el('div','sy-agent-portrait'),orb=el('div','sy-agent-portrait-orb'),identityText=el('div','sy-inspector-identity-text');
      portrait.setAttribute('aria-hidden','true');portrait.appendChild(orb);identityText.append(name,meta);identity.append(portrait,identityText);header.append(close,identity);
      const quick=el('div','sy-inspector-quick'),quickValues=[];
      for(const [label] of p.quick){const cell=el('div','sy-inspector-stat'),value=el('strong','sy-inspector-stat-value');cell.append(el('span','sy-inspector-label',label),value);quick.appendChild(cell);quickValues.push(value);}
      const behavior=el('div','sy-inspector-behavior'),pregnancy=el('div','sy-inspector-pregnancy');
      header.append(quick,behavior,pregnancy);
      const more=el('button','sy-inspector-more');more.type='button';more.dataset.inspectorMore='';more.setAttribute('aria-controls','sy-inspector-detail-body');
      const body=el('div','sy-inspector-details');body.id='sy-inspector-detail-body';
      const values=[];
      // Independent columns avoid empty grid-row space while keeping section order stable.
      const columns=mobile?null:[el('div','sy-inspector-column'),el('div','sy-inspector-column')];
      if(columns)body.append(...columns);
      let sectionIndex=0;
      for(const [title,rows] of p.sections){
        const section=el('section','sy-inspector-section');section.appendChild(el('div','sy-inspector-section-title',title));
        for(const [label] of rows){const row=el('div','sy-inspector-row'),value=el('span','sy-inspector-value');row.append(el('span','sy-inspector-label',label),value);section.appendChild(row);values.push(value);}
        (columns?columns[sectionIndex%2]:body).appendChild(section);
        sectionIndex++;
      }
      const family=el('button','sy-inspector-more','FAMILY TREE');family.type='button';family.dataset.familyOpen='';body.appendChild(family);
      this.panel.replaceChildren(header,more,body);
      this.profileNodes={header,name,meta,portrait,orb,quickValues,behavior,pregnancy,more,body,values};
      this.viewAgent=a;this.viewMobile=mobile;this.panel.scrollTop=0;
    }
    const n=this.profileNodes;
    const update=(node,value)=>{const text=String(value??'—');if(node.textContent!==text)node.textContent=text;};
    update(n.name,p.name);update(n.meta,p.meta);
    const portrait=AgentInspector.portraitStyle(a,alive);
    const signature=JSON.stringify(portrait);
    if(n.portrait.dataset.signature!==signature){
      n.portrait.dataset.signature=signature;
      n.portrait.dataset.alive=String(portrait.alive);
      n.orb.style.backgroundColor=portrait.color;
      n.orb.style.width=n.orb.style.height=(portrait.diameter*portrait.swell)+'px';
    }
    p.quick.forEach((v,i)=>update(n.quickValues[i],v[1]));
    update(n.behavior,p.behavior);update(n.pregnancy,p.pregnancy);n.pregnancy.hidden=!p.pregnancy;
    n.more.hidden=false;n.body.hidden=!expanded;this.panel.classList.toggle('expanded',expanded);
    update(n.more,expanded?'LESS −':'DETAILS +');n.more.setAttribute('aria-expanded',String(expanded));
    let i=0;for(const [,rows] of p.sections)for(const [,value] of rows)update(n.values[i++],value);
    if(!expanded)this.panel.scrollTop=0;

  }
}