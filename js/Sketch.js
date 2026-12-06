let uiManager;
let inspector;
let soundManager;
let simulation;
let configData;

// global error handler for debugging on screen
window.onerror = function(msg, url, line, col, error) {
   const errorDiv = document.createElement('div');
   errorDiv.style.cssText = 'position:fixed; top:0; left:0; width:100%; background:rgba(0,0,0,0.8); color:#ff5555; padding:20px; z-index:10000; font-family:monospace; white-space:pre-wrap;';
   errorDiv.innerHTML = `RUNTIME ERROR:\n${msg}\n\nLocation: ${url}:${line}:${col}\n\nStack:\n${error ? error.stack : 'N/A'}`;
   document.body.appendChild(errorDiv);
   console.error('global error', msg, error);
   return false;
};

function setup() {
  console.log('setup started');
  
  // create canvas first
  pixelDensity(1);
  const surface=createCanvas(windowWidth, windowHeight);
  surface.elt.id='sy-world';
  installTouchControls(surface.elt);

  // initialize managers
  uiManager = new UIManager();
  // soundmanager is initialized in preload
  simulation = new Simulation();
  
  // expose for debugging
  window.simulation = simulation; 
  window.soundManager = soundManager;
  
  // config loaded via config.js
  console.log('config loaded');

  // load sounds with error handling
  try {
      // soundmanager.preload() called in preload()
      soundManager.setup();
  } catch (e) {
      console.error('soundmanager init failed', e);
  }

  // initialize simulation
  simulation.init();
  uiManager.setup();
  inspector = new AgentInspector();
  uiManager.createOnboarding();
  
  // disable context menu
  document.oncontextmenu = () => false;
  
  console.log('setup complete');
}

function preload() {
    // config is js file no need to loadjson
    
    // initialize and preload sounds
    soundManager = new SoundManager();
    soundManager.preload();
}

function draw() {
  // apply theme background
  let theme = Config.theme[Config.theme.current];
  background(theme.background);

  if (simulation.state === 1) {
    // Onboarding is rendered as a responsive DOM overlay.
  } else {
      if (simulation) {
          if(objectDrag&&(objectDrag.env!==simulation.environment||simulation.state!==2))finishObjectDrag();
          simulation.update();
          simulation.display();
          inspector.render();
          if(objectDrag){const canvas=objectDrag.canvas;canvas.style.cursor='grabbing';if(objectTooltip)objectTooltip.style.display='none';}
          else updateObjectTooltip();
      }
      
      if (uiManager && simulation) {
          uiManager.update(simulation.prey.length, simulation.predators.length, simulation.timer);
      }
      
      if (soundManager) {
          soundManager.update();
      }
  }
}

