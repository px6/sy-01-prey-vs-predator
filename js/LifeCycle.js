// dna stays the same, only the expressed traits change with age
class LifeCycle {
  static curve(t,points){
    for(let i=1;i<points.length;i++){if(t<=points[i][0]){const [a,x]=points[i-1],[b,y]=points[i];const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return x+(y-x)*u;}}
    return points.at(-1)[1];
  }
  static initialize(a,dna){
    // founders/samples start as young adults. actual offspring start at birth
    if(!dna)a.birthTime-=a.lifespan*.30;
    a.sex=random()<.5?'F':'M';a.stress=0;a.mateTarget=null;a.courtshipStart=null;a.pregnancy=null;a.nextMateScan=simulation.timer+random(.1,.8);a.nextFertilityCheck=0;a.effectiveFertility=0;
    a.bornInSimulation=!!dna;a.maturationRecorded=false;a.nutritionReceived=0;a.nutritionProvided=0;
    a.parentAgents=[];a.dependentChildren=[];a.nextDevelopment=-Infinity;
    a.nextFamilyTransfer=0;a.explorationTarget=null;a.nextExplore=0;
    this.update(a,true);
    a.velocity.limit(a.speed);
  }
  static update(a,force=false){
    const t=simulation.timer;
    if(!force&&t<a.nextDevelopment)return;
    const age=Math.max(0,t-a.birthTime-(a.agingDelay||0)),u=Math.min(1,age/a.lifespan);
    a.lifeStage=u<.10?'Infant':u<.25?'Juvenile':u<.40?'Young':u<.80?'Adult':'Elder';
    a.ageFraction=u;
    a.size=a.dna.size*this.curve(u,[[0,.40],[.10,.60],[.25,.90],[.40,1],[.80,1],[1,.85]]);
    a.speed=a.dna.speed*this.curve(u,[[0,.40],[.10,.65],[.25,1.15],[.33,1.20],[.40,1],[.80,.90],[1,.50]]);
    a.vitality=this.curve(u,[[0,.50],[.25,1],[.40,1],[.80,.85],[1,.40]]);
    a.experience=Math.min(1,age/Math.max(1,a.lifespan*.8));
    a.explorationDrive=this.curve(u,[[0,.2],[.10,.75],[.30,1],[.60,.55],[1,.20]]);
    a.fertility=u<.25||u>=.90?0:this.curve(u,[[.25,.65],[.40,1],[.70,.85],[.90,0]]);
    if(a.bornInSimulation&&!a.maturationRecorded&&u>=.25){a.maturationRecorded=true;const key=a instanceof Predator?'predator':'prey';if(simulation.ecology?.matured)simulation.ecology.matured[key]++;}
    a.nextDevelopment=t+.5;
  }
  static reproductionConfig(a){
    const predator=a instanceof Predator,c=Config.sim;
    return predator?{grid:simulation.predatorGrid,cap:c.predator.populationCap,count:simulation.predators.length,interval:c.predator.breedingInterval,energy:68,cost:18,gestation:8,radius:c.predator.mateSearchRadius*(1+(a.adaptiveMateRange||0)),birthEnergy:36}:{grid:simulation.preyGrid,cap:c.prey.reproduction.cap,count:simulation.prey.length,interval:Math.max(5,c.prey.reproduction.interval-c.prey.reproduction.chance*400),energy:70,cost:20,gestation:5,radius:165*(1+(a.adaptiveMateRange||0)),birthEnergy:44};
  }
  static updateReproductiveHealth(a,threat=false){
    const t=simulation.timer;
    a.stress=Math.max(0,Math.min(1,a.stress+(threat?.9:-.18)/60));
    if(t<a.nextFertilityCheck)return;
    a.nextFertilityCheck=t+.5;
    const predator=a instanceof Predator,grid=predator?simulation.preyGrid:simulation.environment.foodGrid;
    let supply=0;
    for(const entry of grid.query(a.position.x,a.position.y,100)){
      const p=predator?entry.position:entry.patch;
      if((p.x-a.position.x)**2+(p.y-a.position.y)**2>10000)continue;
      if(predator){if(!entry.removed)supply+=.3;}else supply+=p.amount/p.capacity*.35;
    }
    a.resourceAvailability=Math.min(1,supply);
    const balance=simulation.ecology.balance,adapt=Config.sim.adaptation;
    let factor=predator?(balance?.predFertility??1):(balance?.preyFertility??1);
    if(adapt?.enabled){
      const own=predator?simulation.predatorGrid:simulation.preyGrid,r=adapt.densityRadius;
      let neighbors=0;
      for(const b of own.query(a.position.x,a.position.y,r)){
        if(b!==a&&!b.removed&&(b.position.x-a.position.x)**2+(b.position.y-a.position.y)**2<=r*r)neighbors++;
      }
      const scarcity=1/(1+neighbors/(predator?2:4));
      const available=a.resourceAvailability;
      const condition=Math.max(0,Math.min(1,(a.energy-60)/30))*(1-a.stress);
      const alpha=1-Math.exp(-.5/adapt.recoverySeconds);
      const target=1+adapt.fertilityGain*scarcity*available*condition-(predator?adapt.predatorFertilityReduction*(1-available):0);
      a.adaptiveFertility=(a.adaptiveFertility??1)+alpha*(target-(a.adaptiveFertility??1));
      const search=adapt.mateRangeGain*scarcity*condition;
      a.adaptiveMateRange=(a.adaptiveMateRange||0)+alpha*(search-(a.adaptiveMateRange||0));
      factor=a.adaptiveFertility;
      const d=simulation.ecology.reproductionDiagnostics?.[predator?'predator':'prey'];
      if(d){const m=d.adaptation||={samples:0,fertilitySum:0,rangeSum:0,scarcitySum:0};m.samples++;m.fertilitySum+=factor;m.rangeSum+=1+a.adaptiveMateRange;m.scarcitySum+=scarcity;}
    }
    a.effectiveFertility=Math.min(1,a.fertility*(.65+.35*a.resourceAvailability)*Math.max(0,Math.min(1,(a.energy-45)/35))*(1-a.stress)*Math.min(1,a.health/80)*factor);
    this.diagnostic(a);
  }
  static diagnostic(a){
    const d=simulation.ecology?.reproductionDiagnostics?.[a instanceof Predator?'predator':'prey'];
    if(!d)return;
    const c=this.reproductionConfig(a),t=simulation.timer;
    d.samples++;
    const blocks=[];
    if(a.ageFraction<.25)blocks.push('immature');
    else if(a.fertility<=0)blocks.push('ageInfertility');
    if(a.pregnancy)blocks.push('pregnant');
    if(a.health<60)blocks.push('health');
    if(a.energy<c.energy)blocks.push('energy');
    if(a.stress>=(a instanceof Predator?.28:.38))blocks.push('stress');
    if(a.effectiveFertility<=.22)blocks.push('fertility');
    if(t-a.lastBirth<c.interval/Math.max(.5,a.effectiveFertility))blocks.push('cooldown');
    if(a.dependentChildren.filter(k=>!k.removed&&k.ageFraction<.25).length>=2)blocks.push('dependents');
    if(c.count>=c.cap)blocks.push('cap');
    if(!blocks.length)blocks.push('eligible');
    for(const k of blocks)d.blocks[k]=(d.blocks[k]||0)+1;
  }
  static ready(a){
    const c=this.reproductionConfig(a),t=simulation.timer;
    return !a.removed&&!a.pregnancy&&a.ageFraction>=.25&&a.fertility>0&&a.health>=60&&a.energy>=c.energy&&a.stress<(a instanceof Predator?.28:.38)&&a.effectiveFertility>.22&&t-a.lastBirth>=c.interval/Math.max(.5,a.effectiveFertility)&&a.dependentChildren.filter(k=>!k.removed&&k.ageFraction<.25).length<2&&c.count<c.cap;
  }
  static release(a){
    const b=a.mateTarget;a.mateTarget=null;a.courtshipStart=null;
    if(b?.mateTarget===a){b.mateTarget=null;b.courtshipStart=null;}
  }
  static mateStep(a){
    const t=simulation.timer,c=this.reproductionConfig(a),env=simulation.environment;
    if(!this.ready(a)){this.release(a);return false;}
    let b=a.mateTarget;
    if(b&&(!this.ready(b)||b.mateTarget!==a||t-a.pairStarted>9||Math.hypot(b.position.x-a.position.x,b.position.y-a.position.y)>c.radius*1.5)){this.release(a);b=null;a.nextMateScan=t+.8;}
    if(!b&&t>=a.nextMateScan){
      a.nextMateScan=t+(.65+(a.agentId%7)*.07)/( .55+.45*a.resourceAvailability);
      const diag=simulation.ecology?.reproductionDiagnostics?.[a instanceof Predator?'predator':'prey'];
      if(diag)diag.searches++;
      if(Config.sim.adaptation?.enabled)a.energy=Math.max(0,a.energy-Config.sim.adaptation.searchEnergyCost*(a.adaptiveMateRange||0));
      let kin=0,unrelated=0;
      let best=-Infinity;
      for(const p of c.grid.query(a.position.x,a.position.y,c.radius)){
        if(p===a||p.sex===a.sex||p.mateTarget||!this.ready(p))continue;
        if(a.parents.includes(p.name)||p.parents.includes(a.name)||a.parents.some(n=>p.parents.includes(n))){kin++;continue;}
        unrelated++;
        const d=Math.hypot(p.position.x-a.position.x,p.position.y-a.position.y);
        if(d>c.radius||env.blocked(a.position,p.position))continue;
        const score=p.energy*.2+p.health*.1+p.effectiveFertility*15+Math.min(5,a.contacts.get(p.agentId)?.count||0)-d*.12;
        if(score>best){best=score;b=p;}
      }
      if(diag){if(b)diag.pairs++;else{diag.failedSearches++;if(kin>0&&unrelated===0)diag.kinOnly++;}}
      if(b){a.mateTarget=b;b.mateTarget=a;a.pairStarted=b.pairStarted=t;}
    }
    if(!b)return false;
    const dx=b.position.x-a.position.x,dy=b.position.y-a.position.y,d=Math.hypot(dx,dy),contact=(a.size+b.size)/2+5;
    if(d>contact||env.blocked(a.position,b.position)){
      a.courtshipStart=b.courtshipStart=null;a.behavior='Seeking mate';
      a.applyForce(createVector(dx,dy).setMag(a.speed*.55).sub(a.velocity).limit(.35));
    }else{
      a.behavior='Courtship';a.velocity.mult(.75);
      if(a.courtshipStart===null)a.courtshipStart=b.courtshipStart=t;
      if(a.sex==='F'&&t-a.courtshipStart>=1.2&&this.ready(b)){
        a.pregnancy={father:b,dna:Agent.child(a,b),start:t,due:t+c.gestation,energy:c.birthEnergy};
        const diag=simulation.ecology?.reproductionDiagnostics?.[a instanceof Predator?'predator':'prey'];if(diag)diag.conceptions++;
        a.energy-=c.cost;b.energy-=c.cost;a.lastBirth=b.lastBirth=t;
        a.matingUntil=b.matingUntil=t+.65;this.release(a);
      }
    }
    return true;
  }
  static pregnancyStep(a){
    const p=a.pregnancy;if(!p)return;
    const t=simulation.timer,c=this.reproductionConfig(a);
    // pregnancy costs energy. delay birth if theres no safe space
    a.energy-=.25/60;
    if(t<p.due||a.energy<12||a.stress>.85||t<(p.retry||0))return;
    if(c.count>=c.cap){p.retry=t+1;return;}
    const child=a instanceof Predator?simulation.addPredator(a.position.x,a.position.y,p.dna):simulation.addPrey(a.position.x,a.position.y,p.dna);
    if(!child){p.retry=t+1;return;}
    child.energy=p.energy;
    this.connect(child,a,p.father);a.offspring++;p.father.offspring++;
    a.pregnancy=null;a.lastBirth=t;a.birthPulseUntil=t+.7;
  }
  static connect(child,a,b){
    child.parentAgents=[a,b];
    for(const p of [a,b]){if(p.removed)continue;p.dependentChildren=p.dependentChildren.filter(c=>!c.removed&&c.ageFraction<.25);p.dependentChildren.push(child);}
  }
  static teach(parent,child){
    const t=simulation.timer;
    if(parent.removed||child.removed||Math.hypot(parent.position.x-child.position.x,parent.position.y-child.position.y)>35||simulation.environment.blocked(parent.position,child.position))return false;
    const m=parent.memory.find(m=>['food','danger','shelter','hunt'].includes(m.kind)&&t-m.time<45&&!child.memory.some(n=>n.kind===m.kind&&Math.hypot(n.x-m.x,n.y-m.y)<20&&n.time>=m.time));
    if(!m)return false;
    child.remember(m.x,m.y,m.kind,m.value*.8);
    const learned=child.memory.find(n=>n.kind===m.kind&&Math.hypot(n.x-m.x,n.y-m.y)<20);
    if(learned)learned.time=m.time;
    child.culturalLessons=(child.culturalLessons||0)+1;parent.lessonsTaught=(parent.lessonsTaught||0)+1;
    return true;
  }
  static family(a){
    const t=simulation.timer;
    if(t>=a.nextFamilyTransfer){
      a.nextFamilyTransfer=t+1;
      a.dependentChildren=a.dependentChildren.filter(c=>!c.removed&&c.ageFraction<.25);
      for(const c of a.dependentChildren){
        this.teach(a,c);
        if(a.energy>(a instanceof Predator?58:70)&&c.energy<75&&Math.hypot(a.position.x-c.position.x,a.position.y-c.position.y)<35&&!simulation.environment.blocked(a.position,c.position)){
          const amount=Math.min(a instanceof Predator?7:4,a.energy-(a instanceof Predator?58:70),75-c.energy);a.energy-=amount;c.energy+=amount;a.nutritionProvided+=amount;c.nutritionReceived+=amount;a.rewardSkill('Guardian',amount*.08);

        }
      }
      if(a.ageFraction>=.25)a.parentAgents=[];
    }
    if(!['Exploring','Resting','Conserving energy'].includes(a.behavior))return false;
    const relatives=a.ageFraction<.25?a.parentAgents:a.dependentChildren;
    let target=null,best=Infinity;
    for(const b of relatives){if(b.removed)continue;const d=(a.position.x-b.position.x)**2+(a.position.y-b.position.y)**2;if(d<best&&!simulation.environment.blocked(a.position,b.position)){target=b;best=d;}}
    if(!target||best<12**2||best>180**2)return false;
    a.applyForce(createVector(target.position.x-a.position.x,target.position.y-a.position.y).setMag(a.speed*.65).sub(a.velocity).limit(.20));
    a.behavior=a.ageFraction<.25?'Following parent':'Attending offspring';
    return true;
  }
  static explore(a,strength){
    const t=simulation.timer,env=simulation.environment;
    if(t>=a.nextExplore||!a.explorationTarget||Math.hypot(a.position.x-a.explorationTarget.x,a.position.y-a.explorationTarget.y)<12){
      let best=null,score=-Infinity;
      for(let i=0;i<5;i++){
        const angle=random(Math.PI*2),distance=random(35,110);
        const p={x:Math.max(5,Math.min(env.w-5,a.position.x+Math.cos(angle)*distance)),y:Math.max(5,Math.min(env.h-5,a.position.y+Math.sin(angle)*distance))};
        if(env.solidAt(p,a.size/2)||env.blocked(a.position,p))continue;
        let v=random()*.25;
        for(const m of a.memory){const d=Math.hypot(p.x-m.x,p.y-m.y);if(d<65)v+=m.kind==='danger'?-(1-d/65)*2:m.kind==='visited'?-(1-d/65)*a.explorationDrive:0;}
        if(v>score){best=p;score=v;}
      }
      a.explorationTarget=best;a.nextExplore=t+1.5+random(1.5);
      if(!a.memory.some(m=>m.kind==='visited'&&Math.hypot(m.x-a.position.x,m.y-a.position.y)<20))a.rewardSkill('Explorer',.25);
      a.remember(a.position.x,a.position.y,'visited',1);
    }
    const p=a.explorationTarget;
    if(p){a.applyForce(createVector(p.x-a.position.x,p.y-a.position.y).setMag(a.speed*(.35+.5*a.explorationDrive)).sub(a.velocity).limit(strength));}
    else {if(t>=a.nextWander){a.wanderAngle+=random(-1,1);a.nextWander=t+1;}a.applyForce(createVector(Math.cos(a.wanderAngle),Math.sin(a.wanderAngle)).mult(strength));}
  }
}