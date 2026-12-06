// On-demand numerical snapshot for research/export. Live agents remain ordinary objects.
class BiologicalState {
  static fields=['energy','health','stamina','stress','size','speed','vitality','fertility','effectiveFertility','ageFraction','birthTime','lifespan','agingDelay','experience','explorationDrive','resourceAvailability','nutritionReceived','nutritionProvided'];
  static capture(prey,predators){
    const length=prey.length+predators.length,ids=new Uint32Array(length),species=new Uint8Array(length);
    const columns=Object.fromEntries(this.fields.map(k=>[k,new Float64Array(length)]));
    let i=0;
    for(const list of [prey,predators]){
      const kind=list===prey?0:1;
      for(const a of list){
        ids[i]=a.agentId;species[i]=kind;
        for(const k of this.fields)columns[k][i]=a[k]??NaN;
        i++;
      }
    }
    return {length,active:length,ids,species,columns};
  }
}
class Agent {
  constructor(x, y, dna) {
    this.position = createVector(x, y);
    this.velocity = createVector(0, 0);
    this.acceleration = createVector(0, 0);
    
    // gens
    // dna: { speed: float, size: float, sense: float, generation: int }
    // if no DNA provided, generate random based on config defaults
    this.dna = dna || this.generateDNA();
    
    const bounds = Agent.bounds;
    this.dna.alleles ||= Object.fromEntries(Object.entries(bounds).map(([k,[lo,hi]])=>{
      if(k==='pigment')return [k,[0,0]];
      const v=this.dna[k] ?? random(lo,hi);
      return [k,[v,Math.max(lo,Math.min(hi,v*random(.85,1.15)))]];
    }));
    for(const k of Object.keys(bounds))this.dna.alleles[k]||=[1,1];
    for(const k of Object.keys(bounds))this.dna[k]=(this.dna.alleles[k][0]+this.dna.alleles[k][1])/2;
    this.generation = this.dna.generation || 1;
    
    this.size = this.dna.size;
    this.speed=this.dna.speed;
    this.agentId = ++simulation.nextAgentId;
    this.name = ['Ari','Vela','Nox','Kiro','Sora','Ira','Mira','Oren','Luma','Rin'][Math.floor(random(10))] + '-' + this.agentId;
    this.parents = this.dna.parents || [];
    this.personality = [['Curious',this.dna.curiosity],['Cautious',1-this.dna.boldness],['Bold',this.dna.boldness],['Social',this.dna.sociability]].sort((a,b)=>b[1]-a[1])[0][0];
    this.lineage=this.dna.lineage||String(this.agentId);
    this.learning=[0,0,0];this.action=0;this.nextDecision=random(1.5);this.rewardEnergy=this.energy;this.collisions=0;this.breaks=0;
    this.energy = dna ? 45 : random(65,95);
    this.rewardEnergy=this.energy;
    this.behavior = 'Exploring';
    this.lastBirth = simulation.timer;
    this.offspring = 0;
    this.memory = [];
    this.contacts = new Map();
    this.bonds=new Map();this.communityPeers=[];this.communityId=null;this.communitySize=1;this.communityVector=null;this.sharedAlerts=0;this.cooperativeHunts=0;this.territory=null;
    this.socialScores = [0,0,0];
    this.socialAction = Math.floor(random(3));
    this.nextSocial = simulation.timer + random(.2,1.2);
    this.socialEnergy = this.energy;
    this.socialVector = null;
    this.nearby = 0;
    this.knowledgeShared = 0;
    this.manipulation=0;this.objectInteractions=0;this.objectScores=[0,0,0,0];this.nextObjectDecision=random(1.4);this.objectEnergy=this.energy;this.objectTrial=false;
    this.color = color(255);
    this.health=100;this.lastInjury=-100;this.wanderAngle=random(Math.PI*2);this.nextWander=0;
    this.travelOrigin={x,y};this.nextTravelCheck=simulation.timer+3;this.escapeUntil=0;
  }

