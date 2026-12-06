// Minimal agent inspection. No simulation intervention while inspecting.
class AgentInspector {
  constructor() {
    this.enabled=false; this.selected=null; this.hovered=null;
    this.panel=document.createElement('section');this.panel.className='sy-inspector';
    this.panel.style.cssText='position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:125;display:none;pointer-events:auto;';
    this.panel.addEventListener('click',e=>{
      if(e.target.closest('[data-inspector-close]')){this.selected=null;this.detailsOpen=false;this.panel.style.display='none';this.viewAgent=null;if(simulation.isPaused)redraw();}
      else if(e.target.closest('[data-inspector-more]')){this.detailsOpen=!this.detailsOpen;this.lastRender=0;this.render(true);}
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
    this.button.addEventListener('click',()=>{try{soundManager.playClick();}catch(e){console.warn(e);}this.enabled=!this.enabled;this.detailsOpen=false;if(this.enabled&&uiManager.touchBar){uiManager.touchMode=null;for(const b of uiManager.touchBar.elt.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed','false');uiManager.touchBar.elt.dataset.hint='TAP AN AGENT TO INSPECT';}else if(uiManager.touchBar)uiManager.touchBar.elt.dataset.hint='SELECT A SPECIES';this.selected=null;this.hovered=null;this.button.setAttribute('aria-pressed',String(this.enabled));if(!this.enabled)this.panel.style.display='none';if(simulation.isPaused)redraw();});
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
    this.selected=this.pick(x,y);this.detailsOpen=false;this.lastRender=0;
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
    if(!active){this.selected=null;this.panel.style.display='none';}
    const canvas=document.getElementById('sy-world');
    this.hovered=active&&!mobileControls()?this.pick(mouseX,mouseY):null;
    if(canvas) canvas.style.cursor=active?(this.hovered?'pointer':'crosshair'):'';
    if(simulation.state!==2){this.selected=null;this.panel.style.display='none';return;}
    if(!active)return;
    const a=this.selected||this.hovered;
    if(!a){
      if(mobileControls()){this.panel.style.display='none';return;}
      const theme=Config.theme[Config.theme.current];
      this.panel.style.background=theme.background;this.panel.style.color=theme.text;this.panel.style.display='block';
      if(force||performance.now()-this.lastRender>=150){this.lastRender=performance.now();this.viewAgent=null;this.panel.textContent='POPULATION · '+simulation.prey.length+' prey / '+simulation.predators.length+' predators · Select an agent';}
      return;
    }
    const alive=!a.removed;
    if(alive){push();noFill();stroke(Config.theme[Config.theme.current].text);strokeWeight(1);ellipse(a.position.x,a.position.y,(a.size+12)*this.outlineScale(a));pop();}
    if(!force && performance.now()-this.lastRender<150)return;
    this.lastRender=performance.now();
    const theme=Config.theme[Config.theme.current];
    this.panel.style.background=theme.background;
    this.panel.style.color=theme.text;
    this.panel.style.display='block';
    this.renderProfile(a,alive);
    this.fitPanel();
  }

  fitPanel(){
    // Prefer a separate vertical region on narrow screens, rather than covering the HUD.
    if(!mobileControls()){this.panel.style.removeProperty('--inspector-available');return;}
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
      meta:[a instanceof Prey?'PREY':'PREDATOR',a.sex==='F'?'FEMALE':'MALE',a.lifeStage,'G'+a.generation,...(alive?[]:['DECEASED'])].join(' · ').toUpperCase(),
      quick:[['Health',energy(a.health)],['Energy',energy(a.energy)],['Stress',pct(a.stress)]],
      behavior:a.behavior+' · Age '+age.toFixed(1)+'s',
      pregnancy:a.pregnancy?'Pregnant · '+pregnancy:'',
      sections:[
        ['State',[['ID',a.agentId],['Lifetime used',pct(a.ageFraction)],['Biological lifespan',number(a.lifespan,1)+'s'],['Pregnancy',pregnancy],['Mate',a.mateTarget?.name||'None']]],
        ['Biology',[['Vitality',pct(a.vitality)],['Fertility',pct(a.fertility)],['Effective fertility',pct(a.effectiveFertility)],['Offspring',a.offspring]]],
        ['Traits',[['Speed',number(a.speed)+' / '+number(a.dna.speed)+' genetic'],['Size',number(a.size)+' / '+number(a.dna.size)+' genetic'],['Sense',number(a.dna.sense,1)],['Personality',a.personality||'Unclassified'],['Curiosity',number(a.dna.curiosity)],['Sociability',number(a.dna.sociability)]]],
        ['Lineage',[['Parents',a.parents?.join(' / ')||'Founder'],['Lineage',a.lineage],['Mutations',a.dna.mutations||0]]],
        ['Learning',[['Experience',pct(a.experience)],['Learning scores',a.learning.map(v=>number(v)).join(' / ')],['Impacts',a.collisions],['Object contacts',a.objectInteractions],['Memory',a.memory.length+' locations'],['Familiar agents',a.contacts.size],['Nearby',a.nearby],['Social learning',a.knowledgeShared]]]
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