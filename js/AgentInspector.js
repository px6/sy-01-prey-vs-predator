// Minimal agent inspection. No simulation intervention while inspecting.
class AgentInspector {
  constructor() {
    this.enabled=false; this.selected=null; this.hovered=null;
    this.panel=document.createElement('section');
    this.panel.style.cssText='position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:90;padding:14px 18px;border:1px solid #8886;border-radius:6px;min-width:220px;font:12px monospace;display:none;pointer-events:auto;';
    this.panel.addEventListener('click',()=>{this.selected=null;this.panel.style.display='none';});
    document.body.appendChild(this.panel);
    this.button=document.createElement('button');
    this.button.innerHTML='<i class="ph ph-users-three"></i>';
    this.button.title='Population / Inspect agents';
    this.button.setAttribute('aria-label','Population inspection');
    this.button.setAttribute('aria-pressed','false');
    this.button.className='control-btn';
    this.button.addEventListener('click',()=>{try{soundManager.playClick();}catch(e){console.warn(e);}this.enabled=!this.enabled;this.selected=null;this.hovered=null;this.button.setAttribute('aria-pressed',String(this.enabled));if(!this.enabled)this.panel.style.display='none';if(simulation.isPaused)redraw();});
    document.getElementById('btn-theme').parentElement.appendChild(this.button);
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
    this.selected=this.pick(x,y);this.lastRender=0;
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
    const canvas=document.querySelector('canvas');
    this.hovered=active?this.pick(mouseX,mouseY):null;
    if(canvas) canvas.style.cursor=active?(this.hovered?'pointer':'crosshair'):'';
    if(simulation.state!==2){this.selected=null;this.panel.style.display='none';return;}
    if(!active)return;
    const a=this.selected||this.hovered;
    if(!a){
      const theme=Config.theme[Config.theme.current];
      this.panel.style.background=theme.background;this.panel.style.color=theme.text;this.panel.style.display='block';
      if(force||performance.now()-this.lastRender>=150){this.lastRender=performance.now();this.panel.textContent='POPULATION · '+simulation.prey.length+' prey / '+simulation.predators.length+' predators · Select an agent';}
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
    const age= Math.max(0,(a.deathTime??simulation.timer)-a.birthTime);
    const rows=[a.name||'Agent', (a instanceof Prey?'PREY':'PREDATOR')+' · '+(alive?'ALIVE':'DECEASED'), 'ID: '+a.agentId,'Sex: '+(a.sex==='F'?'Female':'Male'),'Stress: '+Math.round(a.stress*100)+'%','Effective fertility: '+Math.round(a.effectiveFertility*100)+'%','Pregnancy: '+(a.pregnancy?Math.max(0,a.pregnancy.due-simulation.timer).toFixed(1)+'s remaining':'None'),'Mate: '+(a.mateTarget?.name||'None'),'Generation: '+a.generation,'Age: '+age.toFixed(1)+' s · '+a.lifeStage,'Lifetime: '+Math.round(a.ageFraction*100)+'%','Vitality: '+Math.round(a.vitality*100)+'% · Fertility: '+Math.round(a.fertility*100)+'%','Experience: '+Math.round(a.experience*100)+'%','Parents: '+(a.parents?.join(' / ')||'Founder'),'Speed: '+a.speed.toFixed(2)+' / '+a.dna.speed.toFixed(2)+' genetic','Size: '+a.size.toFixed(2)+' / '+a.dna.size.toFixed(2)+' genetic','Sense: '+a.dna.sense.toFixed(1),'Personality: '+(a.personality||'Unclassified'),'Health: '+Math.max(0,a.health).toFixed(0)+' / 100','Energy: '+Math.max(0,a.energy).toFixed(0)+' / 100','Behavior: '+a.behavior,'Offspring: '+a.offspring,'Lineage: '+a.lineage,'Mutations: '+(a.dna.mutations||0),'Curiosity: '+a.dna.curiosity.toFixed(2),'Sociability: '+a.dna.sociability.toFixed(2),'Learning scores: '+a.learning.map(v=>v.toFixed(2)).join(' / '),'Impacts: '+a.collisions+' · Object contacts: '+a.objectInteractions,'Memory: '+a.memory.length+' locations','Familiar agents: '+a.contacts.size,'Nearby: '+a.nearby,'Social learning: '+a.knowledgeShared,'Click panel to close'];
    this.panel.replaceChildren(...rows.map((r,i)=>{const el=document.createElement('div');el.textContent=r;el.style.cssText='margin:5px 0;'+(i===0?'font-weight:bold;font-size:15px;':'');return el;}));
  }
}