// Lightweight uniform spatial index; rebuilt at each simulation tick.
class SpatialGrid {
  constructor(cellSize = 100) { this.cellSize = cellSize; this.cells = new Map(); }
  key(x,y) { return x*67108864+y; }
  rebuild(agents) {
    this.cells.clear();
    for (const a of agents) {
      const k = this.key(Math.floor(a.position.x/this.cellSize),Math.floor(a.position.y/this.cellSize));
      if (!this.cells.has(k)) this.cells.set(k,[]);
      this.cells.get(k).push(a);
    }
  }
  insert(a) {const k=this.key(Math.floor(a.position.x/this.cellSize),Math.floor(a.position.y/this.cellSize));let b=this.cells.get(k);if(!b)this.cells.set(k,b=[]);b.push(a);}
  query(x,y,r) {
    const out = [], s = this.cellSize;
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)
      for(let j=Math.floor((y-r)/s);j<=Math.floor((y+r)/s);j++) {
        const bucket=this.cells.get(this.key(i,j));
        if(bucket) for(const a of bucket) out.push(a);
      }
    return out;
  }
}