function keyPressed(event){
  if(event?.key==='Escape'&&uiManager?.armed){uiManager.armed=null;uiManager.syncInterventions();return false;}
}
let touchSelection=null;
let objectDrag=null;
function finishObjectDrag(){
  if(!objectDrag)return;const d=objectDrag;objectDrag=null;d.env.endObjectDrag(d.object);
  if(d.canvas)d.canvas.style.cursor='';if(simulation?.isPaused)redraw();
}
window.addEventListener('blur',finishObjectDrag);
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishObjectDrag();});
function mapPointer(canvas,e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function mobileControls(){return window.matchMedia('(any-pointer:coarse),(max-width:700px)').matches;}
function installTouchControls(canvas){
  canvas.addEventListener('pointerdown',e=>{
    if(e.isPrimary===false||e.button>0||simulation?.state!==2||document.getElementById('sy-restart-confirm')||document.getElementById('about-overlay')?.classList.contains('visible'))return;
    if(objectDrag)return;
    const env=simulation.environment,p=mapPointer(canvas,e),o=env.pickObject?.(p.x,p.y,e.pointerType==='touch'?10:4);
    if(o&&env.beginObjectDrag(o)){
      e.preventDefault();touchSelection=null;objectDrag={id:e.pointerId,env,object:o,canvas,dx:o.x-p.x,dy:o.y-p.y};canvas.setPointerCapture?.(e.pointerId);if(canvas.style)canvas.style.cursor='grabbing';try{soundManager.playClick();}catch(err){console.warn(err);}if(simulation.isPaused)redraw();return;
    }
    e.preventDefault();
    if(e.isPrimary===false||e.button>0||simulation?.state!==2)return;
    const r=canvas.getBoundingClientRect();touchSelection={id:e.pointerId,x:e.clientX,y:e.clientY,environment:simulation.environment,armed:uiManager.armed,candidate:!uiManager.armed&&inspector.active()?inspector.pick(p.x,p.y):null};
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(objectDrag){const d=objectDrag;if(d.id!==e.pointerId)return;if(d.env!==simulation.environment||simulation.state!==2||document.getElementById('sy-restart-confirm')){finishObjectDrag();return;}e.preventDefault();const p=mapPointer(canvas,e);d.env.dragObject(d.object,p.x+d.dx,p.y+d.dy,[...simulation.prey,...simulation.predators]);if(simulation.isPaused)redraw();return;}
    if(e.pointerType==='mouse'&&canvas.style&&!uiManager?.armed){const p=mapPointer(canvas,e);canvas.style.cursor=simulation?.state===2&&simulation.environment.pickObject?.(p.x,p.y)?'grab':'';}
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(objectDrag&&(!e||e.pointerId===objectDrag.id))finishObjectDrag();touchSelection=null;});
  canvas.addEventListener('pointerup',e=>{
    if(objectDrag){if(e.pointerId===objectDrag.id){e.preventDefault();finishObjectDrag();}return;}
    e.preventDefault();
    const p=touchSelection;touchSelection=null;
    if(!p||p.id!==e.pointerId||p.environment!==simulation?.environment||simulation.state!==2||Math.hypot(e.clientX-p.x,e.clientY-p.y)>16)return;
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*width/r.width,y=(e.clientY-r.top)*height/r.height;
    if(p.armed){if(uiManager.armed===p.armed)uiManager.intervene(p.armed,{x,y});return;}
    if(uiManager.armed)return;
    if(inspector.active()){inspector.select(x,y,p.candidate&&!p.candidate.removed?p.candidate:inspector.pick(x,y));if(simulation.isPaused)redraw();}
  });
}

let objectTooltip;
function updateObjectTooltip(){
  if(!objectTooltip){
    objectTooltip=document.createElement('div');
    objectTooltip.style.cssText='position:fixed;z-index:95;pointer-events:none;display:none;padding:6px 9px;border:1px solid #8886;font:10px Helvetica,Arial,sans-serif;line-height:1.5;';
    document.body.appendChild(objectTooltip);
  }
  const canvas=document.getElementById('sy-world'),r=canvas?.getBoundingClientRect();
  const x=(r?.left||0)+mouseX,y=(r?.top||0)+mouseY;
  const overCanvas=document.elementFromPoint(x,y)===canvas;
  const info=simulation.state===2&&overCanvas&&!inspector.hovered?simulation.environment.inspectAt(mouseX,mouseY):null;
  if(!info){objectTooltip.style.display='none';return;}
  const theme=Config.theme[Config.theme.current];
  objectTooltip.style.background=theme.background;objectTooltip.style.color=theme.text;
  const signature=info.join('\n');
  if(objectTooltip.dataset.signature!==signature){
    objectTooltip.dataset.signature=signature;
    objectTooltip.replaceChildren(...info.map((v,i)=>{const e=document.createElement('div');e.textContent=v;if(!i)e.style.fontWeight='bold';else e.style.opacity='.72';return e;}));
  }
  objectTooltip.style.display='block';
  objectTooltip.style.left=Math.max(0,Math.min(innerWidth-objectTooltip.offsetWidth-5,x+12))+'px';
  objectTooltip.style.top=Math.max(0,Math.min(innerHeight-objectTooltip.offsetHeight-5,y+12))+'px';
}
function mouseMoved() { if(simulation?.isPaused) redraw(); }
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if(simulation?.environment){simulation.environment.w=width;simulation.environment.h=height;}
}

function deepMerge(target, source) {
  for (const key in source) {
    if (source[key] instanceof Object && !Array.isArray(source[key]) && target[key]) {
      deepMerge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
}