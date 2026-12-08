class Predator extends Agent {
  constructor(x, y, dna) {
    super(x, y, dna);
    this.velocity = p5.Vector.random2D().mult(this.dna.speed);
    this.birthTime = simulation.timer; // birth time for lifespam
    this.lifespan = random(Config.sim.predator.lifespan.min, Config.sim.predator.lifespan.max)*this.dna.longevity;
    this.lastMealTime = simulation.timer; // sim secs
    // give founders some reserves so they dont all hunt at once
    if(!dna)this.energy=Math.max(this.energy,random(82,98));
    this.starvationTime = random(Config.sim.predator.starvationTime.min, Config.sim.predator.starvationTime.max);
    this.huntCount = 0;
    this.huntAttempts=0;this.abandonedHunts=0;this.huntEnergySpent=0;this.huntEnergyGained=0;this.mealReserve=0;this.failedTargets=new Map();
    this.huntHistory = [];this.defenseAvoidance=0;this.defenseRetreats=0;this.defenseThreats=new Map();this.recentPreyDeaths=[];this.defenders=new Map();
    this.stamina = Config.sim.predator.stamina.max;
    this.color = Config.theme[Config.theme.current].agents.predator;
    LifeCycle.initialize(this,dna);
    this.mateTarget=null;this.courtshipStart=null;this.nextMateScan=simulation.timer+random(.1,.8);
    if(dna)this.energy=Config.sim.predator.birthEnergy;
  }

  generateDNA() {
    return {
      speed: random(Config.sim.predator.speed.min, Config.sim.predator.speed.max),
      size: random(Config.sim.predator.size.min, Config.sim.predator.size.max),
      sense: Config.sim.predator.huntRadius
    };
  }

  localBalance(){
    const cfg=Config.sim.adaptation;
    if(!cfg?.conservation)return simulation.ecology.balance||Ecology.pressure(simulation.prey.length,simulation.predators.length);
    const t=simulation.timer;
    if(t>=(this.nextConservationCheck??0)){
      this.nextConservationCheck=t+.5;
      const r=this.dna.sense,grid=simulation.preyGrid;
      let opportunities=0;
      for(const p of grid.query(this.position.x,this.position.y,r)){
        if(!p.removed&&(p.position.x-this.position.x)**2+(p.position.y-this.position.y)**2<=r*r)opportunities++;
      }
      const target=1/(1+opportunities/2);
      const alpha=1-Math.exp(-.5/cfg.recoverySeconds);
      this.conservationLevel=(this.conservationLevel??0)+alpha*(target-(this.conservationLevel??0));
      const q=this.conservationLevel;
      const d=simulation.ecology.reproductionDiagnostics?.predator;
      if(d){const m=d.conservation||={samples:0,levelSum:0,metabolismSum:0,huntThresholdSum:0,restSum:0,effortSum:0};m.samples++;m.levelSum+=q;m.metabolismSum+=1-cfg.conservationMetabolism*q;m.huntThresholdSum+=78-cfg.conservationHuntThreshold*q;m.restSum+=5+cfg.conservationRestSeconds*q;m.effortSum+=1-cfg.conservationEffort*q;}
    }
    const q=this.conservationLevel||0;
    return {mode:q>.5?'Conservation':'Abundant',hunt:78-cfg.conservationHuntThreshold*q,rest:5+cfg.conservationRestSeconds*q,metabolism:1-cfg.conservationMetabolism*q,aging:1,effort:1-cfg.conservationEffort*q};
  }

  update(preyArray, predators) {
    if(this.removed)return;
    const balance=this.localBalance();this.individualBalance=balance;
    // aging slows down during conservation. dont reset age or change dna
    this.agingDelay=(this.agingDelay||0)+(1-balance.aging)/60;
    LifeCycle.update(this);
    // keep some of the excess meal as reserves
    if(this.mealReserve>0&&this.energy<95){const n=Math.min(this.mealReserve,95-this.energy,8/60);this.mealReserve-=n;this.energy+=n;}
    const before=this.energy,wasHunting=this.behavior==='Hunting';
    const age=simulation.timer-this.birthTime-(this.agingDelay||0);
    if(age>this.lifespan || !this.metabolize(.32,balance.metabolism)){simulation.recordDeath('predator',age>this.lifespan?'age':this.health<=0?'injury':'starvation',this);this.die(predators);return;}
    if(wasHunting)this.huntEnergySpent+=Math.max(0,before-this.energy);
    this.behavior='Exploring';
    LifeCycle.updateReproductiveHealth(this,this.health<55||simulation.timer-this.lastInjury<2);
    LifeCycle.pregnancyStep(this);
    if(simulation.timer<(this.chewUntil||0)){
      LifeCycle.release(this);this.huntTarget=null;this.behavior='Feeding';this.velocity.mult(0);this.acceleration.mult(0);this.stamina=Math.min(Config.sim.predator.stamina.max,this.stamina+1/60);
      LifeCycle.family(this);simulation.environment.resolve(this);return;
    }
    if(this.retreatFromDefense()){LifeCycle.release(this);super.update();return;}
    const scores=this.motivations(true,false,balance);
    const desperate=this.energy<35;
    const wantsHunt=desperate||this.energy<balance.hunt;
    // dont waste energy chasing the same prey if already fed
    const supportedJuvenile=this.ageFraction<.25&&this.energy>=25&&this.parentAgents.some(p=>!p.removed&&p.energy>58&&Math.hypot(p.position.x-this.position.x,p.position.y-this.position.y)<70&&!simulation.environment.blocked(this.position,p.position));
    const canHunt=wantsHunt&&!supportedJuvenile&&simulation.timer-this.lastMealTime>(desperate?1.2:balance.rest)&& (desperate||simulation.timer>=(this.huntRecoveryUntil||0));
    const allowed=['reproduction','rest','family','exploration','social'];if(canHunt)allowed.unshift('food');
    const intent=desperate&&canHunt?'food':this.chooseMotivation(scores,allowed);this.motivation=intent;
    if(!desperate&&intent==='reproduction'&&LifeCycle.mateStep(this)){this.huntTarget=null;}
    else if(canHunt&&(intent==='food'||desperate)){LifeCycle.release(this);this.hunt(preyArray);}
    else if((intent==='exploration'||intent==='social'||intent==='family')&&!wantsHunt){LifeCycle.release(this);this.huntTarget=null;this.velocity.limit(this.speed*(.55-.25*(this.conservationLevel||0)));}
    else {LifeCycle.release(this);this.huntTarget=null;this.velocity.limit(this.speed*(.45-.20*(this.conservationLevel||0)));this.stamina=Math.min(Config.sim.predator.stamina.max,this.stamina+1/60);this.behavior=balance.mode==='Conservation'?'Conserving energy':'Resting';}
    const family=LifeCycle.family(this);
    if(this.behavior==='Exploring'&&!family)this.wander(.18);
    if(simulation.timer<(this.chewUntil||0)){this.velocity.mult(0);this.acceleration.mult(0);simulation.environment.resolve(this);return;}
    super.update();

  }

  learnDefense(attacker,damage){
    const t=simulation.timer;
    this.defenseAvoidance=Math.min(1,this.defenseAvoidance+this.dna.learningRate*damage/12);
    this.defenseThreats.set(attacker.agentId,t+30);
    while(this.defenseThreats.size>16)this.defenseThreats.delete(this.defenseThreats.keys().next().value);
    this.remember(attacker.position.x,attacker.position.y,'danger',this.defenseAvoidance);
  }
  retreatFromDefense(){
    const t=simulation.timer,env=simulation.environment;
    if(t>=(this.nextDefenseAssessment||0)){
      this.nextDefenseAssessment=t+.3;
      this.defenseAvoidance=Math.max(0,this.defenseAvoidance-.002);
      for(const [id,until] of this.defenseThreats)if(until<=t)this.defenseThreats.delete(id);
      let dx=0,dy=0,n=0;
      for(const a of simulation.preyGrid.query(this.position.x,this.position.y,65)){
        if(a.removed||a.defenseTarget!==this||a.behavior!=='Defending'||Math.hypot(a.position.x-this.position.x,a.position.y-this.position.y)>65||env.blocked(this.position,a.position))continue;
        dx+=this.position.x-a.position.x;dy+=this.position.y-a.position.y;n++;
      }
      const danger=n>=3&&(this.health<60||this.defenseAvoidance>.18||n>=6);
      if(danger&&(this.energy>=25||this.health<35)){
        if(t>=(this.defenseRetreatUntil||0))this.defenseRetreats++;
        this.defenseRetreatUntil=t+1.5;
        this.defenseEscape={x:dx/n,y:dy/n};
      }
    }
    if(t>=(this.defenseRetreatUntil||0)||!this.defenseEscape)return false;
    this.huntTarget=null;this.huntProgress=null;this.behavior='Avoiding defenders';this.motivation='safety';
    this.applyForce(createVector(this.defenseEscape.x,this.defenseEscape.y).setMag(this.speed*1.1).sub(this.velocity).limit(.45));return true;
  }
  defenseRisk(prey){
    const t=simulation.timer;
    const known=this.defenseThreats.has(prey.agentId)?1:0;
    const active=prey.defenseTarget===this&&prey.behavior==='Defending'?1:0;
    const memory=this.memory.some(m=>m.kind==='danger'&&t-m.time<30&&Math.hypot(m.x-prey.position.x,m.y-prey.position.y)<35);
    return 1+active*2+this.defenseAvoidance*(known*3+(memory?1:0));
  }
  hunt(preyArray) {
    const t=simulation.timer,cfg=Config.sim.predator;
    let target=this.huntTarget;
    const valid=p=>p&&!p.removed&&(p.position.x-this.position.x)**2+(p.position.y-this.position.y)**2<this.dna.sense**2&&!simulation.environment.blocked(this.position,p.position);
    if(!valid(target)||(target&&this.energy>=35&&this.defenseRisk(target)>2.5))target=null;
    if(target&&this.huntProgress&&this.huntProgress.target===target){
      const progress=this.huntProgress,d=Math.hypot(target.position.x-this.position.x,target.position.y-this.position.y);
      if(d<progress.best-5||target.health<progress.health){progress.best=d;progress.health=target.health;progress.last=t;}
      if(t-progress.last>4.5&&this.energy>=35){this.failedTargets.set(target.agentId,t+8);this.abandonedHunts++;this.huntRecoveryUntil=t+1.5;this.huntTarget=null;this.huntProgress=null;this.behavior='Resting';this.velocity.mult(.35);return;}
    }
    if(!target&&t>=(this.nextHuntScan||0)){
      this.nextHuntScan=t+.12;
      for(const [id,until] of this.failedTargets)if(until<=t)this.failedTargets.delete(id);
      let best=Infinity;
      for(const p of simulation.preyGrid.query(this.position.x,this.position.y,this.dna.sense)){
        if(p.removed||(this.energy>=35&&this.failedTargets.has(p.agentId)))continue;
        const d=(p.position.x-this.position.x)**2+(p.position.y-this.position.y)**2;
        const claimed=p.attacker&&!p.attacker.removed&&p.attacker!==this&&p.attacker.huntTarget===p;
        const partner=claimed&&this.hasBond(p.attacker)&&this.energy<65&&Math.hypot(p.attacker.position.x-this.position.x,p.attacker.position.y-this.position.y)<85&&!simulation.environment.blocked(this.position,p.attacker.position);
        if(claimed&&this.energy>=35&&!partner)continue;
        const closing=Math.max(.4,this.speed-p.speed*.55),travel=Math.sqrt(d)/closing;
        const nutrition=35+Math.max(0,p.energy)*.4+p.size*2;
        const score=(travel+4*p.health/100+3*p.vitality)/nutrition*(partner?.80:1)*(this.energy<35?1:this.defenseRisk(p));
        if(d<this.dna.sense**2&&score<best&&!simulation.environment.blocked(this.position,p.position)){best=score;target=p;}
      }
    }
    this.huntTarget=target;
    if(target&&this.huntProgress?.target!==target){this.huntAttempts++;this.huntProgress={target,best:Math.hypot(target.position.x-this.position.x,target.position.y-this.position.y),health:target.health,last:t};}
    if(!target){this.huntProgress=null;}
    if(!target){this.stamina=Math.min(cfg.stamina.max,this.stamina+cfg.stamina.recoveryRate/60);this.behavior='Exploring';return;}
    this.behavior='Hunting';
    const dx=target.position.x-this.position.x,dy=target.position.y-this.position.y,d=Math.hypot(dx,dy);
    const reach=(this.size+target.size)/2+4;
    // prey moved first so check relative movement for this tick
    const rvx=target.velocity.x-this.velocity.x,rvy=target.velocity.y-this.velocity.y;
    const u=Math.max(0,Math.min(1,-(dx*rvx+dy*rvy)/(rvx*rvx+rvy*rvy||1)));
    const swept=Math.hypot(dx+rvx*u,dy+rvy*u);
    if(d<=reach+target.velocity.mag() || swept<=reach){
      const index=preyArray.indexOf(target);
      if(index>=0)this.attack(preyArray,index);
      if(target.removed){this.huntTarget=null;return;}
    }
    if(this.stamina<.15)this.huntExhausted=true;
    if(this.stamina>1.5)this.huntExhausted=false;
    const burst=!this.huntExhausted&&this.stamina>.15;
    const speed=this.speed*(burst?cfg.burstSpeedMultiplier:cfg.exhaustedSpeedMultiplier)*Math.max(this.energy<35?1:0,this.individualBalance?.effort??1);
    if(burst)this.stamina=Math.max(0,this.stamina-cfg.stamina.drainRate/60*this.enduranceCost());
    else this.stamina=Math.min(cfg.stamina.max,this.stamina+.65/60);
    // aim a little ahead instead of chasing its old position
    const lead=Math.min(8,d/Math.max(1,speed)*.65);
    let ox=0,oy=0;
    const partner=this.communityPeers.find(p=>this.hasBond(p)&&p.huntTarget===target&&Math.hypot(p.position.x-this.position.x,p.position.y-this.position.y)<85&&!simulation.environment.blocked(this.position,p.position));
    if(partner&&d>reach*2){const sign=this.agentId<partner.agentId?-1:1,offset=Math.min(15,d*.2);ox=-dy/(d||1)*offset*sign;oy=dx/(d||1)*offset*sign;if(t>=(this.nextCoopHunt||0)){this.cooperativeHunts++;this.nextCoopHunt=t+1;}}
    const desired=createVector(dx+target.velocity.x*lead+ox,dy+target.velocity.y*lead+oy).setMag(speed);
    this.applyForce(desired.sub(this.velocity).limit(.52));
  }

  attack(preyArray,index){
    const victim=preyArray[index],t=simulation.timer;
    if(t<(this.nextAttack||0))return;
    this.nextAttack=t+Config.sim.predator.attackInterval;
    const strength=this.size/7*this.vitality*this.dna.strength, defense=victim.size/8*victim.vitality*victim.dna.strength;
    this.energy-=1.4;this.huntEnergySpent+=1.4;this.stamina=Math.max(0,this.stamina-.35);
    simulation.combat.attacks++;
    if(random()<Math.min(.65,.15+victim.dna.boldness*.25+victim.stamina*.05)){
      this.health-=4+defense*5;this.lastInjury=t;simulation.combat.resisted++;
    }
    this.strikeUntil=t+.25;victim.struggleUntil=t+.35;victim.attacker=this;
    victim.health-=Math.max(8,Config.sim.predator.attackDamage*Math.max(this.energy<35?1:0,this.individualBalance?.effort??1)*strength/(.7+defense*.45));victim.lastInjury=t;victim.injurySlowUntil=t+1.4;
    const away=p5.Vector.sub(victim.position,this.position);
    if(away.mag()>.001)victim.applyForce(away.setMag(.35));
    if(victim.health<=0){simulation.recordDeath('prey','predation',victim);this.eat(preyArray,index);}
  }

  eat(preyArray, index) {
    const victim=preyArray[index];
    LifeCycle.release(victim);victim.removed=true;victim.deathTime=simulation.timer;
    const dx=victim.position.x-this.position.x,dy=victim.position.y-this.position.y;
    const angle=Math.hypot(dx,dy)>.001?Math.atan2(dy,dx):Math.atan2(this.velocity.y,this.velocity.x);
    this.mealVisual={angle,size:victim.size,color:victim.pigment(),start:simulation.timer,end:simulation.timer+1.1};this.chewUntil=simulation.timer+1.1;
    this.velocity.mult(0);this.acceleration.mult(0);
    const nutrition=55+victim.energy*.55,absorbed=Math.min(100-this.energy,nutrition);
    this.energy+=absorbed;const stored=Math.min(30-this.mealReserve,Math.max(0,nutrition-absorbed));this.mealReserve+=stored;this.huntEnergyGained+=absorbed+stored;
    this.behavior='Feeding';
    this.remember(this.position.x,this.position.y,'hunt');
    preyArray.splice(index, 1);
    soundManager.playKill();
    soundManager.playEat();
    this.lastMealTime = simulation.timer;
    this.recentPreyDeaths.push({t:simulation.timer,x:victim.position.x,y:victim.position.y});if(this.recentPreyDeaths.length>8)this.recentPreyDeaths.shift();
    this.rewardSkill('Hunter',.7);this.huntCount++;this.huntTarget=null;this.huntProgress=null;
    this.huntHistory.push(simulation.timer);
    // keep only last 5 (eventho we filter by time anyway)
    if (this.huntHistory.length > 5) this.huntHistory.shift();
    
  }

  die(predators) {
    let index = predators.indexOf(this);
    if (index > -1) {
      LifeCycle.release(this);this.removed=true;this.deathTime=simulation.timer;simulation.archiveGenealogy(this);
      predators.splice(index, 1);
      
      let totalPop = 0;
      if (window.simulation) {
          totalPop = window.simulation.prey.length + window.simulation.predators.length;
      }
      soundManager.playDespawn(totalPop);
    }
  }

  display() {
    noStroke();

    if (isNaN(this.position.x) || isNaN(this.position.y) || isNaN(this.size)) {
        return; 
    }
    
    let theme, predColors;
    try {
        if (Config && Config.theme && Config.theme.current) {
            theme = Config.theme[Config.theme.current].agents;
            predColors = theme.predator;
        } else {
            throw new Error("Config not ready");
        }
    } catch (e) {
        predColors = ['#FF4444', '#D2691E', '#FFFFFF'];
    }
    
    let colorHex;
    if (Array.isArray(predColors)) {
        let tier = 0;
        if (this.generation >= 6) tier = 2;
        else if (this.generation >= 3) tier = 1;
        
        colorHex = predColors[Math.min(tier, predColors.length - 1)];
    } else {
        colorHex = predColors || '#FF0000';
    }
    
    fill(this.pigment());
    ellipse(this.position.x, this.position.y, this.size);
  }
}