  // Contextual utility scores: dimensionless priorities, not probabilities.
  // Hard survival constraints remain in the species controllers.
  motivations(predator,threat=false,balance=null){
    const t=simulation.timer,clamp=x=>Math.max(0,Math.min(1,x)),hunger=clamp((100-this.energy)/70),stress=clamp(this.stress||0),injury=clamp((100-this.health)/70);
    const cfg=predator?Config.sim.predator:Config.sim.prey;
    const fatigue=clamp(1-this.stamina/cfg.stamina.max),ready=LifeCycle.ready(this);
    const dependent=this.dependentChildren.some(k=>!k.removed&&k.ageFraction<.25);
    const scores={
      safety:threat?1:0,
      food:predator?(this.energy<(balance?.hunt??78)?clamp(hunger*1.35+.15):0):this.hungry?clamp(hunger*1.25+.15):0,
      reproduction:ready?clamp(.34+.42*this.effectiveFertility+.12*this.dna.sociability+(this.mateTarget?.mateTarget===this?.14:0)):0,
      rest:clamp(.12+.46*fatigue+.35*injury+(predator&&balance?.mode==='Conservation'?.24:0)),
      exploration:clamp(.18+.30*this.dna.curiosity*(this.explorationDrive??.5))*(1-stress*.5),
      family:dependent?clamp(.30+.24*this.dna.sociability+.16*(1-hunger)):0,
      social:clamp(.10+.24*this.dna.sociability)*(1-stress),
      shelter:clamp(.12+.35*stress+.22*injury+.18*fatigue+(this.shelterPreference||0)*.35)*(1-hunger)
    };
    this.utilityScores=scores;
    return scores;
  }
  shelterStep(){
    const t=simulation.timer,env=simulation.environment;
    if(t>=(this.nextShelterScan??0)){
      this.nextShelterScan=t+2.5+(this.agentId%7)*.15;
      if(this.shelterTrial){
        const q=this.shelterTrial,benefit=Math.max(-1,Math.min(1,(q.stress-this.stress)*2+(this.health-q.health)*.025));
        this.shelterPreference=Math.max(-.5,Math.min(.5,(this.shelterPreference||0)+this.dna.learningRate*(benefit-(this.shelterPreference||0))));
        this.shelterTrial=null;
      }
      this.shelterTarget=env.localShelter(this);
    }
    const p=this.shelterTarget;if(!p)return false;
    const d=Math.hypot(p.x-this.position.x,p.y-this.position.y);
    if(env.wallSweep(this.position,p,this.size/2)||env.blocked(this.position,p)){this.shelterTarget=null;return false;}
    if(d>10){this.behavior='Seeking shelter';this.applyForce(createVector(p.x-this.position.x,p.y-this.position.y).setMag(this.speed*.55).sub(this.velocity).limit(.25));return true;}
    if(t>=(this.nextCoverCheck??0)){this.cover=env.coverAt(this.position);this.nextCoverCheck=t+.5;}
    if((this.cover||0)<.25){this.shelterTarget=null;return false;}
    this.behavior='Sheltering';this.velocity.mult(.72);this.remember(p.x,p.y,'shelter',this.cover);
    this.shelterTrial||={stress:this.stress,health:this.health};
    return true;
  }
  purposefulObjectStep(){
    const t=simulation.timer,env=simulation.environment;
    if(this.energy<75||this.stress>.45||!this.shelterTarget){this.objectIntent=null;return false;}
    if(t>=(this.nextPurposefulObject??0)){
      this.nextPurposefulObject=t+3+(this.agentId%5)*.2;
      if(this.objectIntent){const trial=this.objectIntent,benefit=env.coverAt(this.shelterTarget)-trial.cover;
        if(benefit>0)this.rewardSkill('Builder',benefit);
        this.objectPreference=Math.max(-.5,Math.min(.5,(this.objectPreference||0)+this.dna.learningRate*(benefit-(this.objectPreference||0))));}
      this.objectIntent=null;
      if(this.dna.curiosity+(this.objectPreference||0)>.55){const plan=env.objectPlan(this);if(plan)this.objectIntent={...plan,cover:env.coverAt(this.shelterTarget)};}
    }
    const plan=this.objectIntent;if(!plan||plan.object.held)return false;
    const o=plan.object,g=plan.goal,dx=g.x-o.x,dy=g.y-o.y,d=Math.hypot(dx,dy);
    if(d<3){this.objectIntent=null;return false;}
    const r=o.r+this.size/2+.5,behind={x:o.x-dx/d*r,y:o.y-dy/d*r};
    if(env.solidAt(behind,this.size/2)||env.wallSweep(this.position,behind,this.size/2))return false;
    this.behavior='Moving object';
    this.applyForce(createVector(behind.x-this.position.x,behind.y-this.position.y).setMag(this.speed*.45).sub(this.velocity).limit(.25));
    return true;
  }
  // Learned roles summarize rewarded activity, not inherited or assigned classes.
  rewardSkill(role,amount){
    if(!(amount>0))return;
    this.skills||={};this.skills[role]=Math.min(1,(this.skills[role]||0)+amount*this.dna.learningRate*(1-(this.skills[role]||0)));
  }
  updateSpecialization(){
    const t=simulation.timer;
    if(t<(this.nextSpecialization||0))return;
    this.nextSpecialization=t+2;
    const skills=this.skills||{};
    for(const k of Object.keys(skills))skills[k]*=.98;
    const ranked=Object.entries(skills).sort((a,b)=>b[1]-a[1]);
    const best=ranked[0];
    if(!best||best[1]<.12){this.specialization=null;return;}
    if(!this.specialization||best[1]>(skills[this.specialization]||0)+.06)this.specialization=best[0];
  }
  chooseMotivation(scores,allowed){
    const roles={Gatherer:'food',Hunter:'food',Guardian:'family',Explorer:'exploration',Scout:'social',Builder:'shelter'};
    const motive=roles[this.specialization];
    if(motive&&allowed.includes(motive)&&scores[motive]>0)scores[motive]=Math.min(1,scores[motive]+.12*(this.skills?.[this.specialization]||0));
    let best=allowed[0],value=-Infinity;
    for(const k of allowed){const v=(scores[k]||0)+(this.motivation===k?.07:0);if(v>value){best=k;value=v;}}
    this.motivation=best;return best;
  }

