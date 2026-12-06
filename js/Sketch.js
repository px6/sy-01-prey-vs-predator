let uiManager;
let inspector;
let soundManager;
let simulation;
let configData;

let touchStartTime = 0;
let longPressTriggered = false;
let removalHold=null;
let removalFrame=0;
// Rapid accelerating repeat, bounded to keep removal work predictable.
function removalRate(seconds){return Math.min(160,8*Math.pow(2,Math.max(0,seconds-.25)*2));}
function cancelRemovalHold(){removalHold=null;if(removalFrame){cancelAnimationFrame(removalFrame);removalFrame=0;}}
function removalAllowed(){return simulation?.state===2&&!inspector?.active()&&!document.getElementById('sy-restart-confirm');}
function removeObserverAgent(){
  if(!removalAllowed())return;
  simulation.removeRandomAgent();
  if(simulation.isPaused){simulation.bodyGrid?.rebuild(simulation.prey,simulation.predators);if(simulation.state===2)simulation.checkGeneration?.();redraw();}
}
function beginRemovalHold(source){
  if(!removalAllowed()||removalHold)return;
  const now=performance.now();removeObserverAgent();
  if(simulation.state!==2)return;
  removalHold={source,start:now,next:now+250,environment:simulation.environment};
  const frame=()=>{removalFrame=0;if(!removalHold)return;updateRemovalHold();if(removalHold)removalFrame=requestAnimationFrame(frame);};
  removalFrame=requestAnimationFrame(frame);
}
function updateRemovalHold(now=performance.now()){
  if(!removalHold)return;
  if(!removalAllowed()||(removalHold.source!=='touch'&&!keyIsDown(32))||removalHold.environment!==simulation.environment){cancelRemovalHold();return;}
  if(now<removalHold.next)return;
  const rate=removalRate((now-removalHold.start)/1000);
  const interval=1000/rate;
  // Allow multiple removals per frame at high rates, without an unbounded catch-up burst.
  const n=Math.min(8,1+Math.floor(Math.max(0,now-removalHold.next)/interval));
  for(let i=0;i<n;i++){
    if(!removalAllowed()||!(simulation.prey?.length+simulation.predators?.length>0)&&simulation.prey&&simulation.predators){cancelRemovalHold();return;}
    removeObserverAgent();
    if(!removalHold||simulation.state!==2){cancelRemovalHold();return;}
  }
  removalHold.next=Math.max(now-interval,removalHold.next+n*interval);
}
window.addEventListener('blur',cancelRemovalHold);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelRemovalHold();});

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
          // check for long press
          if (!simulation.isPaused && !inspector.active() && touchStartTime > 0 && mouseIsPressed) {
              const duration = millis() - touchStartTime;
              const threshold = (Config.interaction && Config.interaction.predatorSpawnDelay) || 2000;
              
              if (duration >= threshold && !longPressTriggered) {
                  simulation.addPredator(mouseX, mouseY);
                  soundManager.playSpawn();
                  longPressTriggered = true;
                  
                  // optional visual feedback
                  noFill();
                  let pColors = Config.theme[Config.theme.current].agents.predator;
                  stroke(Array.isArray(pColors) ? pColors[0] : pColors);
                  strokeWeight(2);
                  ellipse(mouseX, mouseY, 50, 50);
              }
          }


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

function mousePressed(event) {
  if(objectDrag||performance.now()<suppressObjectMouseUntil)return;
  if(mobileControls()||event?.pointerType==='touch'||event?.pointerType==='pen'||event?.sourceCapabilities?.firesTouchEvents||performance.now()<lastTouchAt+700)return;
  if (event && event.target.tagName !== 'CANVAS') return;
  if (simulation.state === 2 && inspector.active()) { touchStartTime=0; longPressTriggered=true; inspector.select(mouseX,mouseY); if(simulation.isPaused) redraw(); return; }

  if (simulation.state === 1) {
    return;
  } else if (simulation.state === 2 && !simulation.isPaused) {
    // check for a + click instant predator spawn
    if (keyIsDown(65)) { // 65 is 'a' key
        simulation.addPredator(mouseX, mouseY);
        soundManager.playSpawn();
        
        // prevent tap/long press logic. would be good for tablets or mobile devices
        touchStartTime = 0; 
        longPressTriggered = true; 
        
        // visual feedback
        noFill();
        let pColors = Config.theme[Config.theme.current].agents.predator;
        stroke(Array.isArray(pColors) ? pColors[0] : pColors);
        strokeWeight(2);
        ellipse(mouseX, mouseY, 50, 50);
    } else {
        touchStartTime = millis();
        longPressTriggered = false;
    }
  }
}

