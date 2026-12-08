class ScientificReport {
  static collect(s){
    const e=s.ecology,rows=e.reportHistory.map(r=>({...r}));
    const last=e.history.at(-1);if(last&&rows.at(-1)?.t!==last.t)rows.push({...last});
    const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
    const causes=['predation','starvation','age','injury','observer'].map(key=>({key,prey:s.mortality.prey[key]||0,predator:s.mortality.predator[key]||0}));
    const initialRow=rows.find(r=>r.t===0);
    const initialPrey=s.runSetup?.preyActual??initialRow?.p??null,initialPredators=s.runSetup?.predatorsActual??initialRow?.h??null;
    return {rows,reproductionDiagnostics:e.reproductionDiagnostics,firstExtinction:s.firstExtinction,setup:s.runSetup,parameterChanges:s.parameterChanges||[],termination:s.terminationReason,initialPrey,initialPredators,duration:s.timer,peak:s.peakTotal,generation:s.maxGenerations,births:{...e.births},introductions:{...e.introductions},deaths:sum(s.mortality.prey)+sum(s.mortality.predator),kills:s.mortality.prey.predation||0,causes,foodMean:e.foodDuration?e.foodIntegral/e.foodDuration:(last?.food||0),stride:e.reportStride,theme:Config.theme.current,finalPrey:s.prey.length,finalPredators:s.predators.length};
  }
  static time(t){const n=Math.max(0,Math.floor(t+1e-7));return Math.floor(n/60).toString().padStart(2,'0')+':'+(n%60).toString().padStart(2,'0');}
  static setupGroups(d){
    const s=d.setup||{},c=s.config,e=d.firstExtinction;
    const fmt=(n,digits=2)=>Number.isFinite(n)?Number(n.toFixed(digits)).toString():'N/A';
    const p=c?.prey?.reproduction,h=c?.predator;
    return [
      {title:'RUN',lines:['SEED '+(s.seed??'N/A'),'WORLD '+(s.width??'?')+' × '+(s.height??'?'),'COEXISTENCE '+this.time(e?.time??d.duration),e?.cause==='observer'?'OBSERVER CENSORED':e?e.species.join(' + ').toUpperCase()+' EXTINCT':'NO EXTINCTION RECORDED','IN-RUN EDITS '+(d.parameterChanges?.length||0)]},
      {title:'REPRODUCTION',lines:['PREY COOLDOWN '+fmt(Math.max(5,p?.interval-p?.chance*400))+'s','PREDATOR COOLDOWN '+fmt(h?.breedingInterval)+'s','MUTATION '+fmt(c?.mutationRate*100)+'%','PRED MATE RANGE '+fmt(h?.mateSearchRadius)]},
      {title:'ECOLOGY',lines:['ATTACK '+fmt(h?.attackDamage)+' HP','SPRINT '+fmt(h?.burstSpeedMultiplier)+'×','FOOD GROWTH '+fmt(c?.foodGrowthMultiplier)+'×','FOOD DECAY '+fmt(c?.foodDecayMultiplier)+'×']}
    ];
  }
  static diagnosticLines(d){
    const out=[];
    const labels={immature:'IMMATURE',ageInfertility:'AGE INFERTILITY',pregnant:'PREGNANCY',health:'HEALTH',energy:'ENERGY',stress:'STRESS',fertility:'LOW FERTILITY',cooldown:'COOLDOWN',dependents:'DEPENDENTS',cap:'CAP',eligible:'ELIGIBLE'};
    for(const species of ['prey','predator']){
      const x=d.reproductionDiagnostics?.[species];
      if(!x){out.push(species.toUpperCase()+': NOT RECORDED');continue;}
      const pct=(v,n)=>n?Math.round(v/n*100)+'%':'N/A';
      const top=Object.entries(x.blocks).filter(([k])=>k!=='eligible').sort((a,b)=>b[1]-a[1]).slice(0,4);
      out.push(species.toUpperCase()+' / '+x.samples+' HEALTH SAMPLES / '+pct(x.blocks.eligible||0,x.samples)+' ELIGIBLE');
      out.push(top.slice(0,2).map(([k,v])=>labels[k]+' '+pct(v,x.samples)).join('  / '));
      out.push(top.slice(2).map(([k,v])=>labels[k]+' '+pct(v,x.samples)).join('  / '));
      out.push('SEARCHES '+x.searches+' / FAILED '+pct(x.failedSearches,x.searches)+' / KIN ONLY '+x.kinOnly);
      out.push('PAIRS '+x.pairs+' / CONCEPTIONS '+x.conceptions+' / BIRTHS '+d.births[species]);
    }
    return out;
  }
  static outcome(d){
    if(d.termination==='observer')return 'OBSERVER TERMINATION';
    if(d.finalPrey===0&&d.finalPredators===0)return 'TOTAL EXTINCTION';
    if(d.finalPrey===0)return 'PREY EXTINCTION';
    if(d.finalPredators===0)return 'PREDATOR EXTINCTION';
    return 'RUN ENDED';
  }
  static toText(d){
    const lines=['PAX RED / SYSTEM STUDY 01','SY-01 / SIMULATION REPORT',this.outcome(d),'',
      'DURATION: '+this.time(d.duration),'INITIAL: '+d.initialPrey+' PREY / '+d.initialPredators+' PREDATOR','PEAK POPULATION: '+d.peak,'MAX GENERATION: '+d.generation,'TOTAL BIRTHS: '+(d.births.prey+d.births.predator),'PREDATION DEATHS: '+d.kills,'MEAN FOOD: '+(d.foodMean*100).toFixed(2)+'%',
      'BIRTHS: '+d.births.prey+' PREY / '+d.births.predator+' PREDATOR','INTRODUCTIONS: '+d.introductions.prey+' PREY / '+d.introductions.predator+' PREDATOR','TOTAL DEATHS: '+d.deaths,'FINAL: '+d.finalPrey+' PREY / '+d.finalPredators+' PREDATOR','',
      'MORTALITY BY CAUSE (PREY / PREDATOR / TOTAL)'];
    for(const v of d.causes)lines.push(v.key.toUpperCase()+': '+v.prey+' / '+v.predator+' / '+(v.prey+v.predator));
    lines.push('','INITIAL PARAMETERS');
    for(const g of this.setupGroups(d))lines.push(g.title,...g.lines);
    lines.push('','REPRODUCTIVE DIAGNOSTICS');
    for(const species of ['prey','predator']){
      const x=d.reproductionDiagnostics?.[species];
      lines.push(species.toUpperCase());
      if(!x){lines.push('NOT RECORDED');continue;}
      lines.push('HEALTH SAMPLES: '+x.samples);
      for(const [k,v] of Object.entries(x.blocks))lines.push(k+': '+v+' / '+(x.samples?(100*v/x.samples).toFixed(2)+'%':'N/A'));
      if(x.adaptation?.samples){const m=x.adaptation;lines.push('ADAPTIVE FERTILITY: '+(m.fertilitySum/m.samples).toFixed(3)+'x','ADAPTIVE MATE RANGE: '+(m.rangeSum/m.samples).toFixed(3)+'x','LOCAL SCARCITY: '+(m.scarcitySum/m.samples).toFixed(3));}
      if(x.conservation?.samples){const m=x.conservation,n=m.samples;lines.push('CONSERVATION LEVEL: '+(m.levelSum/n).toFixed(3),'METABOLISM MULTIPLIER: '+(m.metabolismSum/n).toFixed(3),'HUNT ENERGY THRESHOLD: '+(m.huntThresholdSum/n).toFixed(2),'HUNT REST SECONDS: '+(m.restSum/n).toFixed(2),'HUNT EFFORT MULTIPLIER: '+(m.effortSum/n).toFixed(3));}
      lines.push('SEARCHES: '+x.searches,'FAILED SEARCHES: '+x.failedSearches+' / '+(x.searches?(100*x.failedSearches/x.searches).toFixed(2)+'%':'N/A'),'KIN-ONLY SEARCHES: '+x.kinOnly,'PAIRS: '+x.pairs,'CONCEPTIONS: '+x.conceptions,'BIRTHS: '+d.births[species]);
    }
    lines.push('','BLOCKS OVERLAP / PERCENT OF HEALTH SAMPLES','PARAMETER CHANGE LOG:');
    for(const v of d.parameterChanges||[])lines.push(JSON.stringify(v));
    lines.push('','INITIAL CONFIGURATION (JSON):',JSON.stringify(d.setup?.config??null,null,2),'','SIMULATION01.VRSM.CC / DESIGNED BY PAX RED');
    return lines.join('\n');
  }
  static render(canvas,d,portrait=false){
    const W=portrait?2100:2970,H=portrait?2970:2100;
    canvas.width=W;canvas.height=H;
    const c=canvas.getContext('2d'),dark=d.theme==='dark';
    const bg=dark?'#121212':'#f0f0f0',fg=dark?'#e0e0e0':'#121212',muted=dark?'#aaa':'#666',grid=dark?'#383838':'#d0d0d0',prey=dark?'#a7f3ff':'#398caa',pred=dark?'#c65b43':'#963b29',food=dark?'#a0b76b':'#758c40';
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    // Layout coordinates are scaled uniformly to the A4 canvas.
    c.scale(2,2);
    const w=W/2,h=H/2,X=32,R=w-32,span=R-X;
    const label=(v,x,y,size=17,color=muted,bold=false,align='left',maxWidth)=>{
      c.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign=align;
      if(maxWidth)c.fillText(String(v),x,y,maxWidth);else c.fillText(String(v),x,y);
    };
    const line=(x,y,x2,y2,color=grid,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();};
    const heading=(t,x,y)=>label(t,x,y,22,fg,true);
    const plot=(title,x,right,top,bottom,series,max,fmt,ticks=4)=>{
      heading(title,x,top);
      if(series.length===2){
        line(right-205,top-5,right-185,top-5,prey,3);label('PREY',right-180,top,14,muted);
        line(right-110,top-5,right-90,top-5,pred,3);label('PREDATOR',right,top,14,muted,false,'right');
      }
      const left=x+51,upper=top+24,duration=Math.max(.001,d.duration),range=Math.max(1,max);
      for(let j=0;j<=ticks;j++){const v=max*j/ticks,y=bottom-(bottom-upper)*j/ticks;line(left,y,right,y);label(fmt(v),left-8,y+5,15,muted,false,'right');}
      const count=right-x<440?2:4;
      for(let j=0;j<=count;j++){const px=left+(right-left)*j/count;label(this.time(duration*j/count),px,bottom+20,15,muted,false,j===0?'left':j===count?'right':'center');}
      c.save();c.beginPath();c.rect(left,upper,right-left,bottom-upper+1);c.clip();
      for(const s of series){c.beginPath();c.strokeStyle=s.color;c.lineWidth=3;c.lineJoin='round';d.rows.forEach((r,i)=>{const px=left+(right-left)*r.t/duration,y=bottom-(bottom-upper)*Math.max(0,Math.min(range,s.get(r)))/range;i?c.lineTo(px,y):c.moveTo(px,y);});c.stroke();}
      c.restore();
    };
    const population=(x,r,t,b)=>plot('01 / POPULATION',x,r,t,b,[{color:prey,get:r=>r.p},{color:pred,get:r=>r.h}],Math.max(4,Math.ceil(d.peak/4)*4),v=>Math.round(v));
    const resources=(x,r,t,b)=>plot('02 / FOOD AVAILABILITY',x,r,t,b,[{color:food,get:r=>r.food*100}],100,v=>Math.round(v)+'%',2);
    const generation=(x,r,t,b)=>plot('03 / MAX GENERATION',x,r,t,b,[{color:fg,get:r=>r.gen||1}],Math.max(2,Math.ceil(d.generation/2)*2),v=>Math.round(v),2);
    const mortality=(x,r,y,step)=>{
      heading('04 / MORTALITY BY CAUSE',x,y);
      const max=Math.max(1,...d.causes.map(v=>v.prey+v.predator)),bx=x+135,bw=r-bx-55;
      d.causes.forEach((v,i)=>{const yy=y+18+i*step;label(v.key.toUpperCase(),x,yy+13,16,muted);c.fillStyle=prey;c.fillRect(bx,yy,v.prey/max*bw,13);c.fillStyle=pred;c.fillRect(bx+v.prey/max*bw,yy,v.predator/max*bw,13);label(v.prey+v.predator,r,yy+13,17,fg,false,'right');});
    };
    const setup=(x,r,y)=>{
      heading('05 / INITIAL PARAMETERS',x,y);
      const col=(r-x)/3;
      this.setupGroups(d).forEach((g,i)=>{const xx=x+i*col;label(g.title,xx,y+30,17,fg,true);g.lines.forEach((v,j)=>label(v,xx,y+50+j*(portrait?20:25),16,muted,false,'left',col-12));});
    };
    const diagnostics=(x,r,y)=>{
      heading('06 / REPRODUCTIVE DIAGNOSTICS',x,y);
      const col=(r-x)/2,gap=24;
      const names={immature:'Immaturity',ageInfertility:'Age infertility',pregnant:'Pregnancy',health:'Health',energy:'Energy',stress:'Stress',fertility:'Low fertility',cooldown:'Cooldown',dependents:'Dependents',cap:'Population cap'};
      for(const [i,species] of ['prey','predator'].entries()){
        const xx=x+i*col,rr=xx+col-gap,accent=i?pred:prey,dg=d.reproductionDiagnostics?.[species];
        label(species.toUpperCase(),xx,y+31,18,accent,true);
        if(!dg){label('NOT RECORDED',xx,y+58,16,muted);continue;}
        const pct=(v,n)=>n?Math.round(v/n*100)+'%':'N/A';
        label(pct(dg.blocks.eligible||0,dg.samples),xx,y+75,32,fg,true);
        label('ELIGIBLE / '+dg.samples.toLocaleString('en-US')+' SAMPLES',xx,y+97,14,muted,false,'left',col-gap);
        const top=Object.entries(dg.blocks).filter(([k])=>k!=='eligible').sort((a,b)=>b[1]-a[1]).slice(0,4);
        for(let j=0;j<4;j++){
          const item=top[j],yy=y+123+j*24;
          if(!item)continue;
          label(names[item[0]]||item[0],xx,yy,15,muted);
          const start=xx+col*.37,end=rr-48,bw=Math.max(0,end-start);
          c.fillStyle=grid;c.fillRect(start,yy-10,bw,9);
          c.fillStyle=accent;c.fillRect(start,yy-10,bw*(dg.samples?item[1]/dg.samples:0),9);
          label(pct(item[1],dg.samples),rr,yy,15,fg,false,'right');
        }
        line(xx,y+206,rr,y+206);
        const stats=[['Searches',dg.searches],['Failed searches',pct(dg.failedSearches,dg.searches)],['Kin-only searches',dg.kinOnly],['Pairs',dg.pairs],['Conceptions',dg.conceptions],['Births',d.births[species]]];
        stats.forEach(([k,v],j)=>{const yy=y+230+j*21;label(k,xx,yy,15,muted);label(v,rr,yy,16,fg,false,'right');});
      }
      line(x+col-gap/2,y+20,x+col-gap/2,y+341);
      label('BLOCKS OVERLAP / PERCENT OF HEALTH SAMPLES',x,y+364,14,muted);
    };
    label('PAX RED / SYSTEM STUDY 01',X,30,17,muted,true);label('SY-01 / RUN REPORT',R,30,17,muted,true,'right');
    label('SIMULATION REPORT',X,82,50,fg,true);
    label(this.outcome(d),X,111,19,muted,true);
    label('INITIAL: '+(d.initialPrey??'—')+' PREY / '+(d.initialPredators??'—')+' PREDATOR',R,111,18,muted,true,'right');
    line(X,126,R,126,fg,2);
    const metrics=[['DURATION',this.time(d.duration)],['PEAK POPULATION',d.peak],['MAX GENERATION',d.generation],['TOTAL BIRTHS',d.births.prey+d.births.predator],['PREDATION DEATHS',d.kills],['MEAN FOOD',Math.round(d.foodMean*100)+'%']];
    const n=portrait?3:6;
    metrics.forEach(([k,v],i)=>{const x=X+i%n*span/n,y=173+Math.floor(i/n)*65;label(v,x,y,39,fg);label(k,x,y+22,16,muted,true);});
    if(portrait){
      line(X,272,R,272);
      population(X,R,304,432);
      resources(X,w/2-14,480,573);generation(w/2+14,R,480,573);
      line(X,613,R,613);mortality(X,R,642,25);
      label('BIRTHS '+d.births.prey+' PREY / '+d.births.predator+' PREDATOR',X,801,17,fg);
      label('INTRODUCTIONS '+(d.introductions.prey+d.introductions.predator)+' / DEATHS '+d.deaths,R,801,17,fg,false,'right');
      line(X,819,R,819);setup(X,R,846);
      line(X,1000,R,1000);diagnostics(X,R,1027);
    }else{
      line(X,211,R,211);
      const split=X+span*.53,leftR=split-20,rightX=split+20;
      population(X,leftR,243,462);
      resources(X,(X+leftR)/2-12,518,666);generation((X+leftR)/2+12,leftR,518,666);
      line(split,230,split,948);
      mortality(rightX,R,243,40);
      label('BIRTHS '+d.births.prey+' PREY / '+d.births.predator+' PREDATOR',rightX,477,17,fg);
      label('INTRODUCTIONS '+(d.introductions.prey+d.introductions.predator)+' / DEATHS '+d.deaths,rightX,504,17,fg);
      line(rightX,527,R,527);diagnostics(rightX,R,557);
      line(X,715,leftR,715);setup(X,leftR,748);
    }
    line(X,h-72,R,h-72);
    label('Simulation time · sampled ~'+d.stride+'s · experimental artificial-life model',X,h-45,16,muted);
    label('SIMULATION01.VRSM.CC',X,h-17,19,fg,true);label('DESIGNED BY PAX RED',R,h-17,19,fg,true,'right');
    return canvas;
  }
  static renderPortrait(canvas,d){return this.render(canvas,d,true);}
}
