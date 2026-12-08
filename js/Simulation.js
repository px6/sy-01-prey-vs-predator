class Simulation {
  constructor() {
    this.prey = [];
    this.predators = [];
    this.timer = 0;
    this.nextAgentId = 0;
    this.preyGrid = new SpatialGrid();
    this.bodyGrid = new SpatialGrid(24);
    this.predatorGrid = new SpatialGrid();
    this.accumulator = 0;
    this.peakTotal = 0;
    this.isPaused = false;
    this.state = 1; // 1 title 2 sim 3 end
    
    this.peakPrey = 0;
    this.peakPredator = 0;
    this.maxGenerations = 1;
    
    this.userSamples = {
        prey: 0,
        predator: 0
    };
    
    this.preyReproductionLocked = false;
    this.predatorReproductionLocked = false;
  }

  init() {
    this.state = 1;
    this.resetStats();
    
    this.initializeSamples();
  }

  start(experiment=null) {
    this.state = 2;
    if(typeof prepareWorldViewport==="function")prepareWorldViewport();
    this.reset(experiment);
  }

  initializeSamples() {
    
    if (typeof Config === 'undefined') {
        console.error("critical config undefined in initializesamples");
        return;
    }

    const samplesConfig = Config.interaction.maxSamples;
    
    if (!samplesConfig || !samplesConfig.prey || !samplesConfig.predator) {
        console.error("critical config structure incomplete", samplesConfig);
        return;
    }

    const pMin = samplesConfig.prey.min;
    const pMax = samplesConfig.prey.max;
    const predMin = samplesConfig.predator.min;
    const predMax = samplesConfig.predator.max;

    this.userSamples.prey = floor(random(pMin, pMax));
    this.userSamples.predator = floor(random(predMin, predMax));
    
    this.userSamples.prey = Math.max(0, this.userSamples.prey);
    this.userSamples.predator = Math.max(0, this.userSamples.predator);
    
    console.log("samples init", this.userSamples, "source config", samplesConfig);
  }

  reset(experiment=null) {
    this.observerTerminated=false;this.terminationReason=null;
    this.parameterChanges=[];
    if(typeof uiManager!=='undefined'&&uiManager){uiManager.armed=null;uiManager.syncInterventions?.();}
    this.experiment=experiment?{...experiment}:null;
    this.runSeed=this.experiment?.seed??Math.floor(Math.random()*4294967296);
    if(typeof randomSeed==='function')randomSeed(this.runSeed);
    if(this.experiment)this.nextAgentId=0;
    this.prey = [];
    this.predators = [];
    this.timer = 0;
    this.accumulator = 0;
    this.isPaused = false;
    this.resetStats();
    this.environment = new Environment(width,height);
    this.observationMap=new ObservationMap(width,height);
    this.communities=[];this.nextCommunityScan=0;this.nextCommunityId=0;
    if (typeof inspector !== "undefined" && inspector){inspector.selected=null;inspector.familyId=null;inspector.viewAgent=null;}
    
    this.preyReproductionLocked = false;
    this.predatorReproductionLocked = false;
    
    this.initializeSamples();

    
    if (typeof Config === 'undefined' || !Config.sim) {
        console.error("critical config.sim undefined in reset");
        return;
    }

    let preyStartConfig = Config.sim.prey.startCount;
    let preyCount = 0;
    
    if (typeof preyStartConfig === 'object') {
        preyCount = floor(random(preyStartConfig.min, preyStartConfig.max));
    } else {
        preyCount = parseInt(preyStartConfig);
    }
    
    let predStartConfig = Config.sim.predator.startCount;
    let predCount = 0;
    
    if (typeof predStartConfig === 'object') {
        predCount = floor(random(predStartConfig.min, predStartConfig.max));
    } else {
        predCount = parseInt(predStartConfig);
    }

    if(this.experiment){preyCount=this.experiment.prey;predCount=this.experiment.predators;}
    this.runSetup={seed:this.runSeed,width,height,preyRequested:preyCount,predatorsRequested:predCount,config:JSON.parse(JSON.stringify(Config.sim))};
    for (let i = 0; i < preyCount; i++) {
      this.addPrey(random(width), random(height), null, true);
    }
    for (let i = 0; i < predCount; i++) {
      this.addPredator(random(width), random(height), null, true);
    }
    
    if (typeof soundManager !== 'undefined') {
        soundManager.playTrack('soundtrack', true);
    }
    
    this.bodyGrid.rebuild(this.prey,this.predators);
    this.runSetup.preyActual=this.prey.length;this.runSetup.predatorsActual=this.predators.length;
    this.ecology.updatePressure(this,0);
    this.logEvent('system','Simulation started','Initial organisms and terrain generated.',null,[],{seed:this.runSeed,prey:this.prey.length,predators:this.predators.length,world:{width,height}});
    this.trackFirstExtinction('initial');
    this.observationMap.sample(this);
    this.ecology.sample(this);
    if(this.firstExtinction){this.end();return;}
    loop();
  }
  
  recordDeath(species,cause,agent=null){if(agent){this.observationMap?.death(agent);this.archiveGenealogy(agent,cause);if(cause==='observer')this.logEvent('observer','Organism removed','Observer removal.',agent.position,[this.eventParty(agent,'Removed')]);}this.mortality[species][cause]=(this.mortality[species][cause]||0)+1;if(agent?.bornInSimulation&&!agent.maturationRecorded&&agent.ageFraction<.25)this.ecology.juvenileDeaths[species]++;}

  eventParty(a,role='Participant'){
    if(!a)return null;
    return {id:a.agentId??a.id,name:a.name,species:a.species||(a instanceof Predator?'predator':'prey'),role,generation:a.generation};
  }
  logEvent(kind,title,detail='',position=null,parties=[],extra={}){
    this.events||=[];this.eventSequence=(this.eventSequence||0)+1;
    const point=position&&Number.isFinite(position.x)&&Number.isFinite(position.y)?{x:Math.round(position.x),y:Math.round(position.y)}:null;
    const entry={id:this.eventSequence,time:this.timer,kind,title,detail,position:point,parties:parties.filter(Boolean),...extra};
    this.events.push(entry);
    return entry;
  }
  resetStats() {
      this.events=[];this.eventSequence=0;this.observationMap=null;
      this.ecology=new Ecology();
      this.genealogy=new Map();
      this.mortality={prey:{},predator:{}};this.combat={attacks:0,resisted:0,defenseHits:0,defenseKills:0};
      this.peakTotal = 0;
      this.peakPrey = 0;
      this.peakPredator = 0;
      this.maxGenerations = 1;
      this.nextGenerationCheck=0;
      this.generationMilestones={prey:1,predator:1};
      this.extinctionState={prey:false,predator:false};
      this.firstExtinction=null;
  }

  update() {
    if(this.state!==2||this.isPaused)return;
    const step=1000/60;
    this.accumulator=Math.min(this.accumulator+Math.min(deltaTime,100),50);
    while(this.accumulator>=step&&this.state===2){this.accumulator-=step;this.tick();}
  }

  trackFirstExtinction(cause='natural'){
    if(this.firstExtinction)return;
    const species=[...(!this.prey.length?['prey']:[]),...(!this.predators.length?['predator']:[])];
    if(species.length)this.firstExtinction={time:this.timer,species,cause};
  }

  tick() {
    this.timer += 1/60;
    this.environment.update(1/60);
    this.ecology.updatePressure(this,1/60);
    this.peakTotal = Math.max(this.peakTotal,this.prey.length+this.predators.length);
    this.predatorGrid.rebuild(this.predators);
    this.preyGrid.rebuild(this.prey);

    this.bodyGrid.rebuild(this.prey,this.predators);
    if (this.prey.length > this.peakPrey) this.peakPrey = this.prey.length;
    if (this.predators.length > this.peakPredator) this.peakPredator = this.predators.length;

    for (let i = this.prey.length - 1; i >= 0; i--) {
      this.prey[i].update(this.prey, this.predators);
    }

    this.preyGrid.rebuild(this.prey);
    for (let i = this.predators.length - 1; i >= 0; i--) {
      this.predators[i].update(this.prey, this.predators);
    }

    this.resolveBodies();
    this.resolveHuntContacts();
    this.resolveGroupDefense();
    this.trackFirstExtinction();
    if(this.timer>=this.nextCommunityScan){this.updateCommunities();this.nextCommunityScan=this.timer+2;}
    this.observationMap?.sample(this);
    this.ecology.sample(this);
    if (this.prey.length === 0 || this.predators.length === 0) {
        this.end();
        return;
    }
    
    this.peakTotal = Math.max(this.peakTotal,this.prey.length+this.predators.length);
    if(this.timer>=(this.nextGenerationCheck||0)){this.checkGeneration();this.nextGenerationCheck=this.timer+.5;}
  }

  registerGenealogy(a,species){
    const parents=(a.dna.parentIds||[]).slice();
    const record={id:a.agentId,name:a.name,species,sex:a.sex,generation:a.generation,born:a.birthTime,entered:this.timer,parents,children:[],mutations:a.dna.mutations||0,mutationDetails:(a.dna.mutationDetails||[]).map(m=>({...m})),lineage:a.lineage,death:null,cause:null,agent:a};
    this.genealogy.set(record.id,record);
    for(const id of parents){const p=this.genealogy.get(id);if(p&&!p.children.includes(record.id))p.children.push(record.id);}
  }
  archiveGenealogy(a,cause=null){
    const r=this.genealogy?.get(a.agentId);if(!r)return;
    r.death=this.timer;r.cause=cause||r.cause||'Unknown';r.agent=null;
    r.age=Math.max(0,this.timer-a.birthTime-(a.agingDelay||0));r.defenseVictories=a.defenseVictories||0;r.specialization=a.specialization||null;r.skills={...a.skills};
    r.traits=Object.fromEntries(['speed','size','sense','curiosity','boldness','sociability','efficiency','longevity','pigment','strength'].map(k=>[k,a.dna[k]]));
  }
  familyTree(id){
    const r=this.genealogy?.get(id);if(!r)return null;
    const get=ids=>ids.map(id=>this.genealogy.get(id)).filter(Boolean);
    return {record:r,parents:get(r.parents),children:get(r.children),grandparents:get([...new Set(get(r.parents).flatMap(p=>p.parents))])};
  }
  exportGenealogy(){return [...this.genealogy.values()].map(({agent,...r})=>({...r,parents:r.parents.slice(),children:r.children.slice(),mutationDetails:r.mutationDetails?.map(m=>({...m})),traits:r.traits?{...r.traits}:undefined}));}
  static experimentSettings(seed,prey,predators){
    const values=[seed,prey,predators].map(Number);
    if(!values.every(Number.isSafeInteger)||values[0]<0||values[0]>4294967295||values[1]<0||values[1]>Config.sim.prey.reproduction.cap||values[2]<0||values[2]>Config.sim.predator.populationCap||values[1]+values[2]===0)throw Error('Invalid seed or population');
    return {seed:values[0],prey:values[1],predators:values[2]};
  }
  exportResearch(){
    return {schema:1,version:Config.version,events:this.events.map(e=>({...e})),setup:JSON.parse(JSON.stringify(this.runSetup||{})),time:this.timer,firstExtinction:this.firstExtinction,reproductionDiagnostics:JSON.parse(JSON.stringify(this.ecology.reproductionDiagnostics||{})),final:{prey:this.prey.length,predators:this.predators.length},config:JSON.parse(JSON.stringify(Config.sim)),births:{...this.ecology.births},matured:{...this.ecology.matured},juvenileDeaths:{...this.ecology.juvenileDeaths},mortality:JSON.parse(JSON.stringify(this.mortality)),introductions:{...this.ecology.introductions},history:this.ecology.reportHistory.map(r=>({...r})),genetics:JSON.parse(JSON.stringify(this.ecology.geneticHistory)),genealogy:this.exportGenealogy(),agents:[...this.prey,...this.predators].map(a=>({id:a.agentId,name:a.name,species:a instanceof Prey?'prey':'predator',sex:a.sex,generation:a.generation,x:a.position.x,y:a.position.y,stage:a.lifeStage,behavior:a.behavior,specialization:a.specialization||null,skills:{...a.skills},community:a.communityId??null,...Object.fromEntries(BiologicalState.fields.map(k=>[k,a[k]??null]))}))};
  }
  static researchCSV(data,format){
    const escape=v=>{if(v===null||v===undefined)return '';const s=typeof v==='object'?JSON.stringify(v):String(v);return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    let rows,fields;
    if(format==='history'){
      rows=data.history;fields=['t','p','h','food','gen','birthP','birthH','matureP','matureH','juvenileDeathP','juvenileDeathH','kills','deathH','K','referenceP','referenceH'];
    }else if(format==='genetics'){
      fields=['t','species','population','diversity','regionalDivergence','clusters','traits'];rows=data.genetics.flatMap(r=>['prey','predators'].map(species=>({t:r.t,species,...r[species],clusters:r[species].clusters.length})));
    }else if(format==='genealogy'){
      rows=data.genealogy;fields=['id','name','species','sex','generation','born','entered','parents','children','mutations','lineage','death','cause','age','traits'];
    }else if(format==='agents'){
      rows=data.agents;fields=['id','name','species','sex','generation','x','y','stage','behavior','specialization','skills','community',...BiologicalState.fields];
    }else throw Error('Unknown export format');
    return [fields.join(','),...rows.map(r=>fields.map(k=>escape(r[k])).join(','))].join('\r\n')+'\r\n';
  }
  exportBiologicalState(){return BiologicalState.capture(this.prey,this.predators);}

  updateCommunities(){
    // mutual bonds only. this is just for observation
    const groups=[],usedIds=new Set();
    for(const [species,list] of [['prey',this.prey],['predator',this.predators]]){
      const living=new Set(list.filter(a=>!a.removed)),seen=new Set();
      for(const a of living){
        if(seen.has(a))continue;
        const members=[a];seen.add(a);
        for(let i=0;i<members.length;i++){
          const current=members[i];
          for(const b of current.bonds.values()){
            const peer=b.agent;
            if(living.has(peer)&&!seen.has(peer)&&current.hasBond(peer)&&Math.hypot(current.position.x-peer.position.x,current.position.y-peer.position.y)<130){
              seen.add(peer);members.push(peer);
            }
          }
        }
        if(members.length<2){a.communityId=null;a.communitySize=1;continue;}
        const counts=new Map();
        for(const m of members)if(m.communityId&&!usedIds.has(m.communityId))counts.set(m.communityId,(counts.get(m.communityId)||0)+1);
        const id=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]||++this.nextCommunityId;
        usedIds.add(id);
        let x=0,y=0;
        for(const m of members){m.communityId=id;m.communitySize=members.length;x+=m.position.x;y+=m.position.y;}
        groups.push({id,species,size:members.length,x:x/members.length,y:y/members.length});
      }
    }
    this.communities=groups;
  }
  checkGeneration() {
    for(const [key,list,reward] of [['prey',this.prey,3],['predator',this.predators,2]]){
      const extinct=list.length===0;
      if(extinct!==this.extinctionState[key]){
        this.extinctionState[key]=extinct;
        if(extinct)uiManager.showWarning(key.toUpperCase()+' EXTINCT · '+this.userSamples[key]+' SAMPLES LEFT');
      }
      if(!list.length)continue;
      const next=this.generationMilestones[key]+1;
      if(list.filter(a=>a.generation>=next).length>list.length/2){
        this.generationMilestones[key]=next;
        this.userSamples[key]+=reward;
        uiManager.showWarning('GENERATION '+next+' · +'+reward+' '+key.toUpperCase()+' SAMPLES');
      }
      for(const a of list)this.maxGenerations=Math.max(this.maxGenerations,a.generation);
    }
  }

  end() {
      if(this.state!==2)return;
      this.state = 3;
      this.terminationReason=this.observerTerminated?'observer':'natural';
      this.logEvent('system','Simulation ended',this.terminationReason==='observer'?'Observer termination.':'First species extinction.',null,[],{extinction:this.firstExtinction,prey:this.prey.length,predators:this.predators.length});
      this.ecology.sample(this,true);
      
      if (typeof soundManager !== 'undefined') {
          soundManager.playTrack('outro');
      }

      const formatTime = (s) => {
          const m = Math.floor(s / 60);
          const sec = Math.floor(s % 60);
          return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
      };

      if (typeof uiManager !== 'undefined') {
          uiManager.showCinematicEnd({
              time: formatTime(this.timer),
              peak: this.peakTotal,
              generations: this.maxGenerations
          });
      }
  }

  removeAllAgents(){
    if(this.state!==2)return 0;
    let count=0;
    for(const [species,agents] of [['prey',this.prey],['predator',this.predators]]){
      for(const agent of agents){
        this.recordDeath(species,'observer',agent);
        LifeCycle.release(agent);agent.removed=true;agent.deathTime=this.timer;count++;
      }
      agents.length=0;
    }
    this.bodyGrid.rebuild(this.prey,this.predators);
    this.preyGrid.rebuild(this.prey);this.predatorGrid.rebuild(this.predators);
    if(count){this.trackFirstExtinction('observer');this.observerTerminated=true;this.end();}
    return count;
  }

  removeSpecificAgent(agent){
    if(this.state!==2||!agent||agent.removed)return 0;
    const list=this.prey.includes(agent)?this.prey:this.predators.includes(agent)?this.predators:null;
    if(!list)return 0;
    this.recordDeath(list===this.prey?'prey':'predator','observer',agent);
    LifeCycle.release(agent);agent.removed=true;agent.deathTime=this.timer;
    list.splice(list.indexOf(agent),1);
    this.bodyGrid.rebuild(this.prey,this.predators);
    this.preyGrid.rebuild(this.prey);this.predatorGrid.rebuild(this.predators);
    this.trackFirstExtinction('observer');soundManager.playKill();
    if(this.state===2&&(!this.prey.length||!this.predators.length)){this.observerTerminated=true;this.end();}
    return 1;
  }

  removeRandomAgent() {
      // 50/50 prey or pred
      let targetList = null;
      if (this.prey.length > 0 && this.predators.length > 0) {
          targetList = random() < 0.5 ? this.prey : this.predators;
      } else if (this.prey.length > 0) {
          targetList = this.prey;
      } else if (this.predators.length > 0) {
          targetList = this.predators;
      }

      if (targetList && targetList.length > 0) {
          const index = floor(random(targetList.length));
          this.recordDeath(targetList===this.prey?'prey':'predator','observer',targetList[index]);
          LifeCycle.release(targetList[index]);targetList[index].removed=true;targetList[index].deathTime=this.timer;
          targetList.splice(index, 1);
          this.trackFirstExtinction('observer');
          soundManager.playKill();
          if(this.state===2&&(this.prey.length===0||this.predators.length===0)){this.observerTerminated=true;this.end();}
      }
  }

  display() {
    if (this.state === 1) return;
    
    this.environment?.display();
    // batch paths instead of calling p5 for every organism
    if(typeof drawingContext==='undefined'){for(const p of this.prey)p.display();for(const p of this.predators)p.display();return;}
    const ctx=drawingContext,t=this.timer;
    if(this.state===2)this.observationMap?.draw(ctx,this.observationMode);
    this.agentFrame||=new AgentFrame();
    this.agentFrame.capture(this.prey,this.predators,t);
    ctx.save();
    this.agentFrame.draw2D(ctx);
    // meal stays at the capture-facing edge
    // remove bites of mass. dont fade it or leave it trailing behind
    for(const p of this.predators){
      const m=p.mealVisual;if(!m||t>=m.end)continue;
      const u=Math.max(0,Math.min(.999,(t-m.start)/(m.end-m.start)));
      const bite=Math.floor(u*4),remaining=[1,.77,.53,.28][bite];
      const r=m.size*.5*Math.sqrt(remaining);
      const chew=Math.sin(t*23),jitter=Math.sin(t*49)*(1-u)*.45;
      const distance=p.size*.5+r-.3+chew*.35;
      const nx=Math.cos(m.angle),ny=Math.sin(m.angle);
      const x=p.position.x+nx*distance-ny*jitter,y=p.position.y+ny*distance+nx*jitter;
      ctx.fillStyle=m.color;ctx.beginPath();
      ctx.ellipse(x,y,r*(1+.09*chew),r*(1-.07*chew),m.angle,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    this.drawObservation(ctx);
    if(this.state===2)this.observationMap?.drawAgents(ctx,this,this.observationMode);
  }

  static observationModes=['none','communities','specializations','family','genetics','territories','density','condition','mortality','activity'];
  observationItems(mode,selected=null){
    if(!['communities','specializations','family','genetics'].includes(mode))return [];
    const items=[],palette=['#467aab','#ad7049','#578e76','#9b6aa2','#a49a47','#65949e','#b16c82','#777f98'];
    const roles={Defender:['D',0],Explorer:['E',1],Guardian:['G',2],Gatherer:['F',3],Hunter:['H',4],Scout:['S',5],Builder:['B',6]};
    const tree=mode==='family'&&selected?this.familyTree(selected.agentId):null;
    const relatives=new Map();
    if(tree){for(const r of tree.grandparents)relatives.set(r.id,'GP');for(const r of tree.parents)relatives.set(r.id,'P');for(const r of tree.children)relatives.set(r.id,'C');relatives.set(tree.record.id,'SELF');}
    for(const [species,list] of [['prey',this.prey],['predator',this.predators]])for(const a of list){
      if(a.removed)continue;
      let label,color;
      if(mode==='communities'&&a.communityId){label=(species==='prey'?'H':'P')+a.communityId;color=palette[(a.communityId-1)%palette.length];}
      if(mode==='specializations'){const role=roles[a.specialization];if(role){label=role[0];color=palette[role[1]];}}
      if(mode==='family'&&relatives.has(a.agentId)){label=relatives.get(a.agentId);color=palette[label==='SELF'?0:label==='C'?2:1];}
      if(mode==='genetics'){const id=this.ecology.clusterAssignments?.[species]?.[a.agentId];if(id){label=(species==='prey'?'G':'g')+id;color=palette[(id-1+(species==='predator'?4:0))%palette.length];}}
      if(label)items.push({agent:a,label,color});
    }
    return items;
  }
  drawObservation(ctx){
    const mode=this.observationMode||'none';if(mode==='none'||this.state!==2)return;
    const selected=typeof inspector!=='undefined'?inspector.selected:null;
    const items=this.observationItems(mode,selected);
    ctx.save();ctx.lineWidth=1;ctx.font='9px Arial';ctx.textAlign='center';ctx.textBaseline='bottom';
    if(mode==='family'&&selected&&!selected.removed){ctx.strokeStyle=Config.theme[Config.theme.current].text;ctx.globalAlpha=.22;ctx.setLineDash([3,5]);ctx.beginPath();for(const item of items){if(item.agent===selected)continue;ctx.moveTo(selected.position.x,selected.position.y);ctx.lineTo(item.agent.position.x,item.agent.position.y);}ctx.stroke();ctx.setLineDash([]);}
    for(const {agent:a,label,color} of items){const x=a.position.x,y=a.position.y,r=a.size/2+3;ctx.strokeStyle=color;ctx.globalAlpha=.75;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.fillStyle=Config.theme[Config.theme.current].text;ctx.globalAlpha=.9;const ly=y-r-2;ctx.textBaseline=ly<9?'top':'bottom';ctx.fillText(label,x,ly<9?y+r+2:ly);}
    ctx.restore();
  }

  resolveGroupDefense(){
    const t=this.timer,env=this.environment;
    for(const a of this.prey){
      const p=a.defenseTarget;
      if(a.behavior!=='Defending'||!a.defenseEligible()||!p||p.removed||t<(a.nextDefenseHit||0))continue;
      const reach=(a.size+p.size)*.5+3;
      if((a.position.x-p.position.x)**2+(a.position.y-p.position.y)**2>reach*reach||env.blocked(a.position,p.position))continue;
      // check strength again at contact. no ranged damage or solo kill
      let allies=0;
      for(const b of this.preyGrid.query(p.position.x,p.position.y,65))if(b.defenseTarget===p&&b.defenseEligible()&&Math.hypot(b.position.x-p.position.x,b.position.y-p.position.y)<=65&&!env.blocked(b.position,p.position))allies++;
      if(allies<3)continue;
      a.nextDefenseHit=t+.8;a.energy-=2;a.stamina=Math.max(0,a.stamina-.22);
      const damage=(3+4*a.defenseCourage())*a.vitality*a.defenseStrength();p.health-=damage;p.lastInjury=t;p.learnDefense(a,damage);
      p.defenders.set(a.agentId,t);this.combat.defenseHits++;
      a.defenseHits=(a.defenseHits||0)+1;a.defenseExperience=Math.min(10,(a.defenseExperience||0)+a.dna.learningRate);
      if(p.health<=0){
        const contributors=[...p.defenders.entries()].filter(([,at])=>t-at<12).map(([id])=>id);
        const participants=contributors.length;
        for(const id of contributors){const survivor=this.genealogy.get(id)?.agent;if(survivor&&!survivor.removed){survivor.defenseVictories=(survivor.defenseVictories||0)+1;survivor.rewardSkill('Defender',1.5);survivor.remember(p.position.x,p.position.y,'danger');}}

        this.recordDeath('predator','defense',p);p.die(this.predators);this.combat.defenseKills++;
        uiManager.showWarning('PREY GROUP OVERPOWERED A PREDATOR',{kind:'defense',species:'prey',amount:participants,position:p.position,parties:[this.eventParty(p,'Defeated predator'),...contributors.map(id=>this.eventParty(this.genealogy.get(id)?.agent||this.genealogy.get(id),'Defender'))]});
      }
    }
  }
  resolveHuntContacts(){
    for(const p of this.predators){
      const a=p.huntTarget;if(!a||a.removed||p.removed||p.behavior!=='Hunting'||this.timer<(p.nextAttack||0))continue;
      const dx=a.position.x-p.position.x,dy=a.position.y-p.position.y,reach=(a.size+p.size)/2+4;
      if(dx*dx+dy*dy<=reach*reach&&!this.environment.blocked(p.position,a.position)){
        const index=this.prey.indexOf(a);if(index>=0)p.attack(this.prey,index);
      }
    }
  }

  separateBody(a){
    let fx=0,fy=0;
    for(const b of this.bodyGrid.query(a.position.x,a.position.y,26,this.separationScratch||=([]))){
      if(a===b||b.removed)continue;
      const dx=a.position.x-b.position.x,dy=a.position.y-b.position.y,d2=dx*dx+dy*dy;
      const range=(a.size+b.size)*.5+3;
      if(d2>=range*range||d2<1e-8)continue;
      const d=Math.sqrt(d2),f=.28*(1-d/range);
      fx+=dx/d*f;fy+=dy/d*f;
    }
    a.applyForce(createVector(fx,fy).limit(.35));
  }

  bodyPositionFree(a,x,y,swept=false){
    const r=a.size/2,p={x,y},env=this.environment;
    if(x<r||y<r||x>env.w-r||y>env.h-r||env.solidAt(p,r)||(swept&&env.wallSweep(a.position,p,r)))return false;
    if(env.objects.some(o=>(x-o.x)**2+(y-o.y)**2<(r+o.r)**2))return false;
    for(const entry of env.foodGrid.query(x,y,r+3,this.bodyFoodScratch||=[])){
      const f=entry.patch;if(f.amount>.5&&(x-f.x)**2+(y-f.y)**2<(r+env.foodRadius(f))**2)return false;
    }
    return true;
  }

  resolveBodies(){
    const agents=this.bodyAgentsScratch||=[];agents.length=0;for(const a of this.prey)agents.push(a);for(const a of this.predators)agents.push(a);
    // resolve crowded contacts locally, no all-pairs scan
    for(let pass=0;pass<4;pass++){
      this.bodyGrid.rebuild(agents);
      let changed=0;
      for(const a of agents){
        for(const b of this.bodyGrid.query(a.position.x,a.position.y,26,this.contactScratch||=[])){
          if(b.agentId<=a.agentId||b.removed)continue;
          let dx=b.position.x-a.position.x,dy=b.position.y-a.position.y;
          const min=(a.size+b.size)*.5+.25,d2=dx*dx+dy*dy;
          if(d2>=min*min)continue;
          let d=Math.sqrt(d2);
          if(d<1e-8){const angle=(a.agentId*.61803398875+b.agentId*.381966)*Math.PI*2;dx=Math.cos(angle);dy=Math.sin(angle);d=1; }
          const nx=dx/d,ny=dy/d,actual=Math.sqrt(d2),push=min-actual+.01;
          const ax=a.position.x,ay=a.position.y,bx=b.position.x,by=b.position.y;
          const moveA=this.bodyPositionFree(a,ax-nx*push/2,ay-ny*push/2,true);
          const moveB=this.bodyPositionFree(b,bx+nx*push/2,by+ny*push/2,true);
          if(moveA&&moveB){a.position.x-=nx*push/2;a.position.y-=ny*push/2;b.position.x+=nx*push/2;b.position.y+=ny*push/2;changed++;}
          else if(moveA&&this.bodyPositionFree(a,ax-nx*push,ay-ny*push,true)){a.position.x-=nx*push;a.position.y-=ny*push;changed++;}
          else if(moveB&&this.bodyPositionFree(b,bx+nx*push,by+ny*push,true)){b.position.x+=nx*push;b.position.y+=ny*push;changed++;}
          // remove approaching normal velocity only, keep sliding
          const closing=(a.velocity.x-b.velocity.x)*nx+(a.velocity.y-b.velocity.y)*ny;
          if(closing>0){const impulse=closing*.5;a.velocity.x-=nx*impulse;a.velocity.y-=ny*impulse;b.velocity.x+=nx*impulse;b.velocity.y+=ny*impulse;}
        }
      }
      if(!changed)break;
    }
  }

  placeBody(a,x,y){
    const r=a.size/2,env=this.environment;
    const free=(px,py)=>this.bodyPositionFree(a,px,py)&&!this.prey.some(b=>(px-b.position.x)**2+(py-b.position.y)**2<(r+b.size/2+1)**2)&&!this.predators.some(b=>(px-b.position.x)**2+(py-b.position.y)**2<(r+b.size/2+1)**2);
    for(let i=0;i<48;i++){
      const radius=i===0?0:4+Math.sqrt(i)*6,angle=i*2.399963;
      const px=Math.max(r,Math.min(env.w-r,x+Math.cos(angle)*radius)),py=Math.max(r,Math.min(env.h-r,y+Math.sin(angle)*radius));
      if(free(px,py)){a.position.x=px;a.position.y=py;return true;}
    }
    return false;
  }

  observerBatch(species,quantity,point=null){
    if(this.state!==2||!['prey','predator','remove'].includes(species)||![1,5,10].includes(quantity))return 0;
    if(point&&(!Number.isFinite(point.x)||!Number.isFinite(point.y)))return 0;
    let count=0;
    for(let i=0;i<quantity&&this.state===2;i++){
      if(species==='remove'){if(!this.prey.length&&!this.predators.length)break;this.removeRandomAgent();count++;continue;}
      if(this.userSamples[species]<=0)break;
      const x=point?point.x:random(8,Math.max(8,this.environment.w-8)),y=point?point.y:random(8,Math.max(8,this.environment.h-8));
      const agent=species==='prey'?this.addPrey(x,y):this.addPredator(x,y);
      if(!agent)break;count++;
    }
    this.bodyGrid.rebuild(this.prey,this.predators);
    if(this.state===2)this.checkGeneration();
    return count;
  }

  addPrey(x, y, dna = null, ignoreSamples = false) {
    if(this.prey.length >= Config.sim.prey.reproduction.cap) return;
    if (!dna && !ignoreSamples) {
        if (this.state === 2 && this.userSamples.prey <= 0) {
            uiManager.showWarning("OUT OF PREY SAMPLES");
            return;
        }
    }

    // null lets the constructor generate the dna
    const p = new Prey(x, y, dna);
    if(!this.placeBody(p,x,y)){if(!dna&&!ignoreSamples)uiManager.showWarning('NO SPACE TO INTRODUCE PREY');return;}
    if(!dna&&!ignoreSamples&&this.state===2)this.userSamples.prey--;
    
    // sync gen for user samples
    if (!dna) {
        p.generation = 1;
    }
    
    this.prey.push(p);this.registerGenealogy(p,'prey');
    this.maxGenerations=Math.max(this.maxGenerations,p.generation);this.peakTotal=Math.max(this.peakTotal,this.prey.length+this.predators.length);
    if(dna)this.ecology.births.prey++;else if(!ignoreSamples){this.ecology.introductions.prey++;this.logEvent('observer','Prey introduced','Observer used a prey sample.',p.position,[this.eventParty(p,'Introduced')]);}
    return p;
  }

  addPredator(x, y, dna = null, ignoreSamples = false) {
    if(this.predators.length >= Config.sim.predator.populationCap) return;
    if (!dna && !ignoreSamples) {
        if (this.state === 2 && this.userSamples.predator <= 0) {
            uiManager.showWarning("OUT OF PREDATOR SAMPLES");
            return;
        }
    }

    // dont pass partial dna here
    const p = new Predator(x, y, dna);
    if(!this.placeBody(p,x,y)){if(!dna&&!ignoreSamples)uiManager.showWarning('NO SPACE TO INTRODUCE PREDATOR');return;}
    if(!dna&&!ignoreSamples&&this.state===2)this.userSamples.predator--;
    
    if (!dna) {
        p.generation = 1;
    }
    
    this.predators.push(p);this.registerGenealogy(p,'predator');
    this.maxGenerations=Math.max(this.maxGenerations,p.generation);this.peakTotal=Math.max(this.peakTotal,this.prey.length+this.predators.length);
    if(dna)this.ecology.births.predator++;else if(!ignoreSamples){this.ecology.introductions.predator++;this.logEvent('observer','Predator introduced','Observer used a predator sample.',p.position,[this.eventParty(p,'Introduced')]);}
    return p;
  }

  togglePause() {
    if (this.state !== 2) return;

    this.isPaused = !this.isPaused;
    this.accumulator=0;
    
    if (this.isPaused) {
        noLoop();
        soundManager.pause();
    } else {
        loop();
        soundManager.resume();
    }
  }
  
  updateConfig(key, value) {
      value = parseFloat(value);
      if(this.state===2&&['preyInterval','predHunt','attackDamage','predSprint','foodGrowth','foodDecay','mutation'].includes(key)&&Number.isFinite(value))this.parameterChanges?.push({time:this.timer,key,value});
      switch(key) {
          case 'preyInterval':
              Config.sim.prey.reproduction.interval=value+Config.sim.prey.reproduction.chance*400;
              break;
          case 'predHunt':
              Config.sim.predator.breedingInterval=value;
              break;
          case 'attackDamage':
              Config.sim.predator.attackDamage=value;
              break;
          case 'predSprint':
              Config.sim.predator.burstSpeedMultiplier=value;
              break;
          case 'foodGrowth':
              Config.sim.foodGrowthMultiplier=value;
              break;
          case 'foodDecay':
              Config.sim.foodDecayMultiplier=value;
              break;
          case 'mutation':
              Config.sim.mutationRate=value/100;
              break;
          case 'musicVol':
              Config.audio.musicVolume = value / 100;
              if (soundManager) soundManager.setMusicVolume(Config.audio.musicVolume);
              break;
          case 'sfxVol':
              Config.audio.sfxVolume = value / 100;
              if (soundManager) {
                  const sfxVol = Config.audio.sfxVolume;
                  if (soundManager.spawnSounds) {
                      soundManager.spawnSounds.forEach(s => soundManager.setGain(s, sfxVol * (Config.audio.spawnVolumeBoost || 1.0)));
                  }
                  soundManager.setGain(soundManager.tapSound, sfxVol * (Config.audio.tapVolumeBoost || 1.0));
                  soundManager.setGain(soundManager.clickSound, sfxVol * (Config.audio.clickVolumeBoost || 1.0));
                  soundManager.setGain(soundManager.killSound, sfxVol * (Config.audio.killVolumeBoost || 1.0));
                  soundManager.setGain(soundManager.despawnSound, sfxVol * (Config.audio.despawnVolumeBoost || 1.0));
                  soundManager.setGain(soundManager.glitchSound, sfxVol * (Config.audio.glitchVolumeBoost || 1.0));
                  
                  if (soundManager.nomnomSounds) {
                      soundManager.nomnomSounds.forEach(s => soundManager.setGain(s, sfxVol * (Config.audio.nomnomVolumeBoost || 1.0)));
                  }
              }
              break;
      }
  }
}