  static bounds={speed:[.8,4],size:[4,13],sense:[40,210],curiosity:[0,1],boldness:[0,1],sociability:[0,1],pigment:[0,1],efficiency:[.7,1.25],learningRate:[.03,.25],longevity:[.75,1.3],strength:[.75,1.25]};
  mutationProbability(){return Math.min(1,Config.sim.mutationRate*(1+Math.min(.5,(this.defenseVictories||0)*.10)));}
  static child(a,b){
    const alleles={},mutationDetails=[];let mutations=0;
    for(const [k,[lo,hi]] of Object.entries(Agent.bounds)){
      alleles[k]=[a,b].map(p=>{let v=p.dna.alleles[k][Math.floor(random(2))];if(random()<p.mutationProbability()){const before=v;v=Math.max(lo,Math.min(hi,v+random(-.08,.08)*(hi-lo)));if(v!==before){mutations++;mutationDetails.push({trait:k,parent:p.agentId,before,after:v});}}return Math.max(lo,Math.min(hi,v));});
    }
    return {alleles,generation:Math.max(a.generation,b.generation)+1,parents:[a.name,b.name],parentIds:[a.agentId,b.agentId],lineage:a.lineage===b.lineage?a.lineage:[a.lineage,b.lineage].sort().join('+').split('+').filter((v,i,arr)=>arr.indexOf(v)===i).slice(0,8).join('+'),mutations,mutationDetails};
  }
  mate(grid,age,energy,cooldown){
    let best=null,dist=10000;
    for(const b of grid.query(this.position.x,this.position.y,100)){
      if(b===this||b.removed||b.fertility<=0||simulation.timer-b.birthTime<age||b.energy<energy||simulation.timer-b.lastBirth<cooldown/Math.max(.35,b.fertility))continue;
      const d=(b.position.x-this.position.x)**2+(b.position.y-this.position.y)**2;
      if(d<dist&&!simulation.environment.blocked(this.position,b.position)){best=b;dist=d;}
    }
    return best;
  }
  learn(){
    if(simulation.timer<this.nextDecision)return;
    const reward=(this.energy-this.rewardEnergy)*.1;
    this.learning[this.action]+=this.dna.learningRate*(reward-this.learning[this.action]);
    this.rewardEnergy=this.energy;
    if(random()<.12+this.dna.curiosity*.22)this.action=Math.floor(random(3));
    else this.action=this.learning.indexOf(Math.max(...this.learning));
    this.nextDecision=simulation.timer+1.5;
  }
  remember(x,y,kind,value=1){
    const t=simulation.timer;
    const match=this.memory.find(m=>m.kind===kind && (m.x-x)**2+(m.y-y)**2<400);
    if(match){match.x=x;match.y=y;match.time=t;match.value=Math.max(match.value,value);return;}
    this.memory.push({x,y,kind,value,time:t});
    if(this.memory.length>12){const i=this.memory.findIndex(m=>m.kind==='visited');this.memory.splice(i<0?0:i,1);}
  }
  // A bond is a bounded, decaying record of repeated voluntary proximity.
  // Groups are connected components of reciprocal bonds, not assigned factions.
  communityStep(peers){
    const t=simulation.timer,env=simulation.environment;
    for(const [id,b] of this.bonds){
      if(b.agent.removed||t-b.last>45){this.bonds.delete(id);continue;}
      b.strength=Math.max(0,b.strength-.018);
    }
    for(const peer of peers){
      const d=Math.hypot(peer.position.x-this.position.x,peer.position.y-this.position.y);
      if(d>65||peer.removed)continue;
      const kin=this.parents.includes(peer.name)||peer.parents.includes(this.name)||this.parents.some(n=>peer.parents.includes(n));
      const b=this.bonds.get(peer.agentId)||{agent:peer,strength:0,last:t};
      const affinity=.45+.35*(this.dna.sociability+peer.dna.sociability)/2+(kin?.2:0);
      b.strength=Math.min(1,b.strength+.15*affinity);b.last=t;
      this.bonds.set(peer.agentId,b);
    }
    if(this.bonds.size>16){const ranked=[...this.bonds.entries()].sort((a,b)=>b[1].strength-a[1].strength);this.bonds=new Map(ranked.slice(0,16));}
    this.communityPeers=peers.filter(p=>this.hasBond(p));
    if(this.communityPeers.length){
      // Share a recent observation, not another agent's live internal knowledge.
      for(const peer of this.communityPeers){
        const m=peer.memory.find(m=>['danger','shelter','food','hunt'].includes(m.kind)&&t-m.time<12&& !this.memory.some(n=>n.kind===m.kind&&Math.hypot(n.x-m.x,n.y-m.y)<20&&n.time>=m.time));
        if(m){this.remember(m.x,m.y,m.kind,m.value*.8);const copy=this.memory.find(n=>n.kind===m.kind&&Math.hypot(n.x-m.x,n.y-m.y)<20);if(copy)copy.time=m.time;this.knowledgeShared++;this.rewardSkill('Scout',.25);break;}
      }
      // A slow-moving estimate of the area repeatedly occupied by familiar peers.
      if(!this.territory)this.territory={x:this.position.x,y:this.position.y};
      this.territory.x+=(this.position.x-this.territory.x)*.08;
      this.territory.y+=(this.position.y-this.territory.y)*.08;
    }
  }
  hasBond(peer){
    return !!peer&&!peer.removed&&(this.bonds.get(peer.agentId)?.strength||0)>=.35&&(peer.bonds?.get(this.agentId)?.strength||0)>=.35;
  }
  // Local influence is based on observed familiar peers, not an assigned ruler.
  societyStep(peers){
    const t=simulation.timer,env=simulation.environment;
    const influence=p=>.45*p.experience+.25*p.health/100+.2*p.dna.sociability+.1*Math.min(1,p.knowledgeShared/10);
    const trusted=this.communityPeers;
    this.socialLeader=null;
    let best=influence(this)+.025;
    for(const p of trusted){const score=influence(p);if(score>best){best=score;this.socialLeader=p;}}
    const rivals=peers.filter(p=>!this.hasBond(p)&&this.communityId&&p.communityId&&p.communityId!==this.communityId);
    this.localCompetition=rivals.length;
    this.rivalVector=null;
    if(rivals.length&&this.territory&&this.energy>=65){
      let dx=0,dy=0;
      for(const p of rivals){const x=this.position.x-p.position.x,y=this.position.y-p.position.y,d=Math.hypot(x,y);if(d>0&&d<35){dx+=x/d*(1-d/35);dy+=y/d*(1-d/35);}}
      this.rivalVector=createVector(dx,dy).limit(.08);
    }
    // A shared refuge is an observed location, never a globally assigned destination.
    this.sharedShelter=null;
    for(const p of trusted){
      const m=p.memory.find(m=>m.kind==='shelter'&&t-m.time<25&&Math.hypot(m.x-this.position.x,m.y-this.position.y)<this.dna.sense&&!env.blocked(this.position,m));
      if(m&&(!this.sharedShelter||m.value>this.sharedShelter.value))this.sharedShelter={...m};
    }
  }
  communityMotion(){
    if(!['Exploring','Resting','Conserving energy'].includes(this.behavior)||this.energy<65||this.stress>.45)return;
    const env=simulation.environment,peers=this.communityPeers.filter(p=>this.hasBond(p)&&Math.hypot(p.position.x-this.position.x,p.position.y-this.position.y)<90&&!env.blocked(this.position,p.position));
    if(this.rivalVector)this.applyForce(this.rivalVector);
    if(this.territory&&this.communityId&&this.motivation==='social'){
      const p=this.territory,d=Math.hypot(p.x-this.position.x,p.y-this.position.y);
      if(d>45&&d<130&&!env.blocked(this.position,p))this.applyForce(createVector(p.x-this.position.x,p.y-this.position.y).setMag(.045));
    }
    if(!peers.length)return;
    const leader=this.socialLeader;if(leader&&peers.includes(leader))this.applyForce(createVector(leader.velocity.x-this.velocity.x,leader.velocity.y-this.velocity.y).limit(.045));
    let dx=0,dy=0,vx=0,vy=0,n=0;
    for(const p of peers){dx+=p.position.x-this.position.x;dy+=p.position.y-this.position.y;vx+=p.velocity.x;vy+=p.velocity.y;n++;}
    const d=Math.hypot(dx/n,dy/n),weight=.35+.65*this.dna.sociability;
    if(d>18)this.applyForce(createVector(dx/n,dy/n).setMag(.11*weight));
    this.applyForce(createVector(vx/n-this.velocity.x,vy/n-this.velocity.y).limit(.07*weight));
    if(this.motivation==='social'&&this.behavior==='Exploring')this.behavior=this instanceof Prey?'Herding':'Pack cohesion';
  }
  socialStep(){
    const t=simulation.timer;
    if(t<this.nextSocial)return;
    this.nextSocial=t+1.2;
    const reward=(this.energy-this.socialEnergy)*.1;
    this.socialScores[this.socialAction]+=this.dna.learningRate*(reward-this.socialScores[this.socialAction]);
    this.socialEnergy=this.energy;
    const grid=this instanceof Prey?simulation.preyGrid:simulation.predatorGrid;
    const peers=[];for(const b of grid.query(this.position.x,this.position.y,75)){if(b!==this&&!b.removed&&(b.position.x-this.position.x)**2+(b.position.y-this.position.y)**2<75**2&&!simulation.environment.blocked(this.position,b.position)){peers.push(b);if(peers.length===8)break;}}
    this.nearby=peers.length;
    this.communityStep(peers);
    this.societyStep(peers);
    this.memory=this.memory.filter(m=>t-m.time<75);
    for(const [id,c] of this.contacts)if(t-c.last>45)this.contacts.delete(id);
    for(const b of peers){
      const c=this.contacts.get(b.agentId)||{name:b.name,count:0,last:t};
      c.count++;c.last=t;this.contacts.set(b.agentId,c);
    }
    while(this.contacts.size>16)this.contacts.delete(this.contacts.keys().next().value);
    const scores=this.socialScores.map((v,i)=>v+(i===1?this.dna.sociability*.04:0));
    this.socialAction=random()<.15+this.dna.curiosity*.15?Math.floor(random(3)):scores.indexOf(Math.max(...scores));
    this.socialVector=null;
    if(!peers.length)return;
    if(this.socialAction===1){
      let dx=0,dy=0;
      for(const b of peers){dx+=b.position.x-this.position.x;dy+=b.position.y-this.position.y;}
      this.socialVector=createVector(dx/peers.length,dy/peers.length).limit(1).mult(.035);
    }else if(this.socialAction===2){
      const b=peers[Math.floor(random(peers.length))];
      const m=b.memory.filter(m=>t-m.time<30).sort((a,b)=>b.time-a.time)[0];
      if(m&&random()<this.dna.sociability){this.remember(m.x,m.y,m.kind,m.value*.8);this.knowledgeShared++;}
      this.socialVector=b.velocity.copy().sub(this.velocity).limit(.04);
    }
  }
  objectStep(){
    const t=simulation.timer;
    if(t<this.nextObjectDecision)return;
    const env=simulation.environment;
    const nearby=env.objects.some(o=>(o.x-this.position.x)**2+(o.y-this.position.y)**2<(o.r+35)**2);
    if(this.objectTrial){const reward=(this.energy-this.objectEnergy)*.1;this.objectScores[this.manipulation]+=this.dna.learningRate*(reward-this.objectScores[this.manipulation]);}
    this.objectTrial=nearby;
    this.objectEnergy=this.energy;
    this.nextObjectDecision=t+1.4;
    if(!nearby){this.manipulation=0;return;}
    this.manipulation=random()<.22+this.dna.curiosity*.28?Math.floor(random(4)):this.objectScores.indexOf(Math.max(...this.objectScores));
  }
  pigment(){
    const theme=Config.theme.current;
    if(this.cachedPigmentTheme===theme && this.cachedPigment)return this.cachedPigment;
    const colors=Config.theme[Config.theme.current].agents[this instanceof Prey?'prey':'predator'];
    const p=this.dna.pigment*(colors.length-1),i=Math.min(colors.length-2,Math.floor(p));
    const a=colors[i],b=colors[i+1],t=p-i;
    this.cachedPigmentTheme=theme;
    return this.cachedPigment='#'+[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-t)+parseInt(b.slice(k,k+2),16)*t).toString(16).padStart(2,'0')).join('');
  }

  generateDNA() {
    // override in subclasses
    return { speed: 1, size: 10, sense: 50 };
  }

  mutate(value, rate) {
    if (random() < rate) {
      return value * random(0.9, 1.1); // +/- 10% variation
    }
    return value;
  }

  update() {
    this.updateSpecialization();
    this.learn();
    this.socialStep();
    this.objectStep();
    this.recoverMotion();
    this.communityMotion();
    if(this.socialVector && this.behavior==='Exploring')this.applyForce(this.socialVector);
    if(this.behavior==='Feeding'&&this.feedingOn){this.velocity.mult(0);this.acceleration.mult(0);simulation.environment?.resolve(this);return;}
    simulation.separateBody(this);
    simulation.environment?.avoid(this);
    this.velocity.add(this.acceleration);
    this.velocity.limit(this.speed * (this instanceof Prey ? Config.sim.prey.burstSpeedMultiplier : Config.sim.predator.burstSpeedMultiplier));
    if(simulation.environment)simulation.environment.moveAgent(this);else this.position.add(this.velocity);
    this.acceleration.mult(0);
    this.checkEdges();
    simulation.environment?.resolve(this);
  }

  wander(strength=.13){LifeCycle.explore(this,strength);}
  recoverMotion(){
    const t=simulation.timer;
    if(t>=this.nextTravelCheck){
      const d=Math.hypot(this.position.x-this.travelOrigin.x,this.position.y-this.travelOrigin.y);
      if(d<18 && !['Feeding','Resting','Sheltering','Moving object','Defending','Avoiding defenders'].includes(this.behavior)){this.wanderAngle=random(Math.PI*2);this.explorationTarget=null;this.nextExplore=0;this.escapeUntil=t+random(1,2.5);}
      this.travelOrigin={x:this.position.x,y:this.position.y};this.nextTravelCheck=t+3;
    }
    if(t<this.escapeUntil&&!['Feeding','Fleeing','Hunting','Resting','Sheltering','Moving object','Seeking shelter','Defending','Avoiding defenders'].includes(this.behavior)){
      this.acceleration.mult(.25);this.wander(.45);this.foodTarget=null;
    }
  }
  metabolicCost(){return 1+.28*(this.dna.strength-1)+.10*(this.dna.speed-2.5);}
  enduranceCost(){return Math.max(.85,1+.12*(this.dna.speed-2.5));}
  metabolize(base,multiplier=1) {
    const speedSq = this.velocity.x*this.velocity.x+this.velocity.y*this.velocity.y;
    const juvenileFactor=this.ageFraction<.25?.65+.35*this.ageFraction/.25:1;
    this.energy -= (base*(.65+.35*this.vitality) + .13*speedSq + .035*this.size + .001*this.dna.sense)/60/this.dna.efficiency*multiplier*juvenileFactor*this.metabolicCost();
    if(this.energy>65&&simulation.timer-this.lastInjury>8)this.health=Math.min(100,this.health+.10*this.vitality);
    return this.energy > 0 && this.health>0;
  }

  applyForce(force) {
    this.acceleration.add(force);
  }

  checkEdges() {
    if (this.position.x > width) this.position.x = 0;
    if (this.position.x < 0) this.position.x = width;
    if (this.position.y > height) this.position.y = 0;
    if (this.position.y < 0) this.position.y = height;
  }

  display() {
    noStroke();
    fill(this.color);
    ellipse(this.position.x, this.position.y, this.size);
  }
}