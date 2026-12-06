// Observational model: does not modify any agent or population.
class Ecology {
  constructor(){this.history=[];this.births={prey:0,predator:0};this.introductions={prey:0,predator:0};this.next=0;this.reference=null;}
  sample(s){
    if(s.timer+1e-8<this.next)return;
    const p=s.prey.length,h=s.predators.length,food=s.environment.food;
    const biomass=food.reduce((n,f)=>n+f.amount,0),capacity=food.reduce((n,f)=>n+f.capacity,0);
    const K=Math.max(1,Math.min(Config.sim.prey.reproduction.cap,food.length*1.5));
    const previous=this.history.at(-1),dt=previous?s.timer-previous.t:0;
    if(!this.reference)this.reference={p,h};
    // Illustrative logistic LV reference parameters, not fitted estimates.
    const alpha=.045,beta=.002,delta=.00065,gamma=.035;
    for(let i=0;i<Math.ceil(dt*10);i++){
      const step=dt/Math.ceil(dt*10),x=this.reference.p,y=this.reference.h;
      this.reference.p=Math.max(0,x+step*(alpha*x*(1-x/K)-beta*x*y));
      this.reference.h=Math.max(0,y+step*(delta*x*y-gamma*y));
    }
    const row={t:s.timer,p,h,food:capacity?biomass/capacity:0,K,referenceP:this.reference.p,referenceH:this.reference.h,birthP:this.births.prey,birthH:this.births.predator,kills:s.mortality.prey.predation||0,deathH:Object.values(s.mortality.predator).reduce((a,b)=>a+b,0)};
    this.history.push(row);if(this.history.length>600)this.history.shift();this.next=s.timer+1;
  }
}
