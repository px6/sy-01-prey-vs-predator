// Run-local, bounded spatial observations. Never used by organism decisions.
class ObservationMap {
  constructor(w,h){
    this.w=Math.max(1,w);this.h=Math.max(1,h);
    this.cols=Math.min(96,Math.max(1,Math.ceil(w/32)));this.rows=Math.min(96,Math.max(1,Math.ceil(h/32)));
    this.n=this.cols*this.rows;this.cw=w/this.cols;this.ch=h/this.rows;
    this.density=new Float32Array(this.n);this.activity=new Float64Array(this.n);this.mortality=new Float64Array(this.n);
    this.territories=new Map();this.territoryHistory=[];this.territoryWindow=300;this.territoryDecay=100;this.territoryVisible=false;this.previous=new Map();this.next=0;this.last=null;this.revision=0;this.cache=new Map();
  }
  cell(x,y){
    return Math.max(0,Math.min(this.rows-1,Math.floor(y/this.ch)))*this.cols+Math.max(0,Math.min(this.cols-1,Math.floor(x/this.cw)));
  }
  death(a){if(a?.position){this.mortality[this.cell(a.position.x,a.position.y)]++;this.revision++;}}
  sample(sim){
    if(sim.timer+1e-6<this.next)return;
    const dt=this.last===null?0:Math.max(0,sim.timer-this.last);this.last=sim.timer;this.next=sim.timer+1;
    this.density.fill(0);const next=new Map(),active=new Set(sim.communities.map(g=>g.id));
    const decay=Math.exp(-dt/this.territoryDecay),occupancy=new Map();
    for(const grid of this.territories.values())for(const [cell,value] of grid)grid.set(cell,value*decay);
    // Expire the contribution of every sample outside the rolling window.
    while(this.territoryHistory.length&&this.territoryHistory[0].time<=sim.timer-this.territoryWindow){
      const expired=this.territoryHistory.shift(),weight=Math.exp(-(sim.timer-expired.time)/this.territoryDecay);
      for(const [id,cells] of expired.groups){
        const grid=this.territories.get(id);if(!grid)continue;
        for(const [cell,value] of cells){const remaining=(grid.get(cell)||0)-value*weight;if(remaining<=1e-8)grid.delete(cell);else grid.set(cell,remaining);}
        if(!grid.size)this.territories.delete(id);
      }
    }
    for(const list of [sim.prey,sim.predators])for(const a of list){
      if(a.removed)continue;
      const {x,y}=a.position,id=a.agentId,cell=this.cell(x,y);
      this.density[cell]++;
      const old=this.previous.get(id);
      // Sampled displacement, not time spent stationary. Distribute along the sampled segment.
      if(old){const d=Math.hypot(x-old.x,y-old.y);if(d>0){
        const steps=Math.min(32,Math.max(1,Math.ceil(d/Math.min(this.cw,this.ch))));
        for(let j=1;j<=steps;j++){const f=(j-.5)/steps;this.activity[this.cell(old.x+(x-old.x)*f,old.y+(y-old.y)*f)]+=d/steps;}
      }}
      next.set(id,{x,y});
      if(active.has(a.communityId)){
        // One sample represents at most one second of occupancy, not the age of the run.
        const weight=dt>0?Math.min(dt,1):1;
        let cells=occupancy.get(a.communityId);if(!cells){cells=new Map();occupancy.set(a.communityId,cells);}
        cells.set(cell,(cells.get(cell)||0)+weight);
      }
    }
    for(const [id,cells] of occupancy){
      let grid=this.territories.get(id);if(!grid){grid=new Map();this.territories.set(id,grid);}
      for(const [cell,value] of cells)grid.set(cell,(grid.get(cell)||0)+value);
    }
    if(occupancy.size)this.territoryHistory.push({time:sim.timer,groups:occupancy});
    this.previous=next;this.revision++;
  }
  smooth(source){
    const out=new Float32Array(this.n);
    for(const [i,v] of source.entries()){
      if(!v)continue;const x=i%this.cols,y=Math.floor(i/this.cols);
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        const xx=x+dx,yy=y+dy;if(xx<0||xx>=this.cols||yy<0||yy>=this.rows)continue;
        out[yy*this.cols+xx]+=v*Math.exp(-(dx*dx+dy*dy)/2);
      }
    }
    return out;
  }
  static communityColor(id){return 'hsl('+Math.round(id*137.508%360)+',58%,49%)';}
  static condition(a){
    const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
    return (clamp(a.health/100)+clamp(a.energy/100)+1-clamp(a.stress))/3;
  }
  draw(ctx,mode){
    if(mode==='condition')return;
    if(!['territories','density','mortality','activity'].includes(mode))return;
    let c=this.cache.get(mode);
    if(!c||c.revision!==this.revision){
      // Low-resolution offscreen buffer, refreshed only on samples or deaths.
      const surface=typeof document!=='undefined'?document.createElement('canvas'):null;if(!surface)return;
      surface.width=this.cols;surface.height=this.rows;const g=surface.getContext('2d');if(!g)return;
      if(mode==='territories'){
        const best=new Float32Array(this.n),total=new Float32Array(this.n),owner=new Float64Array(this.n);
        for(const [id,grid] of this.territories){const sm=this.smooth(grid);for(let i=0;i<this.n;i++){const v=sm[i];total[i]+=v;if(v>best[i]){best[i]=v;owner[i]=id;}}}
        this.territoryVisible=false;
        for(let i=0;i<this.n;i++){if(best[i]<.12||!total[i])continue;
          const share=best[i]/total[i];if(share<.55)continue;
          this.territoryVisible=true;
          g.fillStyle=ObservationMap.communityColor(owner[i]);g.globalAlpha=Math.min(.55,.14*Math.sqrt(best[i]))*share;g.fillRect(i%this.cols,Math.floor(i/this.cols),1,1);
        }
      }else{
        const sm=this.smooth(this[mode]);let peak=0;for(const v of sm)peak=Math.max(peak,v);
        if(peak>0)for(let i=0;i<this.n;i++){
          const v=sm[i]/peak;if(v<.015)continue;
          const hue=mode==='activity'?205-35*v:mode==='mortality'?350-20*v:55-48*v;
          g.fillStyle='hsl('+hue+',85%,'+(66-25*v)+'%)';g.globalAlpha=.12+.62*Math.sqrt(v);g.fillRect(i%this.cols,Math.floor(i/this.cols),1,1);
        }
      }
      c={surface,revision:this.revision};this.cache.set(mode,c);
    }
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(c.surface,0,0,this.w,this.h);ctx.restore();
  }
  drawAgents(ctx,sim,mode){
    if(mode!=='condition'&&mode!=='territories')return;
    ctx.save();ctx.lineWidth=1.5;
    for(const list of [sim.prey,sim.predators])for(const a of list){
      if(a.removed||mode==='territories'&&!a.communityId)continue;
      ctx.strokeStyle=mode==='condition'?'hsl('+Math.round(120*ObservationMap.condition(a))+',80%,45%)':ObservationMap.communityColor(a.communityId);
      ctx.beginPath();ctx.arc(a.position.x,a.position.y,a.size/2+2.5,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
}
