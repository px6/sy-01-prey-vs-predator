// observation only, dont change the actual agents here
class Ecology {
  constructor(){this.history=[];this.births={prey:0,predator:0};this.matured={prey:0,predator:0};this.juvenileDeaths={prey:0,predator:0};this.introductions={prey:0,predator:0};this.next=0;this.reference=null;this.reportHistory=[];this.reportStride=1;this.nextReport=0;this.foodIntegral=0;this.foodDuration=0;this.geneticHistory=[];this.nextGeneticSample=0;this.reproductionDiagnostics={prey:{samples:0,blocks:{},searches:0,failedSearches:0,kinOnly:0,pairs:0,conceptions:0},predator:{samples:0,blocks:{},searches:0,failedSearches:0,kinOnly:0,pairs:0,conceptions:0}};}
  // experimental feedback, not a fitted model
  // smooth over 5 sim secs so behaviour doesnt flip instantly
  static pressure(prey,predators){
    if(Config.sim.adaptation?.conservation||!predators)return {mode:'Abundant',hunt:78,rest:5,metabolism:1,aging:1,preyFertility:1,predFertility:1,effort:1};
    const ratio=prey/predators;
    if(ratio<.5)return {mode:'Critical scarcity',hunt:88,rest:2.5,metabolism:1.08,aging:1,preyFertility:.72,predFertility:.55,effort:1.15};
    if(ratio<2.5)return {mode:'Conservation',hunt:48,rest:12,metabolism:.65,aging:.82,preyFertility:1.25,predFertility:.72,effort:.85};
    return {mode:'Abundant',hunt:78,rest:5,metabolism:1,aging:1,preyFertility:1,predFertility:1,effort:1};
  }
  updatePressure(s,dt){
    const target=Ecology.pressure(s.prey.length,s.predators.length);
    if(!this.balance)this.balance={...target};
    const w=1-Math.exp(-dt/5);
    for(const k of Object.keys(target))if(k!=='mode')this.balance[k]+=(target[k]-this.balance[k])*w;
    this.balance.mode=target.mode;
    return this.balance;
  }
  // clusters for observation only. no effect on breeding
  static genetics(list,w,h){
    const keys=Object.keys(Agent.bounds),n=list.length;
    const traits={},vectors=[],groups=new Map();
    for(const k of keys){
      const [lo,hi]=Agent.bounds[k],values=list.map(a=>a.dna[k]);
      const mean=n?values.reduce((s,v)=>s+v,0)/n:0;
      const variance=n?values.reduce((s,v)=>s+(v-mean)**2,0)/n:0;
      traits[k]={mean:n?mean:null,sd:n?Math.sqrt(variance):null,normalizedSD:n?Math.sqrt(variance)/(hi-lo):null};
    }
    for(const a of list){
      const v=keys.map(k=>{const [lo,hi]=Agent.bounds[k];return (a.dna[k]-lo)/(hi-lo);});
      vectors.push(v);
      const region=(a.position.x<w/2?'W':'E')+(a.position.y<h/2?'N':'S');
      if(!groups.has(region))groups.set(region,[]);
      groups.get(region).push(v);
    }
    const distance=(a,b)=>Math.sqrt(a.reduce((sum,v,i)=>sum+(v-b[i])**2,0)/keys.length);
    const centroid=vs=>keys.map((_,i)=>vs.reduce((s,v)=>s+v[i],0)/vs.length);
    // rough genetic clusters, not actual species
    const clusters=[],members=[];
    for(const v of vectors){
      let best=null,d=.12;
      for(const c of clusters){const dd=distance(v,c.center);if(dd<d){best=c;d=dd;}}
      if(!best){best={size:1,center:v.slice()};clusters.push(best);members.push(best);continue;}
      members.push(best);
      best.size++;
      for(let i=0;i<keys.length;i++)best.center[i]+=(v[i]-best.center[i])/best.size;
    }
    const regions=[...groups].filter(([,vs])=>vs.length>=3).map(([region,vs])=>({region,size:vs.length,center:centroid(vs)}));
    let divergence=0;
    for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++)divergence=Math.max(divergence,distance(regions[i].center,regions[j].center));
    clusters.sort((a,b)=>b.size-a.size);
    const ranks=new Map(clusters.map((c,i)=>[c,i+1]));
    const assignments=Object.fromEntries(list.map((a,i)=>[a.agentId,ranks.get(members[i])]));
    return {assignments,population:n,diversity:n?keys.reduce((s,k)=>s+traits[k].normalizedSD,0)/keys.length:0,traits,clusters:clusters.map(c=>({size:c.size,centroid:Object.fromEntries(keys.map((k,i)=>[k,c.center[i]]))})),regionalDivergence:regions.length>=2?divergence:null,regions};
  }
  sampleGenetics(s){
    const row={t:s.timer,prey:Ecology.genetics(s.prey,s.environment.w,s.environment.h),predators:Ecology.genetics(s.predators,s.environment.w,s.environment.h)};
    this.clusterAssignments={prey:row.prey.assignments,predator:row.predators.assignments};
    delete row.prey.assignments;delete row.predators.assignments;
    this.geneticHistory.push(row);if(this.geneticHistory.length>360)this.geneticHistory.shift();
    this.nextGeneticSample=s.timer+5;
  }
  sample(s,force=false){
    if(!force&&s.timer+1e-8<this.next)return;
    if(s.timer>=this.nextGeneticSample||!this.geneticHistory.length)this.sampleGenetics(s);
    const p=s.prey.length,h=s.predators.length,food=s.environment.food;
    const biomass=food.reduce((n,f)=>n+f.amount,0),capacity=food.reduce((n,f)=>n+f.capacity,0);
    const K=Math.max(1,Math.min(Config.sim.prey.reproduction.cap,food.length*1.5));
    const previous=this.history.at(-1),dt=previous?s.timer-previous.t:0;
    if(!this.reference)this.reference={p,h};
    // reference values only. not fitted to our data
    const alpha=.045,beta=.002,delta=.00065,gamma=.035;
    for(let i=0;i<Math.ceil(dt*10);i++){
      const step=dt/Math.ceil(dt*10),x=this.reference.p,y=this.reference.h;
      this.reference.p=Math.max(0,x+step*(alpha*x*(1-x/K)-beta*x*y));
      this.reference.h=Math.max(0,y+step*(delta*x*y-gamma*y));
    }
    const row={gen:s.maxGenerations,t:s.timer,p,h,food:capacity?biomass/capacity:0,K,referenceP:this.reference.p,referenceH:this.reference.h,birthP:this.births.prey,birthH:this.births.predator,matureP:this.matured.prey,matureH:this.matured.predator,juvenileDeathP:this.juvenileDeaths.prey,juvenileDeathH:this.juvenileDeaths.predator,kills:s.mortality.prey.predation||0,deathH:Object.values(s.mortality.predator).reduce((a,b)=>a+b,0)};
    if(previous&&dt>0){this.foodIntegral+=(previous.food+row.food)*.5*dt;this.foodDuration+=dt;}
    if(previous&&Math.abs(previous.t-row.t)<1e-8)this.history[this.history.length-1]=row;else this.history.push(row);
    if(this.history.length>600)this.history.shift();
    if(force||row.t+1e-8>=this.nextReport){
      if(this.reportHistory.at(-1)?.t===row.t)this.reportHistory[this.reportHistory.length-1]=row;else this.reportHistory.push(row);
      if(this.reportHistory.length>1800){this.reportHistory=this.reportHistory.filter((_,i)=>i%2===0);this.reportStride*=2;}
      this.nextReport=row.t+this.reportStride;
    }
    this.next=s.timer+1;
  }
}