function mouseReleased(event) {
  if(objectDrag||performance.now()<suppressObjectMouseUntil)return;
  if(event?.pointerType==='touch'||event?.sourceCapabilities?.firesTouchEvents||performance.now()<lastTouchAt+700)return;
  if (inspector.active()) { touchStartTime=0; longPressTriggered=false; return; }
  if (event && event.target.tagName !== 'CANVAS') return;
  
  if (simulation.state === 2 && !simulation.isPaused && touchStartTime > 0) {
      // if not triggered long press it is a tap spawn prey
      if (!longPressTriggered) {
          simulation.addPrey(mouseX, mouseY);
          soundManager.playSpawn();
      }
      // if longpresstriggered we already spawned predator

      touchStartTime = 0;
      longPressTriggered = false;
  }
}

function keyPressed(event) {
  if(keyCode!==32)return;
  // Do not hijack native keyboard interaction with settings or report controls.
  const target=event?.target||document.activeElement;
  if(target?.closest?.('input,textarea,select,button,[contenteditable="true"],a'))return;
  if(!removalAllowed())return;
  if(event?.repeat||removalHold)return false;
  beginRemovalHold('keyboard');
  return false;
}
function keyReleased(event){
  if((keyCode===32||event?.code==='Space')&&removalHold?.source!=='touch')cancelRemovalHold();
}


let lastTouchAt=-Infinity;
let touchSelection=null;
let objectDrag=null;
let suppressObjectMouseUntil=-Infinity;
function finishObjectDrag(){
  if(!objectDrag)return;const d=objectDrag;objectDrag=null;d.env.endObjectDrag(d.object);touchStartTime=0;longPressTriggered=false;suppressObjectMouseUntil=performance.now()+400;
  if(d.canvas)d.canvas.style.cursor='';if(simulation?.isPaused)redraw();
}
window.addEventListener('blur',finishObjectDrag);
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishObjectDrag();});
function mapPointer(canvas,e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};}
function mobileControls(){return window.matchMedia('(any-pointer:coarse),(max-width:700px)').matches;}
function installTouchControls(canvas){
  canvas.addEventListener('pointerdown',e=>{
    if(e.isPrimary===false||e.button>0||simulation?.state!==2||document.getElementById('sy-restart-confirm'))return;
    if(objectDrag)return;
    const env=simulation.environment,p=mapPointer(canvas,e),o=env.pickObject?.(p.x,p.y,e.pointerType==='touch'?10:4);
    if(o&&env.beginObjectDrag(o)){
      e.preventDefault();touchSelection=null;touchStartTime=0;longPressTriggered=true;objectDrag={id:e.pointerId,env,object:o,canvas,dx:o.x-p.x,dy:o.y-p.y};canvas.setPointerCapture?.(e.pointerId);if(canvas.style)canvas.style.cursor='grabbing';try{soundManager.playClick();}catch(err){console.warn(err);}if(simulation.isPaused)redraw();return;
    }
    if(e.pointerType!=='touch'&&e.pointerType!=='pen'&&!mobileControls())return;
    lastTouchAt=performance.now();e.preventDefault();
    if(e.isPrimary===false||e.button>0||simulation?.state!==2)return;
    const r=canvas.getBoundingClientRect();touchSelection={id:e.pointerId,x:e.clientX,y:e.clientY,environment:simulation.environment};
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(objectDrag){const d=objectDrag;if(d.id!==e.pointerId)return;if(d.env!==simulation.environment||simulation.state!==2||document.getElementById('sy-restart-confirm')){finishObjectDrag();return;}e.preventDefault();const p=mapPointer(canvas,e);d.env.dragObject(d.object,p.x+d.dx,p.y+d.dy,[...simulation.prey,...simulation.predators]);if(simulation.isPaused)redraw();return;}
    if(e.pointerType==='mouse'&&canvas.style&&!inspector?.active()){const p=mapPointer(canvas,e);canvas.style.cursor=simulation?.state===2&&simulation.environment.pickObject?.(p.x,p.y)?'grab':'';}
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(objectDrag&&(!e||e.pointerId===objectDrag.id))finishObjectDrag();touchSelection=null;});
  canvas.addEventListener('pointerup',e=>{
    if(objectDrag){if(e.pointerId===objectDrag.id){e.preventDefault();finishObjectDrag();}return;}
    if(e.pointerType!=='touch'&&e.pointerType!=='pen'&&!mobileControls())return;
    lastTouchAt=performance.now();e.preventDefault();
    const p=touchSelection;touchSelection=null;
    if(!p||p.id!==e.pointerId||p.environment!==simulation?.environment||simulation.state!==2||Math.hypot(e.clientX-p.x,e.clientY-p.y)>16)return;
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*width/r.width,y=(e.clientY-r.top)*height/r.height;
    if(inspector.active()){inspector.select(x,y);if(simulation.isPaused)redraw();return;}
    if(simulation.isPaused)return;
    const mode=uiManager.touchMode;
    if(!mode)return;
    const a=mode==='predator'?simulation.addPredator(x,y):simulation.addPrey(x,y);
    if(a)soundManager.playSpawn();
  });
}
function startTouchRemoval(){beginRemovalHold('touch');}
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