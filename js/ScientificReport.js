// A shared, self-contained Canvas2D research poster for display and PNG export.
class ScientificReport {
  static collect(s){
    const e=s.ecology,rows=e.reportHistory.map(r=>({...r}));
    const last=e.history.at(-1);if(last&&rows.at(-1)?.t!==last.t)rows.push({...last});
    const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
    const causes=['predation','starvation','age','injury','observer'].map(key=>({key,prey:s.mortality.prey[key]||0,predator:s.mortality.predator[key]||0}));
    return {rows,duration:s.timer,peak:s.peakTotal,generation:s.maxGenerations,births:{...e.births},introductions:{...e.introductions},deaths:sum(s.mortality.prey)+sum(s.mortality.predator),kills:s.mortality.prey.predation||0,causes,foodMean:e.foodDuration?e.foodIntegral/e.foodDuration:(last?.food||0),stride:e.reportStride,theme:Config.theme.current,finalPrey:s.prey.length,finalPredators:s.predators.length};
  }
  static time(t){const n=Math.max(0,Math.floor(t+1e-7));return Math.floor(n/60).toString().padStart(2,'0')+':'+(n%60).toString().padStart(2,'0');}
  static render(canvas,d,portrait=false){
    if(portrait)return this.renderPortrait(canvas,d);
    const W=1400,H=1400,scale=1;canvas.width=W*scale;canvas.height=H*scale;
    const c=canvas.getContext('2d');c.scale(scale,scale);
    const dark=d.theme==='dark',bg=dark?'#121212':'#f0f0f0',fg=dark?'#e0e0e0':'#121212',muted=dark?'#aaa':'#666',grid=dark?'#383838':'#d0d0d0',prey=dark?'#a7f3ff':'#398caa',pred=dark?'#c65b43':'#963b29',food=dark?'#a0b76b':'#758c40';
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    const label=(v,x,y,size=15,color=muted,bold=false,align='left')=>{c.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(String(v),x,y);};
    const line=(x,y,x2,y2,color=grid,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();};
    const X=56,R=W-56,span=R-X;
    label('PAX RED / SYSTEM STUDY 01',X,48,21,muted,true);label('SY-01 / RUN REPORT',R,48,21,muted,true,'right');
    label('SIMULATION REPORT',X,118,76,fg,true);label('TOTAL EXTINCTION',X,156,24,muted,true);
    line(X,180,R,180,fg,3);
    const metrics=[['DURATION',this.time(d.duration)],['PEAK POPULATION',d.peak],['MAX GENERATION',d.generation],['TOTAL BIRTHS',d.births.prey+d.births.predator],['PREDATION DEATHS',d.kills],['MEAN FOOD',Math.round(d.foodMean*100)+'%']];
    metrics.forEach(([k,v],i)=>{const x=X+(i%3)*span/3,y=244+Math.floor(i/3)*102;label(v,x,y,56,fg);label(k,x,y+30,22,muted,true);});
    line(X,395,R,395);
    const plot=(title,x,right,top,bottom,series,max,fmt,ticks=4)=>{
      label(title,x,top,27,fg,true);
      let lx=right;
      for(const s of [...series].reverse()){if(!s.name)continue;const width=s.name.length*12+42;lx-=width;line(lx,top-7,lx+23,top-7,s.color,4);label(s.name,lx+29,top,20,muted);}
      const left=x+72,upper=top+35,duration=Math.max(.001,d.duration),range=Math.max(1,max);
      for(let j=0;j<=ticks;j++){const v=max*j/ticks,y=bottom-(bottom-upper)*j/ticks;line(left,y,right,y);label(fmt(v),left-12,y+7,20,muted,false,'right');}
      const count=right-x<700?2:4;
      for(let j=0;j<=count;j++){const t=duration*j/count,px=left+(right-left)*j/count;label(this.time(t),px,bottom+28,20,muted,false,j===0?'left':j===count?'right':'center');}
      c.save();c.beginPath();c.rect(left,upper,right-left,bottom-upper+1);c.clip();
      for(const s of series){c.beginPath();c.strokeStyle=s.color;c.lineWidth=4;c.lineJoin='round';d.rows.forEach((r,i)=>{const px=left+(right-left)*r.t/duration,y=bottom-(bottom-upper)*Math.max(0,Math.min(range,s.get(r)))/range;i?c.lineTo(px,y):c.moveTo(px,y);});c.stroke();}
      c.restore();
    };
    plot('01 / POPULATION',X,R,440,655,[{name:'PREY',color:prey,get:r=>r.p},{name:'PREDATOR',color:pred,get:r=>r.h}],Math.max(4,Math.ceil(d.peak/4)*4),v=>Math.round(v));
    const middle=(X+R)/2;
    plot('02 / FOOD AVAILABILITY',X,middle-24,742,925,[{name:'',color:food,get:r=>r.food*100}],100,v=>Math.round(v)+'%',2);
    plot('03 / MAX GENERATION',middle+24,R,742,925,[{name:'',color:fg,get:r=>r.gen||1}],Math.max(2,Math.ceil(d.generation/2)*2),v=>Math.round(v),2);
    line(X,986,R,986);label('04 / MORTALITY BY CAUSE',X,1025,27,fg,true);
    line(R-260,1017,R-235,1017,prey,5);label('PREY',R-226,1025,20,muted);line(R-130,1017,R-105,1017,pred,5);label('PREDATOR',R-96,1025,20,muted);
    const maxCause=Math.max(1,...d.causes.map(v=>v.prey+v.predator));
    d.causes.forEach((v,i)=>{const y=1048+i*40,x=X+210,w=(span-310)/maxCause;label(v.key.toUpperCase(),X,y+19,22,muted);c.fillStyle=prey;c.fillRect(x,y,v.prey*w,19);c.fillStyle=pred;c.fillRect(x+v.prey*w,y,v.predator*w,19);label(v.prey+v.predator,R,y+19,22,fg,false,'right');});
    line(X,1255,R,1255);
    label('BIRTHS  '+d.births.prey+' PREY / '+d.births.predator+' PREDATOR',X,1286,21,fg);
    label('INTRODUCTIONS  '+(d.introductions.prey+d.introductions.predator)+'   ·   DEATHS  '+d.deaths,R,1286,21,fg,false,'right');
    label('Simulation time · sampled ~'+d.stride+'s · experimental artificial-life model',X,1321,20,muted);
    label('SIMULATION01.VRSM.CC',X,1369,23,fg,true);label('DESIGNED BY PAX RED',R,1369,23,fg,true,'right');
    return canvas;
  }
  static renderPortrait(canvas,d){
    const W=720,H=1280;canvas.width=W*2;canvas.height=H*2;
    const c=canvas.getContext('2d');c.scale(2,2);
    const dark=d.theme==='dark',bg=dark?'#121212':'#f0f0f0',fg=dark?'#e0e0e0':'#121212',muted=dark?'#aaa':'#666',grid=dark?'#383838':'#d0d0d0',prey=dark?'#a7f3ff':'#398caa',pred=dark?'#c65b43':'#963b29',food=dark?'#a0b76b':'#758c40';
    const X=28,R=692;
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    const label=(v,x,y,size=20,color=muted,bold=false,align='left')=>{c.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(String(v),x,y);};
    const line=(x,y,x2,y2,color=grid,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();};
    label('PAX RED / SYSTEM STUDY 01',X,30,17,muted,true);label('SY-01',R,30,17,muted,true,'right');
    label('SIMULATION REPORT',X,79,43,fg,true);label('TOTAL EXTINCTION',X,108,19,muted,true);line(X,124,R,124,fg,2);
    const metrics=[['DURATION',this.time(d.duration)],['PEAK POP.',d.peak],['MAX GEN.',d.generation],['BIRTHS',d.births.prey+d.births.predator],['PREDATION',d.kills],['MEAN FOOD',Math.round(d.foodMean*100)+'%']];
    metrics.forEach(([k,v],i)=>{const x=X+i%3*(R-X)/3,y=172+Math.floor(i/3)*75;label(v,x,y,39,fg);label(k,x,y+23,18,muted,true);});
    line(X,290,R,290);
    const plot=(title,top,bottom,series,max,fmt,ticks=2)=>{
      label(title,X,top,23,fg,true);
      if(series.length===2){line(R-226,top-6,R-208,top-6,prey,4);label('PREY',R-202,top,17,muted);line(R-123,top-6,R-105,top-6,pred,4);label('PREDATOR',R,top,17,muted,false,'right');}
      const left=X+65,upper=top+28,duration=Math.max(.001,d.duration),range=Math.max(1,max);
      for(let j=0;j<=ticks;j++){const v=max*j/ticks,y=bottom-(bottom-upper)*j/ticks;line(left,y,R,y);label(fmt(v),left-9,y+6,19,muted,false,'right');}
      for(let j=0;j<=2;j++){const px=left+(R-left)*j/2;label(this.time(duration*j/2),px,bottom+24,18,muted,false,j===0?'left':j===2?'right':'center');}
      c.save();c.beginPath();c.rect(left,upper,R-left,bottom-upper+1);c.clip();
      for(const s of series){c.beginPath();c.strokeStyle=s.color;c.lineWidth=3.5;c.lineJoin='round';d.rows.forEach((r,i)=>{const px=left+(R-left)*r.t/duration,y=bottom-(bottom-upper)*Math.max(0,Math.min(range,s.get(r)))/range;i?c.lineTo(px,y):c.moveTo(px,y);});c.stroke();}
      c.restore();
    };
    plot('01 / POPULATION',325,477,[{color:prey,get:r=>r.p},{color:pred,get:r=>r.h}],Math.max(4,Math.ceil(d.peak/4)*4),v=>Math.round(v),4);
    plot('02 / FOOD AVAILABILITY',540,653,[{color:food,get:r=>r.food*100}],100,v=>Math.round(v)+'%');
    plot('03 / MAX GENERATION',716,829,[{color:fg,get:r=>r.gen||1}],Math.max(2,Math.ceil(d.generation/2)*2),v=>Math.round(v));
    line(X,878,R,878);label('04 / MORTALITY BY CAUSE',X,908,23,fg,true);
    const maxCause=Math.max(1,...d.causes.map(v=>v.prey+v.predator));
    d.causes.forEach((v,i)=>{const y=932+i*37,x=X+157,w=(R-x-48)/maxCause;label(v.key.toUpperCase(),X,y+17,18,muted);c.fillStyle=prey;c.fillRect(x,y,v.prey*w,17);c.fillStyle=pred;c.fillRect(x+v.prey*w,y,v.predator*w,17);label(v.prey+v.predator,R,y+17,20,fg,false,'right');});
    line(X,1121,R,1121);
    label('BIRTHS  '+d.births.prey+' PREY / '+d.births.predator+' PREDATOR',X,1150,18,fg);
    label('INTRODUCTIONS  '+(d.introductions.prey+d.introductions.predator)+'  ·  DEATHS  '+d.deaths,X,1178,18,fg);
    label('Simulation time · sampled ~'+d.stride+'s · experimental model',X,1208,17,muted);
    label('SIMULATION01.VRSM.CC',X,1250,19,fg,true);label('DESIGNED BY PAX RED',R,1250,19,fg,true,'right');
    return canvas;
  }

}