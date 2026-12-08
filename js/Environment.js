class Environment {
  constructor(w,h) {
    this.w=w;this.h=h;
    this.food=[];this.obstacles=[];this.walls=[];this.objects=[];
    const scale=Math.min(w,h);
    this.doorways=[];
    // keep the structures in their own regions with enough space inbetween
    const wall=(x1,y1,x2,y2)=>this.walls.push({x1,y1,x2,y2,r:3});
    const regions=[{x:.08,y:.08},{x:.55,y:.08},{x:.08,y:.55},{x:.55,y:.55}];
    for(let i=regions.length-1;i>0;i--){const j=Math.floor(random(i+1));[regions[i],regions[j]]=[regions[j],regions[i]];}
    const size=Math.min(w,h);
    for(let i=0;i<regions.length;i++){
      const zone=regions[i],rw=Math.min(w*.28,Math.max(52,size*random(.105,.18))),rh=Math.min(h*.28,Math.max(52,size*random(.105,.18)));
      if(rw<40||rh<40)continue;
      const x=zone.x*w+random(0,Math.max(0,w*.37-rw)),y=zone.y*h+random(0,Math.max(0,h*.37-rh));
      // rotate/reflect each structure without going outside its region
      const flipX=random()<.5,flipY=random()<.5,swap=random()<.5;
      const point=(u,v)=>{if(swap)[u,v]=[v,u];return {x:x+(flipX?1-u:u)*rw,y:y+(flipY?1-v:v)*rh};};
      const edge=(u,v,U,V)=>{const a=point(u,v),b=point(U,V);wall(a.x,a.y,b.x,b.y);};
      if(i<2){
        edge(0,0,0,1);edge(0,1,1,1);edge(1,1,1,.48);
      }else{
        const gap=Math.min(.85,Math.max(.45,34/(swap?rh:rw)));
        edge(0,0,1,0);edge(0,0,0,1);edge(1,0,1,1);
        edge(0,1,.5-gap/2,1);edge(.5+gap/2,1,1,1);
        const door=point(.5,1);this.doorways.push({...door,r:Math.max(20,gap*(swap?rh:rw)/2+8)});
      }
    }
    // use the actual radius. dont block the corridors/doors
    const obstacleCount=Math.max(2,Math.min(7,Math.floor(w*h/135000)));
    const objectCount=Math.max(9,Math.min(48,Math.floor(w*h/30000)));
    for(let i=0;i<obstacleCount;i++){
      const r=random(Math.max(4,Math.min(10,scale*.012)),Math.max(5,Math.min(23,scale*.03)));
      const p=this.terrainPoint(r,22);if(p)this.obstacles.push({...p,r});
    }
    for(let i=0;i<objectCount;i++){
      const r=random(5,9),p=this.terrainPoint(r,18);
      if(p)this.objects.push({...p,id:i+1,r,vx:0,vy:0,fx:0,fy:0,mass:random(2,5)});
    }
    const n=Math.max(30,Math.min(340,Math.round(w*h/2700)));
    for(let i=0;i<n;i++){
      const p=this.openPoint(random(w),random(h),5);
      if(p)this.food.push({...p,amount:random(12,24),capacity:24,regen:random(.7,1.3),phase:'Growing',decay:random(.8,1.4),phaseRemaining:0});
    }
    this.foodGrid=new SpatialGrid(24);
    this.foodGrid.rebuild(this.food.map(p=>({position:p,patch:p})));
  }
  terrainPoint(r,clearance){
    const margin=r+clearance;
    if(this.w<=margin*2||this.h<=margin*2)return null;
    for(let i=0;i<80;i++){
      const p={x:random(margin,this.w-margin),y:random(margin,this.h-margin)};
      if(this.solidAt(p,r+clearance))continue;
      if(this.objects.some(o=>Math.hypot(p.x-o.x,p.y-o.y)<r+o.r+clearance))continue;
      if(this.doorways.some(d=>Math.hypot(p.x-d.x,p.y-d.y)<r+d.r+clearance))continue;
      return p;
    }
    return null; // skip it if theres no space
  }
  openPoint(x,y,r=5){
    for(let i=0;i<40;i++){
      x=Math.max(r,Math.min(this.w-r,x));y=Math.max(r,Math.min(this.h-r,y));
      if(!this.solidAt({x,y},r) && !this.objects.some(o=>Math.hypot(x-o.x,y-o.y)<o.r+r))return {x,y};
      x=random(this.w);y=random(this.h);
    }
    return null;
  }
  update(dt){for(const p of this.food)this.updateFood(p,dt);this.moveObjects();}
  updateFood(p,dt){
    p.phase ||= 'Growing';
    if(p.phase==='Growing'){
      p.amount=Math.min(p.capacity,p.amount+p.regen*Config.sim.foodGrowthMultiplier*dt);
      if(p.amount>=p.capacity){p.phase='Fresh';p.phaseRemaining=random(5,12);}
    }else if(p.phase==='Fresh'){
      p.phaseRemaining=Math.max(0,p.phaseRemaining-dt);
      if(p.phaseRemaining===0)p.phase='Decaying';
    }else if(p.phase==='Decaying'){
      p.amount=Math.max(0,p.amount-(p.decay||1.1)*Config.sim.foodDecayMultiplier*dt);
      if(p.amount<=.0001){p.amount=0;p.phase='Dormant';p.phaseRemaining=random(3,8);}
    }else{
      p.phaseRemaining=Math.max(0,p.phaseRemaining-dt);
      if(p.phaseRemaining===0)p.phase='Growing';
    }
    // can eat food before it finishes decaying
    if((p.phase==='Fresh'||p.phase==='Decaying')&&p.amount<=.0001){p.amount=0;p.phase='Dormant';p.phaseRemaining=random(3,8);}
  }
  foodStatus(p){
    if(p.phase==='Decaying')return 'DECAYING · −'+((p.decay||1.1)*Config.sim.foodDecayMultiplier/p.capacity*100).toFixed(1)+'%/s · '+(p.amount/((p.decay||1.1)*Config.sim.foodDecayMultiplier)).toFixed(1)+'s';
    if(p.phase==='Fresh')return 'FRESH · DECAY IN '+p.phaseRemaining.toFixed(1)+'s';
    if(p.phase==='Dormant')return 'DORMANT · REGROW IN '+p.phaseRemaining.toFixed(1)+'s';
    return 'GROWING · +'+(p.regen*Config.sim.foodGrowthMultiplier/p.capacity*100).toFixed(1)+'%/s';
  }
  blocked(a,b){
    const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;
    if(!d)return false;
    const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y);
    for(const o of this.walls)if(maxX>=Math.min(o.x1,o.x2)-o.r&&minX<=Math.max(o.x1,o.x2)+o.r&&maxY>=Math.min(o.y1,o.y2)-o.r&&minY<=Math.max(o.y1,o.y2)+o.r&&this.segmentDistance(a,b,o)<o.r)return true;
    for(const list of [this.obstacles,this.objects])for(const o of list){
      if(o.x<minX-o.r||o.x>maxX+o.r||o.y<minY-o.r||o.y>maxY+o.r)continue;
      const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.y-a.y)*dy)/d));
      if((a.x+t*dx-o.x)**2+(a.y+t*dy-o.y)**2<o.r**2)return true;
    }
    return false;
  }
  nearestFood(a){
    let best=null,score=Infinity;
    for(const entry of this.foodGrid.query(a.position.x,a.position.y,a.dna.sense,this.searchScratch||=[])){
      const p=entry.patch,d=(p.x-a.position.x)**2+(p.y-a.position.y)**2;
      if(p.amount>.5 && d<a.dna.sense**2 && d<score && !this.blocked(a.position,p)){best=p;score=d;}
    }
    return best;
  }
  foodRadius(p){return 2.2*Math.sqrt(Math.max(0,p.amount)/p.capacity);}
  foodContact(a,p){return a.size/2+this.foodRadius(p);}
  forage(a){
    const p=a.foodTarget && a.foodTarget.amount>.5 && !this.blocked(a.position,a.foodTarget) && (a.foodTarget.x-a.position.x)**2+(a.foodTarget.y-a.position.y)**2<a.dna.sense**2 ? a.foodTarget : this.nearestFood(a);
    a.foodTarget=p;
    if(!p){
      const m=a.memory.filter(m=>m.kind==='food'&&simulation.timer-m.time<60&&(m.x-a.position.x)**2+(m.y-a.position.y)**2>100).sort((a,b)=>b.time-a.time)[0];
      if(!m)return false;
      a.applyForce(createVector(m.x-a.position.x,m.y-a.position.y).setMag(a.speed*.65).sub(a.velocity).limit(.15));
      a.behavior='Revisiting';return true;
    }
    const dx=p.x-a.position.x,dy=p.y-a.position.y;
    const contact=this.foodContact(a,p);
    const distance=Math.hypot(dx,dy);
    if(distance<=contact+1.5){
      const consumed=Math.min(p.amount,18/60,Math.max(0,(100-a.energy)/2));
      p.amount-=consumed;a.energy+=consumed*2;a.rewardSkill('Gatherer',consumed*.12);
      if(consumed>0&&simulation.timer>=(a.nextFoodMemory||0)){a.remember(p.x,p.y,'food',consumed);a.nextFoodMemory=simulation.timer+.6;}
      a.velocity.mult(0);a.acceleration.mult(0);a.behavior='Feeding';a.feedingOn=p;return true;
    }
    const speed=Math.min(a.speed*.65,Math.max(.15,(distance-contact)*.35));
    const steer=createVector(dx,dy).setMag(speed).sub(a.velocity).limit(.35);
    a.applyForce(steer);a.behavior='Foraging';return true;
  }
  avoid(a){
    this.avoidFood(a);
    for(const w of this.walls){if(!this.nearWall(a.position,w,w.r+a.size/2+12))continue;const p=this.wallDistance(a.position,w);this.steerSolid(a,p.x,p.y,w.r);}
    for(const o of this.objects){if(a.manipulation===0)this.steerSolid(a,o.x,o.y,o.r);}
    for(const o of this.obstacles){
      const dx=a.position.x-o.x,dy=a.position.y-o.y,range=o.r+a.size/2+18,d2=dx*dx+dy*dy;if(d2>=range*range)continue;const d=Math.sqrt(d2);
      if(d<range&&d>.001){
        const normal=createVector(dx/d,dy/d);
        const tangent=createVector(-normal.y,normal.x);
        if(tangent.dot(a.velocity)<0)tangent.mult(-1);
        const avoidance=[.75,.28,0][a.action];
        a.applyForce(normal.mult(avoidance*(1-d/range)).add(tangent.mult(avoidance*.5)));
      }
    }
  }
  // swept disk vs wall. skip distant walls first
  wallSweep(a,b,r){
    const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y);
    for(const w of this.walls){
      const R=r+w.r;
      if(maxX<Math.min(w.x1,w.x2)-R||minX>Math.max(w.x1,w.x2)+R||maxY<Math.min(w.y1,w.y2)-R||minY>Math.max(w.y1,w.y2)+R)continue;
      if(this.segmentDistance(a,b,w)<R-1e-6)return true;
    }
    return false;
  }
  moveAgent(a){
    const p=a.position,r=a.size/2,v=a.velocity;
    const start={x:p.x,y:p.y},end={x:p.x+v.x,y:p.y+v.y};
    if(!this.wallSweep(start,end,r)){p.x=end.x;p.y=end.y;return;}
    // last safe position, then let it slide along the wall
    let lo=0,hi=1;
    for(let i=0;i<12;i++){
      const m=(lo+hi)*.5,q={x:start.x+v.x*m,y:start.y+v.y*m};
      if(this.wallSweep(start,q,r))hi=m;else lo=m;
    }
    p.x=start.x+v.x*lo;p.y=start.y+v.y*lo;
    let nearest=null,best=Infinity;
    for(const w of this.walls){if(!this.nearWall(p,w,r+w.r+1))continue;const q=this.wallDistance(p,w);if(q.d-w.r<best){best=q.d-w.r;nearest=q;}}
    if(nearest&&nearest.d>1e-6){
      const nx=(p.x-nearest.x)/nearest.d,ny=(p.y-nearest.y)/nearest.d,dot=v.x*nx+v.y*ny;
      if(dot<0){v.x-=nx*dot;v.y-=ny*dot;}
      const q={x:p.x+v.x*(1-lo),y:p.y+v.y*(1-lo)};
      if(!this.wallSweep(p,q,r)){p.x=q.x;p.y=q.y;}
    }else v.mult(0);
  }
  safeCorrection(a,x,y){
    const p=a.position,r=a.size/2,q={x,y};
    if(!this.wallSweep(p,q,r)){p.x=x;p.y=y;return true;}
    // if already overlapping let it move out, not deeper or thru the wall
    for(const w of this.walls){
      const R=r+w.r;
      if(this.segmentDistance(p,q,w)>=R-1e-6)continue;
      const before=this.wallDistance(p,w),after=this.wallDistance(q,w);
      if(before.d>=R-1e-6||after.d<=before.d||this.segmentDistance(p,q,w)<before.d-1e-6)return false;
    }
    p.x=x;p.y=y;return true;
  }
  resolve(a){
    this.resolveFood(a);
    for(const w of this.walls){if(!this.nearWall(a.position,w,w.r+a.size/2))continue;const p=this.wallDistance(a.position,w);this.resolveCircle(a,p.x,p.y,w.r,false);}
    for(const o of this.objects)this.contactObject(a,o);
    for(const w of this.walls){if(!this.nearWall(a.position,w,w.r+a.size/2))continue;const p=this.wallDistance(a.position,w);this.resolveCircle(a,p.x,p.y,w.r,false);}
    for(const o of this.obstacles){
      let dx=a.position.x-o.x,dy=a.position.y-o.y,r=o.r+a.size/2,d2=dx*dx+dy*dy;if(d2>=r*r)continue;let d=Math.sqrt(d2);
      if(d<r){if(d<.001){dx=1;dy=0;d=1;}const nx=dx/d,ny=dy/d;
        const dot=a.velocity.x*nx+a.velocity.y*ny;
        if(dot<-.15){a.energy-=.015*dot*dot;a.collisions++;}
        this.safeCorrection(a,o.x+nx*(r+.1),o.y+ny*(r+.1));
        if(dot<0){a.velocity.x-=dot*nx;a.velocity.y-=dot*ny;}
      }
    }
  }
  nearWall(p,w,r){return p.x>=Math.min(w.x1,w.x2)-r&&p.x<=Math.max(w.x1,w.x2)+r&&p.y>=Math.min(w.y1,w.y2)-r&&p.y<=Math.max(w.y1,w.y2)+r;}
  wallDistance(p,w){
    const dx=w.x2-w.x1,dy=w.y2-w.y1;
    const t=Math.max(0,Math.min(1,((p.x-w.x1)*dx+(p.y-w.y1)*dy)/(dx*dx+dy*dy||1)));
    const x=w.x1+t*dx,y=w.y1+t*dy;return {x,y,d:Math.hypot(p.x-x,p.y-y)};
  }
  segmentDistance(a,b,w){
    const dx=b.x-a.x,dy=b.y-a.y,ex=w.x2-w.x1,ey=w.y2-w.y1;
    const det=dx*ey-dy*ex;
    if(Math.abs(det)>1e-8){const qx=w.x1-a.x,qy=w.y1-a.y,t=(qx*ey-qy*ex)/det,u=(qx*dy-qy*dx)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return 0;}
    const v={x1:a.x,y1:a.y,x2:b.x,y2:b.y};
    return Math.min(this.wallDistance(a,w).d,this.wallDistance(b,w).d,this.wallDistance({x:w.x1,y:w.y1},v).d,this.wallDistance({x:w.x2,y:w.y2},v).d);
  }
  solidAt(p,r){return this.obstacles.some(o=>Math.hypot(p.x-o.x,p.y-o.y)<r+o.r)||this.walls.some(w=>this.nearWall(p,w,r+w.r)&&this.wallDistance(p,w).d<r+w.r);}
  steerSolid(a,x,y,r){
    const dx=a.position.x-x,dy=a.position.y-y,range=r+a.size/2+12,d2=dx*dx+dy*dy;if(d2>=range*range)return;const d=Math.sqrt(d2);
    if(d>.001&&d<range){const n=createVector(dx/d,dy/d),t=createVector(-n.y,n.x);if(t.dot(a.velocity)<0)t.mult(-1);a.applyForce(n.mult(.5*(1-d/range)).add(t.mult(.16)));}
  }
  resolveCircle(a,x,y,r,cost=true){
    let dx=a.position.x-x,dy=a.position.y-y,limit=r+a.size/2,d2=dx*dx+dy*dy;
    if(d2>=limit*limit)return;let d=Math.sqrt(d2);
    if(d<.001){dx=-a.velocity.x;dy=-a.velocity.y;d=Math.hypot(dx,dy);if(d<.001){dx=1;dy=0;d=1;}}
    const nx=dx/d,ny=dy/d,dot=a.velocity.x*nx+a.velocity.y*ny;
    this.safeCorrection(a,x+nx*(limit+.05),y+ny*(limit+.05));
    if(dot<0){a.velocity.x-=dot*nx;a.velocity.y-=dot*ny;if(cost)a.energy-=.015*dot*dot;}
  }
  contactObject(a,o){
    const dx=a.position.x-o.x,dy=a.position.y-o.y,r=a.size/2+o.r,d2=dx*dx+dy*dy;
    if(d2>(r+2)**2)return;const d=Math.sqrt(d2);
    // multiple agents can push the same object. no assigned barricade goal
    if(!o.held&&a.objectIntent?.object===o&&a.behavior==='Moving object'&&a.energy>65){
      const g=a.objectIntent.goal,dx=g.x-o.x,dy=g.y-o.y,d=Math.hypot(dx,dy);
      if(d>2){const force=Math.min(.65,d*.06);o.fx+=dx/d*force;o.fy+=dy/d*force;this.noteObjectForce(o,a);a.energy-=force*.025;a.objectInteractions++;}
    }else if(!o.held&&a.manipulation && a.energy>5){
      const vx=a.velocity.x,vy=a.velocity.y,speed=Math.hypot(vx,vy),nx=dx/(d||1),ny=dy/(d||1);
      const dot=vx*nx+vy*ny;
      const active=a.manipulation===1?dot<0:a.manipulation===2?dot>0:true;
      if(active&&speed>.05){const force=Math.min(1.2,speed*.3)*(a.size/7);o.fx+=vx/speed*force;o.fy+=vy/speed*force;a.energy-=force*.018;a.objectInteractions++;}
    }
    this.resolveCircle(a,o.x,o.y,o.r,false);
  }
  // 8 short rays to see whats covered. no room labels
  coverAt(p,ignore=null){
    let blocked=0;
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,q={x:p.x+Math.cos(angle)*38,y:p.y+Math.sin(angle)*38};
      if(this.wallSweep(p,q,0)){blocked++;continue;}
      const ray={x1:p.x,y1:p.y,x2:q.x,y2:q.y};
      if(this.obstacles.some(o=>this.wallDistance(o,ray).d<o.r)||this.objects.some(o=>o!==ignore&&this.wallDistance(o,ray).d<o.r))blocked++;
    }
    return blocked/8;
  }
  localShelter(a){
    const p=a.position,r=a.size/2+2,range=Math.min(100,a.dna.sense),candidates=[{x:p.x,y:p.y}];
    for(let i=0;i<8;i++){const angle=i*Math.PI/4;for(const d of [range*.4,range*.8])candidates.push({x:p.x+Math.cos(angle)*d,y:p.y+Math.sin(angle)*d});}
    if(a.sharedShelter)candidates.push(a.sharedShelter);
    let best=null,score=-Infinity;
    for(const q of candidates){
      if(q.x<r||q.y<r||q.x>this.w-r||q.y>this.h-r||this.solidAt(q,r)||this.wallSweep(p,q,r)||this.blocked(p,q)||this.objects.some(o=>Math.hypot(q.x-o.x,q.y-o.y)<r+o.r))continue;
      const cover=this.coverAt(q);if(cover<.25)continue;
      let v=cover-Math.hypot(q.x-p.x,q.y-p.y)/range*.24;
      if(a.sharedShelter&&Math.hypot(q.x-a.sharedShelter.x,q.y-a.sharedShelter.y)<15)v+=.08*a.dna.sociability;
      for(const m of a.memory){if(Math.hypot(q.x-m.x,q.y-m.y)<30){if(m.kind==='danger')v-=.4;else if(m.kind==='shelter')v+=.15*m.value;}}
      if(v>score){best={...q,cover};score=v;}
    }
    return best;
  }
  // actual contact force, no teleporting
  objectPlan(a){
    const p=a.position,t=a.shelterTarget;if(!t)return null;
    let best=null,score=0;
    for(const o of this.objects){
      if(o.held||Math.hypot(o.x-p.x,o.y-p.y)>Math.min(65,a.dna.sense)||this.blocked(p,{x:o.x+(p.x-o.x)/Math.max(1,Math.hypot(p.x-o.x,p.y-o.y))*(o.r+2),y:o.y+(p.y-o.y)/Math.max(1,Math.hypot(p.x-o.x,p.y-o.y))*(o.r+2)}))continue;
      const dx=o.x-t.x,dy=o.y-t.y,d=Math.hypot(dx,dy);if(d<o.r+14||d>65)continue;
      // small pushes towards refuge but keep the center clear
      const goal={x:t.x+dx/d*(o.r+12),y:t.y+dy/d*(o.r+12)};
      if(this.solidAt(goal,o.r)||this.wallSweep(o,goal,o.r)||this.objects.some(b=>b!==o&&Math.hypot(goal.x-b.x,goal.y-b.y)<o.r+b.r))continue;
      const gain=Math.min(1,(d-o.r-12)/40);
      if(gain>score){score=gain;best={object:o,goal};}
    }
    return best;
  }
  pickObject(x,y,padding=4){
    let best=null,dist=Infinity;
    for(const o of this.objects){const d=Math.hypot(x-o.x,y-o.y);if(d<=o.r+padding&&d<dist){best=o;dist=d;}}
    return best;
  }
  beginObjectDrag(o){
    if(!this.objects.includes(o))return false;
    o.held=true;o.eventOrigin=null;o.eventActors=null;o.vx=o.vy=o.fx=o.fy=0;return true;
  }
  endObjectDrag(o){if(o){o.held=false;o.vx=o.vy=o.fx=o.fy=0;}}
  dragObject(o,x,y,agents=[]){
    if(!o.held||!this.objects.includes(o)||!Number.isFinite(x+y))return false;
    const r=o.r+.05,goal={x:Math.max(r,Math.min(this.w-r,x)),y:Math.max(r,Math.min(this.h-r,y))};
    const circles=[...this.obstacles,...this.objects.filter(b=>b!==o),...agents.filter(a=>!a.removed).map(a=>({x:a.position.x,y:a.position.y,r:a.size*.5}))];
    const clear=(a,b)=>{
      // drag clearance is a bit bigger than physical contact
      // let it slide or move away, never deeper into a wall
      for(const w of this.walls){
        const R=r+w.r;
        if(!this.nearWall(a,w,R)&&!this.nearWall(b,w,R)&&
          (Math.max(a.x,b.x)<Math.min(w.x1,w.x2)-R||Math.min(a.x,b.x)>Math.max(w.x1,w.x2)+R||Math.max(a.y,b.y)<Math.min(w.y1,w.y2)-R||Math.min(a.y,b.y)>Math.max(w.y1,w.y2)+R))continue;
        const nearest=this.segmentDistance(a,b,w);
        if(nearest>=R-1e-6)continue;
        const before=this.wallDistance(a,w).d,after=this.wallDistance(b,w).d;
        if(before>=R-1e-6||nearest<before-1e-6||after<before-1e-6) return false;
      }
      const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;
      for(const c of circles){
        const rr=r+c.r,initial=(a.x-c.x)**2+(a.y-c.y)**2;
        const u=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(d||1)));
        const nearest=(a.x+u*dx-c.x)**2+(a.y+u*dy-c.y)**2;
        // can move out of an existing contact, not into it
        if(nearest<rr*rr-1e-6&&!(initial<rr*rr&&nearest>=initial-1e-6&&(b.x-c.x)**2+(b.y-c.y)**2>=initial-1e-6))return false;
      }
      return true;
    };
    const move=(target)=>{
      const start={x:o.x,y:o.y};
      if(clear(start,target)){o.x=target.x;o.y=target.y;return;}
      let lo=0,hi=1;
      for(let i=0;i<14;i++){const m=(lo+hi)*.5,p={x:start.x+(target.x-start.x)*m,y:start.y+(target.y-start.y)*m};if(clear(start,p))lo=m;else hi=m;}
      o.x=start.x+(target.x-start.x)*lo;o.y=start.y+(target.y-start.y)*lo;
    };
    const ox=o.x,oy=o.y;
    move(goal);
    // try each axis so it can slide without going thru barriers
    const dx=Math.abs(goal.x-o.x),dy=Math.abs(goal.y-o.y);
    if(dx>dy){move({x:goal.x,y:o.y});move({x:o.x,y:goal.y});}
    else{move({x:o.x,y:goal.y});move({x:goal.x,y:o.y});}
    return Math.hypot(o.x-ox,o.y-oy)>.001;
  }
  noteObjectForce(o,a){
    if(!o.eventOrigin)o.eventOrigin={x:o.x,y:o.y};
    (o.eventActors||=new Map()).set(a.agentId,a);
    o.eventLastIntent=simulation.timer;
  }
  moveObjects(){
    for(const o of this.objects){
      if(o.held){o.eventOrigin=null;o.eventActors=null;o.vx=o.vy=o.fx=o.fy=0;continue;}
      const oldX=o.x,oldY=o.y;
      o.vx=(o.vx+o.fx/o.mass)*.84;o.vy=(o.vy+o.fy/o.mass)*.84;o.fx=0;o.fy=0;
      const speed=Math.hypot(o.vx,o.vy);if(speed>2){o.vx*=2/speed;o.vy*=2/speed;}
      o.x=Math.max(o.r,Math.min(this.w-o.r,o.x+o.vx));o.y=Math.max(o.r,Math.min(this.h-o.r,o.y+o.vy));
      if(this.wallSweep({x:oldX,y:oldY},o,o.r)||this.solidAt(o,o.r)||this.objects.some(b=>b!==o&&Math.hypot(o.x-b.x,o.y-b.y)<o.r+b.r)){o.x=oldX;o.y=oldY;o.vx=0;o.vy=0;}
      // Only deliberate object manipulation qualifies; incidental collisions never start an event.
      if(o.eventOrigin&&simulation.timer-(o.eventLastIntent??-Infinity)>1){o.eventOrigin=null;o.eventActors=null;}
      if(o.eventOrigin&&o.eventActors?.size&&Math.hypot(o.x-o.eventOrigin.x,o.y-o.eventOrigin.y)>=20){
        if(simulation.timer>=(o.nextObjectEvent??0)){
          const from={x:Math.round(o.eventOrigin.x),y:Math.round(o.eventOrigin.y)};
          simulation.logEvent?.('environment','Purposeful object movement','Object moved at least 20 map units during deliberate manipulation. Incidental contact may also contribute to its displacement.',o,[...o.eventActors.values()].map(a=>simulation.eventParty(a,'Manipulating organism')),{objectId:o.id,from});
          o.nextObjectEvent=simulation.timer+15;
        }
        o.eventOrigin=null;o.eventActors=null;
      }
      if(Math.hypot(o.vx,o.vy)<.01){o.eventOrigin=null;o.eventActors=null;}
    }
  }
  avoidFood(a){
    for(const entry of this.foodGrid.query(a.position.x,a.position.y,a.size/2+18,this.avoidScratch||=[])){
      const p=entry.patch;if(p.amount<.5||p===a.foodTarget&&a instanceof Prey&&a.hungry&&a.behavior!=='Fleeing')continue;
      const dx=a.position.x-p.x,dy=a.position.y-p.y,range=this.foodContact(a,p)+9,d2=dx*dx+dy*dy;if(d2>=range*range)continue;const d=Math.sqrt(d2);
      if(d<range&&d>.001){
        const n=createVector(dx/d,dy/d),t=createVector(-n.y,n.x);
        if(t.dot(a.velocity)<0)t.mult(-1);
        a.applyForce(n.mult(.5*(1-d/range)).add(t.mult(.14)));
      }
    }
  }
  resolveFood(a){
    for(const entry of this.foodGrid.query(a.position.x,a.position.y,a.size/2+4,this.resolveScratch||=[])){
      const p=entry.patch;if(p.amount<.5)continue;
      let dx=a.position.x-p.x,dy=a.position.y-p.y;
      const r=this.foodContact(a,p),d2=dx*dx+dy*dy;if(d2>=r*r)continue;let d=Math.sqrt(d2);
      if(d<.001){dx=1;dy=0;d=1;}
      const nx=dx/d,ny=dy/d;
      this.safeCorrection(a,p.x+nx*(r+.05),p.y+ny*(r+.05));
      const dot=a.velocity.x*nx+a.velocity.y*ny;
      if(dot<0){a.velocity.x-=dot*nx;a.velocity.y-=dot*ny;}
    }
  }
  inspectAt(x,y){
    for(const o of this.objects)if(Math.hypot(x-o.x,y-o.y)<o.r+3)return ['MOVABLE OBJECT','Mass '+o.mass.toFixed(1)+' · Drag to move'];
    for(const p of this.food)if(Math.hypot(x-p.x,y-p.y)<7&&(p.amount>.5||p.phase==='Dormant'))return ['FOOD · '+(p.amount/p.capacity*100).toFixed(1)+'%',this.foodStatus(p)];
    for(const o of this.obstacles)if(Math.hypot(x-o.x,y-o.y)<o.r)return ['OBSTACLE','Permanent · Solid'];
    for(const w of this.walls)if(this.wallDistance({x,y},w).d<w.r+4)return ['WALL','Permanent · Blocks movement and vision'];
    return null;
  }
  display(){
    const dark=Config.theme.current==='dark';
    push();noStroke();
    fill(dark?'#303030':'#d4d4d4');
    for(const o of this.obstacles)ellipse(o.x,o.y,o.r*2);
    stroke(dark?'#555':'#b5b5b5');strokeWeight(6);for(const w of this.walls)line(w.x1,w.y1,w.x2,w.y2);noStroke();
    fill(dark?'#84745d':'#9e8d76');for(const o of this.objects)rect(o.x-o.r*.7,o.y-o.r*.7,o.r*1.4,o.r*1.4,2);
    for(const o of this.objects)if(o.held){noFill();stroke(dark?'#e0e0e0':'#121212');strokeWeight(1);rect(o.x-o.r-3,o.y-o.r-3,(o.r+3)*2,(o.r+3)*2,2);noStroke();}
    for(const p of this.food){if(p.amount<.5)continue;fill(p.phase==='Decaying'?(dark?'#80734a':'#a08b58'):(dark?'#788e47':'#859b50'));const r=this.foodRadius(p);quad(p.x,p.y-r,p.x+r,p.y,p.x,p.y+r,p.x-r,p.y);}
    pop();
  }
}