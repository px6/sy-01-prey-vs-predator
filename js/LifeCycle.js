// Developmental phenotype: inherited DNA stays immutable.
class LifeCycle {
  static curve(t,points){
    for(let i=1;i<points.length;i++){if(t<=points[i][0]){const [a,x]=points[i-1],[b,y]=points[i];const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return x+(y-x)*u;}}
    return points.at(-1)[1];
  }
  static initialize(a,dna){
    // Founders and observer samples enter as young adults; biological offspring start at birth.
    if(!dna)a.birthTime-=a.lifespan*.30;
    a.parentAgents=[];a.dependentChildren=[];a.nextDevelopment=-Infinity;
    a.nextFamilyTransfer=0;a.explorationTarget=null;a.nextExplore=0;
    this.update(a,true);
    a.velocity.limit(a.speed);
  }
  static update(a,force=false){
    const t=simulation.timer;
    if(!force&&t<a.nextDevelopment)return;
    const age=Math.max(0,t-a.birthTime),u=Math.min(1,age/a.lifespan);
    a.lifeStage=u<.10?'Infant':u<.25?'Juvenile':u<.40?'Young':u<.80?'Adult':'Elder';
    a.ageFraction=u;
    a.size=a.dna.size*this.curve(u,[[0,.40],[.10,.60],[.25,.90],[.40,1],[.80,1],[1,.85]]);
    a.speed=a.dna.speed*this.curve(u,[[0,.40],[.10,.65],[.25,1.15],[.33,1.20],[.40,1],[.80,.90],[1,.50]]);
    a.vitality=this.curve(u,[[0,.50],[.25,1],[.40,1],[.80,.85],[1,.40]]);
    a.experience=Math.min(1,age/Math.max(1,a.lifespan*.8));
    a.explorationDrive=this.curve(u,[[0,.2],[.10,.75],[.30,1],[.60,.55],[1,.20]]);
    a.fertility=u<.25||u>=.90?0:this.curve(u,[[.25,.65],[.40,1],[.70,.85],[.90,0]]);
    a.nextDevelopment=t+.5;
  }
  static connect(child,a,b){
    child.parentAgents=[a,b];
    for(const p of [a,b]){p.dependentChildren=p.dependentChildren.filter(c=>!c.removed&&c.ageFraction<.25);p.dependentChildren.push(child);}
  }
  static family(a){
    const t=simulation.timer;
    if(t>=a.nextFamilyTransfer){
      a.nextFamilyTransfer=t+1;
      a.dependentChildren=a.dependentChildren.filter(c=>!c.removed&&c.ageFraction<.25);
      for(const c of a.dependentChildren){
        if(a.energy>78&&c.energy<65&&Math.hypot(a.position.x-c.position.x,a.position.y-c.position.y)<35&&!simulation.environment.blocked(a.position,c.position)){
          const amount=Math.min(3,a.energy-78,65-c.energy);a.energy-=amount;c.energy+=amount;
          const m=a.memory.at(-1);if(m)c.remember(m.x,m.y,m.kind,m.value);
        }
      }
      if(a.ageFraction>=.25)a.parentAgents=[];
    }
    if(!['Exploring','Resting'].includes(a.behavior))return false;
    const relatives=a.ageFraction<.25?a.parentAgents:a.dependentChildren;
    let target=null,best=Infinity;
    for(const b of relatives){if(b.removed)continue;const d=(a.position.x-b.position.x)**2+(a.position.y-b.position.y)**2;if(d<best&&!simulation.environment.blocked(a.position,b.position)){target=b;best=d;}}
    if(!target||best<18**2||best>180**2)return false;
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
      a.remember(a.position.x,a.position.y,'visited',1);
    }
    const p=a.explorationTarget;
    if(p){a.applyForce(createVector(p.x-a.position.x,p.y-a.position.y).setMag(a.speed*(.35+.5*a.explorationDrive)).sub(a.velocity).limit(strength));}
    else {if(t>=a.nextWander){a.wanderAngle+=random(-1,1);a.nextWander=t+1;}a.applyForce(createVector(Math.cos(a.wanderAngle),Math.sin(a.wanderAngle)).mult(strength));}
  }
}
