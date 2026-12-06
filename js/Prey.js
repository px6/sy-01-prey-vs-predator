class Prey extends Agent {
  constructor(x, y, dna) {
    super(x, y, dna);
    this.velocity = p5.Vector.random2D().mult(this.dna.speed);
    this.birthTime = simulation.timer; // use timer in seconds
    this.lifespan = random(Config.sim.prey.lifespan.min, Config.sim.prey.lifespan.max)*this.dna.longevity;
    this.stamina = Config.sim.prey.stamina.max;
    this.hungry=this.energy<76;this.foodTarget=null;this.feedingOn=null;
    this.color = Config.theme[Config.theme.current].agents.prey;
    LifeCycle.initialize(this,dna);
  }

  generateDNA() {
    let speedVal = Config.sim.prey.speed;
    // handle both number and object for speed
    let baseSpeed = (typeof speedVal === 'object') ? 
        random(speedVal.min, speedVal.max) : speedVal;

    return {
      speed: baseSpeed, 
      size: random(Config.sim.prey.size.min, Config.sim.prey.size.max),
      sense: Config.sim.prey.fleeRadius
    };
  }

  update(preyArray, predators) {
    if(this.removed)return;
    LifeCycle.update(this);
    const age=simulation.timer-this.birthTime;
    if(age>this.lifespan || !this.metabolize(.22)){simulation.recordDeath('prey',age>this.lifespan?'age':this.health<=0?'injury':'starvation',this);this.die(preyArray);return;}
    this.behavior='Exploring';
    this.feedingOn=null;
    if(this.energy<76)this.hungry=true;
    else if(this.energy>=95){this.hungry=false;this.foodTarget=null;}
    const defending=this.defendGroup();
    const fleeing=!defending&&this.flee(predators);
    LifeCycle.updateReproductiveHealth(this,defending||fleeing||simulation.timer<(this.injurySlowUntil||0));
    LifeCycle.pregnancyStep(this);
    const scores=this.motivations(false,fleeing);
    let intent=defending?'defense':fleeing?'safety':this.energy<65?'food':this.chooseMotivation(scores,['food','reproduction','rest','family','exploration','social','shelter']);
    this.motivation=intent;
    if(defending){LifeCycle.release(this);this.behavior='Defending';}
    else if(fleeing){LifeCycle.release(this);this.behavior='Fleeing';if(simulation.timer>=(this.nextDangerMemory||0)){this.remember(this.position.x,this.position.y,'danger');this.nextDangerMemory=simulation.timer+.6;}}
    else if(intent==='reproduction'&&LifeCycle.mateStep(this)){}
    else if(intent==='shelter'&&this.energy>=65&&this.shelterStep()){LifeCycle.release(this);if(this.behavior==='Sheltering'||this.objectIntent)this.purposefulObjectStep();}
    else {
      LifeCycle.release(this);
      if(intent==='food'||this.hungry&&intent!=='rest')simulation.environment.forage(this);
      if(intent==='rest'&&this.energy>=65&&this.behavior==='Exploring'){this.behavior='Resting';this.velocity.mult(.80);}
    }
    const family=LifeCycle.family(this);
    if(this.behavior==='Exploring'&&!family){
      if(this.energy>65&&this.stamina<1){this.behavior='Resting';this.velocity.mult(.85);}else this.wander(.16);
    }
    super.update();

  }

  defenseStrength(){return this.dna.strength*(1+Math.min(.35,(this.defenseVictories||0)*.07+(this.defenseExperience||0)*.02));}
  defenseCourage(){return Math.min(1,this.dna.boldness+Math.min(.20,(this.defenseVictories||0)*.04));}
  defenseEligible(){
    return !this.removed&&this.ageFraction>=.25&&this.energy>=45&&this.health>=45&&this.stamina>=.4&&!this.pregnancy&&this.defenseCourage()>=.35;
  }
  defendGroup(){
    const t=simulation.timer,env=simulation.environment;
    if(!this.defenseEligible()){this.defenseTarget=null;return false;}
    if(t>=(this.nextDefenseScan||0)){
      this.nextDefenseScan=t+.35+(this.agentId%5)*.035;
      this.defenseTarget=null;
      for(const p of simulation.predatorGrid.query(this.position.x,this.position.y,65)){
        if(p.removed||!p.recentPreyDeaths?.some(d=>t-d.t<12&&Math.hypot(d.x-this.position.x,d.y-this.position.y)<90)||Math.hypot(p.position.x-this.position.x,p.position.y-this.position.y)>65||env.blocked(this.position,p.position))continue;
        let allies=0,bonds=0;
        for(const a of simulation.preyGrid.query(p.position.x,p.position.y,65)){
          if(!a.defenseEligible()||Math.hypot(a.position.x-p.position.x,a.position.y-p.position.y)>65||env.blocked(a.position,p.position))continue;
          allies++;if(a!==this&&this.hasBond(a))bonds++;
        }
        let threats=0;for(const q of simulation.predatorGrid.query(p.position.x,p.position.y,65))if(!q.removed&&Math.hypot(q.position.x-p.position.x,q.position.y-p.position.y)<=65&&!env.blocked(q.position,p.position))threats++;
        if(allies>=Math.max(4,threats*4)+(bonds?0:1)&& (p.health<80||p.stamina<2||p.recentPreyDeaths.filter(d=>t-d.t<12).length>=2)){this.defenseTarget=p;break;}
      }
    }
    const p=this.defenseTarget;
    if(!p||p.removed||Math.hypot(p.position.x-this.position.x,p.position.y-this.position.y)>75||env.blocked(this.position,p.position)){this.defenseTarget=null;return false;}
    const v=p5.Vector.sub(p.position,this.position).setMag(this.speed*.8).sub(this.velocity).limit(.35);
    this.applyForce(v);this.stamina=Math.max(0,this.stamina-.15/60);return true;
  }
  flee(predators) {
    let fleeVector = createVector();
    let count = 0;
    
    // optimization: pre-calculate squared sense radius
    const threatRadius=this.dna.sense*(this.energy<35?.36:.60);
    const senseSq=threatRadius*threatRadius;

    if(simulation.timer >= (this.nextThreatScan||0)){
      this.nextThreatScan=simulation.timer+.10+(this.agentId%5)*.008;
      this.threats=simulation.predatorGrid.query(this.position.x,this.position.y,threatRadius).filter(p=>!p.removed && (p.position.x-this.position.x)**2+(p.position.y-this.position.y)**2<threatRadius**2 && !simulation.environment.blocked(this.position,p.position));
    }
    for (let predator of this.threats||[]) {
      // optimization: manual squared distance calculation
      let dx = this.position.x - predator.position.x;
      let dy = this.position.y - predator.position.y;
      let distSq = dx * dx + dy * dy;
      
      // Resting predators are a nearby hazard, not a full-radius pursuit threat.
      const pursuing=predator.behavior==='Hunting'||predator.huntTarget===this;
      const alertRadius=pursuing?threatRadius:Math.min(threatRadius,30+predator.size);
      if (!predator.removed && distSq < alertRadius*alertRadius) {
        let away = p5.Vector.sub(this.position, predator.position);
        away.normalize();
        // accuracy: need actual distance for division
        let distance = Math.max(0.001,Math.sqrt(distSq));
        away.div(distance); 
        fleeVector.add(away);
        count++;
      }
    }
    
    // Trusted nearby peers can signal an observed danger; no omniscient predator coordinates.
    if(!count&&this.energy>=35){
      for(const peer of this.communityPeers){
        if(!this.hasBond(peer)||peer.behavior!=='Fleeing'||Math.hypot(peer.position.x-this.position.x,peer.position.y-this.position.y)>55||simulation.environment.blocked(this.position,peer.position))continue;
        const observed=peer.threats?.find(p=>!p.removed&&p.behavior==='Hunting'&&Math.hypot(p.position.x-peer.position.x,p.position.y-peer.position.y)<peer.dna.sense*.6&&!simulation.environment.blocked(peer.position,p.position));
        if(!observed||Math.hypot(observed.position.x-this.position.x,observed.position.y-this.position.y)>this.dna.sense*.8)continue;
        fleeVector.add(createVector(this.position.x-observed.position.x,this.position.y-observed.position.y).normalize().mult(.7));count++;
        if(simulation.timer>=(this.nextSharedAlert||0)){this.sharedAlerts++;this.nextSharedAlert=simulation.timer+1;}
        break;
      }
    }
    if (count > 0) {
      // strong steering behavior
      let desired = fleeVector.copy();
      
      // determine max speed based on stamina
      let maxSpeed = this.speed*(simulation.timer<(this.injurySlowUntil||0)?.72:1);
      if(this.stamina<.15)this.sprintExhausted=true;
      if(this.stamina>1.2)this.sprintExhausted=false;
      if (!this.sprintExhausted) {
          maxSpeed *= Config.sim.prey.burstSpeedMultiplier;
          this.stamina=Math.max(0,this.stamina-Config.sim.prey.stamina.drainRate/60*this.enduranceCost());
      } else {
          maxSpeed *= Config.sim.prey.exhaustedSpeedMultiplier;
      }
      
      desired.setMag(maxSpeed);
      
      // steering = desired - velocity
      let steer = p5.Vector.sub(desired, this.velocity);
      steer.limit(0.5); // high steering force for quick reaction
      
      this.applyForce(steer);
    } else {
        // recovery
        if (this.stamina < Config.sim.prey.stamina.max) {
            this.stamina=Math.min(Config.sim.prey.stamina.max,this.stamina+Config.sim.prey.stamina.recoveryRate/60);
        }
        // limit to normal speed if not fleeing
        this.velocity.limit(this.speed);
    }
    return count>0;
  }

  die(preyArray) {
    let index = preyArray.indexOf(this);
    if (index > -1) {
      LifeCycle.release(this);this.removed=true;
      this.deathTime=simulation.timer;simulation.archiveGenealogy(this);
      preyArray.splice(index, 1);
      
      // calculate total population for sound logic
      let totalPop = 0;
      if (window.simulation) {
          totalPop = window.simulation.prey.length + window.simulation.predators.length;
      }
      soundManager.playDespawn(totalPop);
    }
  }

  display() {
    noStroke();
    
    // safety check: position and size
    if (isNaN(this.position.x) || isNaN(this.position.y) || isNaN(this.size)) {
        return; 
    }

    // robust color retrieval
    let theme, preyColors;
    
    try {
        if (Config && Config.theme && Config.theme.current) {
            theme = Config.theme[Config.theme.current].agents;
            preyColors = theme.prey; // array or string
        } else {
            throw new Error("config not ready");
        }
    } catch (e) {
        // fallback
        preyColors = ['#00FF99', '#00FFFF', '#9D00FF']; 
    }

    // determine color based on generation (evolution tiers)
    let colorHex;
    if (Array.isArray(preyColors)) {
        let tier = 0;
        if (this.generation >= 6) tier = 2; // advanced
        else if (this.generation >= 3) tier = 1; // evolved
        // else tier 0 (base)
        
        colorHex = preyColors[Math.min(tier, preyColors.length - 1)];
    } else {
        colorHex = preyColors; // fallback for legacy string config
    }

    fill(this.pigment());
    const chewing=this.behavior==='Feeding'&&this.feedingOn;
    const pulse=chewing?Math.sin(simulation.timer*23)*.10:0;
    ellipse(this.position.x,this.position.y,this.size*(1+pulse),this.size*(1-pulse*.65));
  }
}