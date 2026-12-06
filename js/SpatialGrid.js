// Lightweight uniform spatial index; rebuilt at each simulation tick.
class SpatialGrid {
  constructor(cellSize = 100) { this.cellSize = cellSize; this.cells = new Map(); this.pool=[]; }
  key(x,y) { return x*67108864+y; }
  clear(){for(const b of this.cells.values()){b.length=0;this.pool.push(b);}this.cells.clear();}
  rebuild(agents,second=null){this.clear();for(const a of agents)this.insert(a);if(second)for(const a of second)this.insert(a);}
  insert(a) {const k=this.key(Math.floor(a.position.x/this.cellSize),Math.floor(a.position.y/this.cellSize));let b=this.cells.get(k);if(!b)this.cells.set(k,b=this.pool.pop()||[]);b.push(a);}
  query(x,y,r,out=[]) {
    out.length=0; const s = this.cellSize;
    const minX=Math.floor((x-r)/s),maxX=Math.floor((x+r)/s),minY=Math.floor((y-r)/s),maxY=Math.floor((y+r)/s);
    for(let i=minX;i<=maxX;i++)
      for(let j=minY;j<=maxY;j++) {
        const bucket=this.cells.get(this.key(i,j));
        if(bucket) for(const a of bucket) out.push(a);
      }
    return out;
  }
}