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
  static render(canvas,d){
    const W=1080,H=1350,scale=2;canvas.width=W*scale;canvas.height=H*scale;
    const c=canvas.getContext('2d');c.scale(scale,scale);
    const dark=d.theme==='dark',bg=dark?'#121212':'#f0f0f0',fg=dark?'#e0e0e0':'#121212',muted=dark?'#aaa':'#666',grid=dark?'#383838':'#d0d0d0',prey=dark?'#a7f3ff':'#398caa',pred=dark?'#c65b43':'#963b29',food=dark?'#a0b76b':'#758c40';
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    const label=(v,x,y,size=15,color=muted,bold=false,align='left')=>{c.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(String(v),x,y);};
    const line=(x,y,x2,y2,color=grid,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();};
    const X=64,R=W-64,span=R-X;
    label('PAX RED / SYSTEM STUDY 01',X,58,14,muted,true);label('SY-01 / RUN REPORT',R,58,14,muted,true,'right');
    label('SIMULATION REPORT',X,126,56,fg,true);label('TOTAL EXTINCTION',X,160,17,muted,true);
    line(X,186,R,186,fg,2);
    const metrics=[['DURATION',this.time(d.duration)],['PEAK POPULATION',d.peak],['MAX GENERATION',d.generation],['TOTAL BIRTHS',d.births.prey+d.births.predator],['PREDATION DEATHS',d.kills],['MEAN FOOD',Math.round(d.foodMean*100)+'%']];
    metrics.forEach(([k,v],i)=>{const x=X+(i%3)*span/3,y=236+Math.floor(i/3)*86;label(v,x,y,39,fg);label(k,x,y+25,13,muted,true);});
    line(X,365,R,365);
    const plot=(title,top,height,series,max,fmt)=>{
      label(title,X,top,17,fg,true);
      let lx=R;
      for(const s of [...series].reverse()){const width=s.name.length*8+27;lx-=width;line(lx,top-5,lx+15,top-5,s.color,3);label(s.name,lx+21,top,13,muted);}
      const left=X+55,right=R,bottom=top+height,upper=top+28,duration=Math.max(1,d.duration),range=Math.max(1,max);
      for(let j=0;j<=4;j++){const v=max*j/4,y=bottom-(bottom-upper)*j/4;line(left,y,right,y);label(fmt(v),left-10,y+5,12,muted,false,'right');}
      for(let j=0;j<=4;j++){const t=duration*j/4,x=left+(right-left)*j/4;label(this.time(t),x,bottom+20,12,muted,false,j===0?'left':j===4?'right':'center');}
      c.save();c.beginPath();c.rect(left,upper,right-left,bottom-upper+1);c.clip();
      for(const s of series){c.beginPath();c.strokeStyle=s.color;c.lineWidth=2.5;c.lineJoin='round';d.rows.forEach((r,i)=>{const x=left+(right-left)*r.t/duration,y=bottom-(bottom-upper)*Math.max(0,Math.min(range,s.get(r)))/range;i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();}
      c.restore();
    };
    const popMax=Math.max(4,Math.ceil(d.peak/4)*4);
    plot('01 / POPULATION',410,205,[{name:'PREY',color:prey,get:r=>r.p},{name:'PREDATOR',color:pred,get:r=>r.h}],popMax,v=>Math.round(v));
    plot('02 / RESOURCE AVAILABILITY',680,132,[{name:'FOOD',color:food,get:r=>r.food*100}],100,v=>Math.round(v)+'%');
    plot('03 / GENERATION PROGRESSION',875,100,[{name:'MAX GENERATION',color:fg,get:r=>r.gen||1}],Math.max(4,Math.ceil(d.generation/4)*4),v=>Math.round(v));
    line(X,1018,R,1018);label('04 / MORTALITY BY CAUSE',X,1050,17,fg,true);
    const maxCause=Math.max(1,...d.causes.map(v=>v.prey+v.predator));
    d.causes.forEach((v,i)=>{const y=1080+i*28,x=X+154,w=(span-225)/maxCause;label(v.key.toUpperCase(),X,y+10,13,muted);c.fillStyle=prey;c.fillRect(x,y,v.prey*w,10);c.fillStyle=pred;c.fillRect(x+v.prey*w,y,v.predator*w,10);label(v.prey+v.predator,R,y+10,13,fg,false,'right');});
    line(X,1231,R,1231);
    label('BIRTHS  P '+d.births.prey+' / H '+d.births.predator+'    ·    INTRODUCTIONS  P '+d.introductions.prey+' / H '+d.introductions.predator+'    ·    DEATHS '+d.deaths,X,1256,13,fg);
    label('Recorded simulation time · history sampled ~'+d.stride+'s · illustrative artificial-life model',X,1280,12,muted);
    label('SY01.PAX.RED',X,1320,14,fg,true);label('DESIGNED BY PAX RED',R,1320,14,fg,true,'right');
    return canvas;
  }
}
