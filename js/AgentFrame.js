// Packed render-state boundary. Biological objects remain authoritative for now.
// Float32 rows are transferable to a future render worker or WebGL instance buffer.
class AgentFrame {
  static STRIDE=8; // x, y, rx, ry, red, green, blue, species
  constructor(capacity=256){this.capacity=capacity;this.count=0;this.data=new Float32Array(capacity*AgentFrame.STRIDE);this.ids=new Uint32Array(capacity);this.groups=new Map();this.pool=[];this.colors=new Map();}
  reserve(count){
    if(count<=this.capacity)return;
    while(this.capacity<count)this.capacity*=2;
    this.data=new Float32Array(this.capacity*AgentFrame.STRIDE);this.ids=new Uint32Array(this.capacity);
  }
  capture(prey,predators,t){
    this.reserve(prey.length+predators.length);this.count=0;
    for(const g of this.groups.values()){g.length=0;this.pool.push(g);}this.groups.clear();
    for(let species=0;species<2;species++)for(const a of species?predators:prey){
      if(a.removed)continue;
      const i=this.count++,k=i*AgentFrame.STRIDE,p=a.position,r=a.size*.5;
      let pulse=(a.feedingOn||t<(a.chewUntil||0))?Math.sin(t*23)*.1:0,x=p.x,y=p.y;
      if(a.behavior==='Courtship'||t<(a.matingUntil||0))pulse+=Math.sin(t*12)*.075;
      if(t<(a.struggleUntil||0)){pulse+=Math.sin(t*45)*.15;x+=Math.sin(t*53)*.7;y+=Math.cos(t*49)*.7;}
      if(t<(a.strikeUntil||0))pulse+=Math.sin(Math.PI*Math.min(1,(a.strikeUntil-t)/.25))*.18;
      const swell=a.pregnancy?1+.18*Math.max(0,Math.min(1,(t-a.pregnancy.start)/(a.pregnancy.due-a.pregnancy.start))):1;
      const color=a.pigment();let rgb=this.colors.get(color);
      if(!rgb){rgb=[parseInt(color.slice(1,3),16)/255,parseInt(color.slice(3,5),16)/255,parseInt(color.slice(5,7),16)/255];this.colors.set(color,rgb);}
      const d=this.data;d[k]=x;d[k+1]=y;d[k+2]=r*swell*(1+pulse);d[k+3]=r*swell*(1-pulse*.65);d[k+4]=rgb[0];d[k+5]=rgb[1];d[k+6]=rgb[2];d[k+7]=species;
      this.ids[i]=a.agentId;
      let g=this.groups.get(color);if(!g)this.groups.set(color,g=this.pool.pop()||[]);g.push(k);
    }
    return this;
  }
  draw2D(ctx){
    const d=this.data;
    for(const [color,group] of this.groups){ctx.fillStyle=color;ctx.beginPath();for(const k of group){ctx.moveTo(d[k]+d[k+2],d[k+1]);ctx.ellipse(d[k],d[k+1],d[k+2],d[k+3],0,0,Math.PI*2);}ctx.fill();}
  }
}
