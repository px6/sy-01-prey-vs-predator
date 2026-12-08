class UIManager {
  constructor() {
    this.controls = {};
    this.theme = Config.theme.current;
  }

  setup() {
    this.uiContainer = createDiv('');
    this.uiContainer.id('ui-layer');
    this.uiContainer.style('position', 'absolute');
    this.uiContainer.style('top', '0');
    this.uiContainer.style('left', '0');
    this.uiContainer.style('width', '100%');
    this.uiContainer.style('height', '100%');
    this.uiContainer.style('pointer-events', 'none');

    this.createCinematicOverlay();

    this.createStatsCard();

    this.createSettingsPanel();

    this.createControls();
    this.createTouchControls();

    this.createFooter();
    this.createObservationDock();

    this.createWorkstation();
    this.createEventsPanel();

    this.applyTheme();
    this.updateThemeColors();
    this.updateVisibility(simulation.state);
  }

  guidanceMarkup() {
    return '<div class="sy-observer-guide">Select organisms to inspect them. Use the intervention tray to introduce or remove samples. Drag movable objects to modify terrain.</div>';
  }

  createOnboarding() {
    const existing=document.getElementById('sy-onboarding');
    const panel=existing||document.createElement('section');
    panel.id='sy-onboarding';
    if(!existing)panel.innerHTML=`<div class="intro-wrap">
      <div class="intro-eyebrow">PAX RED / SYSTEM STUDY 01</div>
      <h1>SY-01</h1>
      <div class="intro-sub">ARTIFICIAL LIFE · EMERGENT INTELLIGENCE</div>
      <p class="intro-first">An experiment in artificial life, evolution and emergent intelligence.</p>
      <p class="intro-description">Observe autonomous prey and predators as they compete for resources, inherit traits, learn and form social structures across generations. Intervene using limited samples, or let the ecosystem develop on its own.</p>
      <p class="intro-note">An experimental model, not a prediction of real ecosystems.</p>
      <button class="intro-begin" id="sy-start" disabled>INITIALIZING…</button>
    </div>`;
    if(!existing)document.body.appendChild(panel);
    panel.setAttribute('aria-busy','false');
    const button=panel.querySelector('#sy-start');
    button.textContent='BEGIN SIMULATION';
    button.disabled=false;
    button.onclick=()=>{
      if(button.disabled)return;
      button.disabled=true;
      // unlock audio during the actual tap, dont start music yet
      try{if(typeof userStartAudio==='function')Promise.resolve(userStartAudio()).catch(console.warn);}catch(e){console.warn(e);}
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // one overlay. fade content first then the bg
      const content=panel.querySelector('.intro-wrap');
      const begin=()=>{
        try{simulation.start();this.updateVisibility(2);}
        catch(e){console.error(e);panel.style.opacity='1';content.style.opacity='1';button.disabled=false;return;}
        try{soundManager.playTap();}catch(e){console.warn(e);}
        if(reduced){panel.remove();return;}
        panel.style.transition='opacity 1500ms ease-in-out';
        panel.style.opacity='0';
        setTimeout(()=>panel.remove(),1600);
      };
      if(reduced){begin();return;}
      content.style.transition='opacity 420ms ease';
      content.style.opacity='0';
      panel.style.transition='background-color 420ms ease';
      panel.style.backgroundColor='#fff';
      setTimeout(begin,520);
    };
  }

  createCinematicOverlay() {
    this.overlay=createDiv(`
      <section class="sy-report-shell">
        <canvas id="sy-report-image" role="img" aria-label="Scientific simulation report with population, resource, generation and mortality charts"></canvas>
        <div class="sy-report-actions">
          <button type="button" id="report-copy"><i class="ph ph-copy"></i> COPY REPORT IMAGE</button>
          <button type="button" id="report-copy-text"><i class="ph ph-text-align-left"></i> COPY REPORT TEXT</button>
          <button type="button" id="report-download"><i class="ph ph-download-simple"></i> DOWNLOAD PNG</button>
          <button type="button" id="report-data">EXPORT DATA</button><button type="button" id="report-events">EVENTS</button><button type="button" id="report-restart"><i class="ph ph-arrow-counter-clockwise"></i> RESTART</button>
        </div>
        <div id="report-status" role="status" aria-live="polite"></div>
        <div class="sy-report-links"><a href="https://pax.red" target="_blank" rel="noopener noreferrer">PAX RED <svg class="sy-external-arrow" width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M5 4h7v7"/></svg></a><a href="https://github.com/px6/sy-01-prey-vs-predator" target="_blank" rel="noopener noreferrer">GITHUB <svg class="sy-external-arrow" width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M5 4h7v7"/></svg></a></div>
      </section>`);
    this.overlay.id('cinematic-overlay');this.overlay.class('cinematic-overlay');this.overlay.parent(this.uiContainer);
    const root=this.overlay.elt,canvas=root.querySelector('#sy-report-image'),status=root.querySelector('#report-status');
    window.addEventListener('resize',()=>{if(simulation?.state===3&&this.reportData){const portrait=window.matchMedia('(any-pointer:coarse) and (max-width:1024px), (max-width:700px)').matches;if(root.classList.contains('report-portrait')!==portrait)this.renderReportLayout();}});
    const blob=()=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG encoding failed')),'image/png'));
    root.querySelector('#report-copy').onclick=async()=>{
      soundManager.playClick();
      try{
        if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('Clipboard unavailable');
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob()})]);
        status.textContent='REPORT IMAGE COPIED';
      }catch(e){status.textContent='COPY UNAVAILABLE · USE DOWNLOAD PNG';}
    };
    root.querySelector('#report-copy-text').onclick=async()=>{
      try{
        const value=ScientificReport.toText(this.reportData);
        if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
        else throw new Error('Clipboard unavailable');
        status.textContent='REPORT TEXT COPIED';
      }catch(e){
        const field=document.createElement('textarea');field.value=ScientificReport.toText(this.reportData);field.style.cssText='position:fixed;left:8px;top:8px;width:1px;height:1px;opacity:0';document.body.appendChild(field);field.select();
        try{status.textContent=document.execCommand('copy')?'REPORT TEXT COPIED':'COPY UNAVAILABLE / USE EXPORT DATA';}catch(err){status.textContent='COPY UNAVAILABLE / USE EXPORT DATA';}finally{field.remove();}
      }
    };
    root.querySelector('#report-download').onclick=async()=>{
      soundManager.playClick();
      try{const url=URL.createObjectURL(await blob()),a=document.createElement('a');a.href=url;a.download='SY-01-report-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='PNG EXPORTED';}
      catch(e){status.textContent='EXPORT FAILED · TRY AGAIN';}
    };
    root.querySelector('#report-data').onclick=()=>this.openResearch();
    root.querySelector('#report-events').onclick=()=>{soundManager.playClick();this.openEvents?.();};
    root.querySelector('#report-restart').onclick=()=>{soundManager.playClick();if(simulation.state===3){simulation.start();const icon=document.querySelector('#btn-pause i');if(icon){icon.classList.remove('ph-play');icon.classList.add('ph-pause');}}};
  }

  createGuidance() {
    this.guidanceDiv = createDiv(this.guidanceMarkup());
    this.guidanceDiv.parent(this.uiContainer);
    this.guidanceDiv.style('position', 'absolute');
    this.guidanceDiv.style('bottom', '40px');
    this.guidanceDiv.style('left', '40px');
    this.guidanceDiv.class('pointer-events-auto sy-desktop-guide');
  }

  createStatsCard() {
    this.statsCard = createDiv(`
      <div class="stat-row">
        <span class="stat-label">
            <div id="prey-colors" style="display: flex; gap: 2px;"></div>
            PREY
        </span>
        <span class="font-bold" id="stat-prey-count">0</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">
            <div id="predator-colors" style="display: flex; gap: 2px;"></div>
            PREDATOR
        </span>
        <span class="font-bold" id="stat-predator-count">0</span>
      </div>
      
      <div class="stat-row" style="margin-top: 8px; border-top: 1px solid rgba(128,128,128,0.2); padding-top: 8px;">
        <span class="stat-label" style="font-size: 10px; opacity: 0.7; letter-spacing: 1px;">AVAILABLE SAMPLES</span>
      </div>
      <div class="stat-row" style="justify-content: flex-start; gap: 16px;">
        <span style="font-size: 11px; font-family: monospace; color: inherit; opacity: 0.8;">
            PREY: <span id="stat-prey-samples" style="font-weight: bold;">0</span>
        </span>
        <span style="font-size: 11px; font-family: monospace; color: inherit; opacity: 0.8;">
            PRED: <span id="stat-predator-samples" style="font-weight: bold;">0</span>
        </span>
      </div>

      <div class="stat-row" style="margin-top: 8px; border-top: 1px solid rgba(128,128,128,0.2); padding-top: 8px;">
        <span class="stat-label">GENERATION</span>
        <span class="font-bold" id="stat-generation">1</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">MUTATION IDX</span>
        <span class="font-bold" id="stat-mutation">0.2</span>
      </div>
      <div class="stat-row" style="margin-top: 8px; border-top: 1px solid rgba(128,128,128,0.2); padding-top: 8px;">
        <span class="stat-label">RUNTIME</span>
        <span class="font-bold" id="stat-timer">00:00</span>
      </div>
      <div style="border-top:1px solid #8883;padding-top:8px;font-size:9px;letter-spacing:.6px">POPULATION HISTORY · 10 MIN</div>
      <svg id="ecology-chart" viewBox="0 0 160 55" width="160" height="55" style="display:block;overflow:visible"><path id="eco-prey" fill="none" stroke-width="1.5"/><path id="eco-pred" fill="none" stroke-width="1.5"/></svg>
      <div id="eco-info" style="font-size:9px;opacity:.7"></div><div id="eco-genetics" style="font-size:9px;opacity:.7;margin-top:5px"></div>
    `);
    this.statsCard.class('stats-card pointer-events-auto');
    this.statsCard.parent(this.uiContainer);
    this.statsCard.style('position', 'absolute');
    this.statsCard.style('top', '24px');
    this.statsCard.style('left', '24px');
    
    // toast should never block map input
    this.warningBanner = createDiv('');
    this.warningBanner.class('sy-toast');
    this.warningBanner.parent(document.body);
    this.warningBanner.elt.setAttribute('role','status');
    this.warningBanner.elt.setAttribute('aria-live','polite');
    this.toastQueue=[];
  }

  showWarning(text,details=null) {
    const message=String(text);
    const match=message.match(/^GENERATION (\d+) · \+(\d+) (PREY|PREDATOR) SAMPLES$/);
    const extinct=message.match(/^(PREY|PREDATOR) EXTINCT · (\d+) SAMPLES LEFT$/);
    const data=details|| (match?{kind:'reward',species:match[3].toLowerCase(),generation:match[1],amount:match[2]}:extinct?{kind:'extinct',species:extinct[1].toLowerCase(),amount:extinct[2]}:{kind:'warning',message});
    if(data.kind!=='guidance'&&!/^OUT OF (PREY|PREDATOR) SAMPLES$/.test(message)&&!/^NO SPACE TO INTRODUCE/.test(message)){
      const detail=data.kind==='reward'?'Generation '+data.generation+' milestone reached; '+data.amount+' new '+data.species+' samples granted.':data.kind==='defense'?data.amount+' prey contributed to collective defense.':data.kind==='extinct'?'Species population reached zero.':message;
      simulation?.logEvent(data.kind==='reward'||data.kind==='defense'||data.kind==='extinct'?'ecology':'system',message,detail,data.position,data.parties||[]);
    }
    // failed spawns are feedback, not actual events
    if(/^OUT OF (PREY|PREDATOR) SAMPLES$/.test(message)){
      data.kind='no-samples';
      this.toastQueue=this.toastQueue.filter(item=>item.kind!=='no-samples');
      clearTimeout(this.failedSpawnTimeout);
      this.failedSpawnTimeout=setTimeout(()=>{
        this.toastQueue=this.toastQueue.filter(item=>item.kind!=='no-samples');
        if(this.currentToast?.kind==='no-samples'){
          clearTimeout(this.warningTimeout);
          this.toastQueue.unshift(data);
          this.showNextToast();
        }else{
          this.toastQueue.push(data);
          if(!this.toastActive)this.showNextToast();
        }
      },180);
      return;
    }
    this.toastQueue.push(data);
    if(this.toastQueue.length>12)this.toastQueue.shift();
    if(!this.toastActive)this.showNextToast();
  }

  applyToastTheme(){
    const el=this.warningBanner?.elt;if(!el)return;
    const dark=Config.theme.current==='dark';
    el.style.setProperty('--toast-text',dark?'#171717':'#f3f3f3');
    el.style.setProperty('--toast-bg',dark?'#f0f0f0':'#202020');
    el.style.color='';
    if(this.currentToast){const other=Config.theme[dark?'light':'dark'];el.style.setProperty('--toast-accent',this.currentToast.species?other.agents[this.currentToast.species][0]:other.text);}
  }
  layoutToast(){
    const r=this.globalBar?.getBoundingClientRect();this.warningBanner?.elt.style.setProperty('--toast-top',Math.max(12,(r?.height?r.bottom:0)+10)+'px');
  }
  showNextToast(){
    let data=this.toastQueue.shift();
    // Discard family guidance if the observer has already selected an organism or left the mode.
    while(data?.kind==='guidance'&&data.mode&&(simulation.state!==2||simulation.observationMode!==data.mode||(data.mode==='family'&&inspector.selected&&!inspector.selected.removed)||(data.mode==='territories'&&simulation.observationMap?.territoryVisible)||(data.mode==='communities'&&simulation.communities?.length>0)))data=this.toastQueue.shift();
    if(!data){this.toastActive=false;this.currentToast=null;return;}
    this.currentToast=data;
    this.toastActive=true;
    const el=this.warningBanner.elt;
    const theme=Config.theme[Config.theme.current],accent=data.species?theme.agents[data.species][0]:theme.ui;
    el.style.setProperty('--toast-accent',accent);
    this.applyToastTheme();
    this.layoutToast();
    const icon=document.createElement('i');
    icon.className='ph '+(data.kind==='reward'?'ph-plus-circle':data.kind==='extinct'?'ph-warning-circle':data.kind==='defense'?'ph-shield-check':data.kind==='guidance'?'ph-info':'ph-warning');
    icon.setAttribute('aria-hidden','true');
    const body=document.createElement('div');body.className='sy-toast-body';
    const title=document.createElement('div');title.className='sy-toast-title';
    const sub=document.createElement('div');sub.className='sy-toast-sub';
    if(data.kind==='reward'){
      title.textContent='+'+data.amount+' '+data.species.toUpperCase()+' SAMPLES';
      sub.textContent='GENERATION '+data.generation+' · MILESTONE REACHED';
    }else if(data.kind==='extinct'){
      title.textContent=data.species.toUpperCase()+' EXTINCT';
      sub.textContent=data.amount+' SAMPLES AVAILABLE';
    }else if(data.kind==='defense'){title.textContent='PREY GROUP OVERPOWERED A PREDATOR';sub.textContent=data.amount+' PREY CONTRIBUTED TO THE DEFENSE';}
    else{title.textContent=data.message;}
    body.append(title);if(sub.textContent)body.append(sub);el.replaceChildren(icon,body);
    el.classList.add('visible');
    this.warningTimeout=setTimeout(()=>{
      el.classList.remove('visible');
      this.warningTimeout=setTimeout(()=>this.showNextToast(),220);
    },2800);
  }

  createSettingsPanel() {
    this.musicToggleBtn = createButton('<i class="ph-bold ph-music-note"></i>');this.musicToggleBtn.elt.setAttribute('aria-label','Toggle music');
    this.musicToggleBtn.class('settings-trigger pointer-events-auto');
    this.musicToggleBtn.parent(this.uiContainer);
    this.musicToggleBtn.style('position', 'absolute');
    this.musicToggleBtn.style('top', '24px');
    this.musicToggleBtn.style('right', '70px');
    this.musicToggleBtn.style('display', 'flex');
    this.musicToggleBtn.style('align-items', 'center');
    this.musicToggleBtn.style('justify-content', 'center');
    
    this.musicToggleBtn.mouseClicked(() => {
        soundManager.playClick();
        
        if (typeof soundManager === 'undefined' || !soundManager) {
            console.error("SoundManager not initialized");
            return;
        }

        if (typeof soundManager.toggleMusic === 'function') {
            const isPaused = soundManager.toggleMusic();
            this.syncToolbarState?.();
            
            const icon = this.musicToggleBtn.elt.querySelector('i');
            if (icon) {
                icon.classList.remove('ph-music-note', 'ph-x');
                icon.classList.add(isPaused ? 'ph-x' : 'ph-music-note');
            }
            
            const slider = document.getElementById('music-slider');
            if (slider) {
                slider.disabled = isPaused;
                slider.style.opacity = isPaused ? '0.5' : '1';
                slider.style.pointerEvents = isPaused ? 'none' : 'auto';
            }
        } else {
            console.error("soundManager.toggleMusic is not a function. Check SoundManager.js version.");
        }
    });

    this.settingsBtn = createButton('<i class="ph ph-gear"></i>');this.settingsBtn.elt.setAttribute('aria-label','Settings');
    this.settingsBtn.class('settings-trigger pointer-events-auto');
    this.settingsBtn.parent(this.uiContainer);
    this.settingsBtn.style('position', 'absolute');
    this.settingsBtn.style('top', '24px');
    this.settingsBtn.style('right', '24px');
    this.settingsBtn.style('display', 'flex');
    this.settingsBtn.style('align-items', 'center');
    this.settingsBtn.style('justify-content', 'center');
    
    this.settingsBtn.mouseClicked(() => {
      soundManager.playClick();
      const panel = document.querySelector('.settings-panel');
      panel.classList.toggle('active');
    });

    // actual param values, not slider indices
    this.settingsSpecs=[
      {key:'preyInterval',label:'Prey birth cooldown',min:5,max:45,step:.1,value:Config.sim.prey.reproduction.interval-Config.sim.prey.reproduction.chance*400,unit:'s',digits:1},
      {key:'predHunt',label:'Predator birth cooldown',min:8,max:60,step:.1,value:Config.sim.predator.breedingInterval,unit:'s',digits:1},
      {key:'mutation',label:'Mutation rate',min:0,max:100,step:1,value:Config.sim.mutationRate*100,unit:'%',digits:0},
      {key:'attackDamage',label:'Predator attack damage',min:10,max:75,step:1,value:Config.sim.predator.attackDamage,unit:' HP',digits:0},
      {key:'predSprint',label:'Predator sprint multiplier',min:1,max:2.5,step:.01,value:Config.sim.predator.burstSpeedMultiplier,unit:'×',digits:2},
      {key:'foodGrowth',label:'Food growth rate',min:.25,max:3,step:.05,value:Config.sim.foodGrowthMultiplier,unit:'×',digits:2},
      {key:'foodDecay',label:'Food decay rate',min:.25,max:3,step:.05,value:Config.sim.foodDecayMultiplier,unit:'×',digits:2},
      {key:'musicVol',label:'Music volume',min:0,max:100,step:1,value:Config.audio.musicVolume*100,unit:'%',digits:0},
      {key:'sfxVol',label:'SFX volume',min:0,max:100,step:1,value:Config.audio.sfxVolume*100,unit:'%',digits:0}
    ];
    const controls=this.settingsSpecs.map(s=>`<div class="setting-group">
      <label class="setting-label" for="${s.key==='musicVol'?'music-slider':'setting-'+s.key}"><span>${s.label}</span><output id="value-${s.key}">${s.value.toFixed(s.digits)}${s.unit}</output></label>
      <input id="${s.key==='musicVol'?'music-slider':'setting-'+s.key}" type="range" class="setting-slider pointer-events-auto" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.value}" data-setting="${s.key}">
    </div>`);
    this.settingsPanel=createDiv('<div class="setting-header">SIMULATION PARAMETERS</div>'+controls.slice(0,7).join('')+'<div class="setting-header">AUDIO LEVELS</div>'+controls.slice(7).join('')+'<div class="setting-header setting-research-header">OBSERVATION</div><button type="button" class="setting-action sy-inspection-setting" id="setting-inspection" aria-pressed="true"><i class="ph ph-users-three"></i><span>POPULATION INSPECTION</span><span class="sy-inspection-state" data-inspection-state>ON</span></button><button type="button" class="setting-action" id="setting-hud" aria-pressed="false"><i class="ph ph-eye-slash"></i><span>HIDE HUD</span><i class="ph ph-caret-right"></i></button><div class="setting-header setting-research-header">SNAPSHOT</div><button type="button" class="setting-action" data-snapshot="full"><i class="ph ph-camera"></i><span class="sy-snapshot-copy">WITH HUD<small>Exports the current view with interface elements exactly as shown on screen.</small></span><i class="ph ph-download-simple"></i></button><button type="button" class="setting-action" data-snapshot="clean"><i class="ph ph-image"></i><span class="sy-snapshot-copy">CLEAN<small>Exports the simulation without interface elements. Active map tool modes and overlays are retained.</small></span><i class="ph ph-download-simple"></i></button><div class="setting-header setting-research-header">VIDEO RECORDING</div><div class="sy-record-policy" tabindex="0" aria-describedby="sy-record-info"><input type="checkbox" checked disabled aria-label="Without HUD"><span>WITHOUT HUD</span><i class="ph ph-info" aria-hidden="true"></i><span id="sy-record-info" role="tooltip">Videos are recorded without UI elements. Active map overlays remain visible. Audio is not recorded.</span></div><div class="sy-record-durations" role="group" aria-label="Recording duration"><button type="button" data-duration="5" aria-pressed="false">5s</button><button type="button" data-duration="10" aria-pressed="true">10s</button><button type="button" data-duration="30" aria-pressed="false">30s</button><button type="button" data-duration="60" aria-pressed="false">1m</button></div><button type="button" class="setting-action sy-record-start" data-record><i class="ph ph-record"></i><span>RECORD VIDEO</span><span class="sy-record-length">10s</span></button><div class="setting-header setting-research-header">RESEARCH</div><button type="button" class="setting-action" data-research><i class="ph ph-flask"></i><span>EXPERIMENT / EXPORT</span><i class="ph ph-caret-right"></i></button><button type="button" class="setting-reset"><i class="ph ph-arrow-counter-clockwise"></i> RESET TO DEFAULT</button>');
    this.settingsPanel.class('settings-panel pointer-events-auto');
    this.settingsPanel.parent(this.uiContainer);
    const root=this.settingsPanel.elt;
    const apply=(s,input)=>{
      const value=Number(input.value);
      if(!Number.isFinite(value))return;
      root.querySelector('#value-'+s.key).textContent=value.toFixed(s.digits)+s.unit;
      simulation.updateConfig(s.key,value);
    };
    for(const s of this.settingsSpecs){
      const input=root.querySelector('[data-setting="'+s.key+'"]');
      input.addEventListener('input',()=>apply(s,input));
    }
    root.querySelector('.setting-reset').addEventListener('click',()=>{
      for(const s of this.settingsSpecs){
        const input=root.querySelector('[data-setting="'+s.key+'"]');
        input.value=s.value;apply(s,input);
      }
      soundManager.playClick();
    });

    root.querySelector('#setting-hud').onclick=()=>this.setHudHidden(true);
    for(const button of root.querySelectorAll('[data-snapshot]'))button.onclick=()=>this.takeSnapshot(button.dataset.snapshot);
    this.recordDuration=10;
    for(const button of root.querySelectorAll('[data-duration]'))button.onclick=()=>{
      this.recordDuration=Number(button.dataset.duration);
      for(const b of root.querySelectorAll('[data-duration]'))b.setAttribute('aria-pressed',String(b===button));
      root.querySelector('.sy-record-length').textContent=this.recordDuration===60?'1m':this.recordDuration+'s';
    };
    root.querySelector('[data-record]').onclick=()=>this.startRecording(this.recordDuration);
    root.querySelector('[data-research]').onclick=()=>this.openResearch();
    setTimeout(() => {
        if (soundManager && soundManager.isMusicMuted) {
             const slider = document.getElementById('music-slider');
             if (slider) slider.disabled = true;
             
             const icon = this.musicToggleBtn.elt.querySelector('i');
             if (icon) icon.classList.replace('ph-speaker-high', 'ph-speaker-slash');
        }
    }, 100);
  }

  setHudHidden(hidden){
    this.hudHidden=!!hidden&&simulation.state===2;
    if(this.hudHidden){
      this.closeQuickSnapshot?.();
      this.setCoordinates(null);
      this.settingsPanel?.elt.classList.remove('active');
      this.armed=null;this.syncInterventions();
      if(typeof finishObjectDrag==='function')finishObjectDrag();
    }
    document.body.classList.toggle('sy-hud-hidden',this.hudHidden);
    this.settingsPanel?.elt.querySelector('#setting-hud')?.setAttribute('aria-pressed',String(this.hudHidden));
    this.syncToolbarState?.();
    if(!this.hudHidden){this.layoutMobile?.();this.layoutMapDock?.();this.layoutToast?.();}
    if(simulation.isPaused&&typeof redraw==='function')redraw();
  }

  startRecording(seconds){
    if(this.recording||this.snapshotBusy||simulation.state!==2||![5,10,30,60].includes(seconds))return;
    const canvas=document.getElementById('sy-world');
    if(!canvas?.captureStream||typeof MediaRecorder==='undefined'){this.showWarning('VIDEO RECORDING NOT SUPPORTED');return;}
    let stream,recorder;
    try{
      stream=canvas.captureStream(30);
      const types=['video/mp4;codecs=avc1.42001f','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
      for(const mimeType of types){
        if(!MediaRecorder.isTypeSupported(mimeType))continue;
        try{recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:8000000});break;}catch(e){}
      }
      if(!recorder)recorder=new MediaRecorder(stream);
      const start=performance.now(),run=simulation.environment,t=Math.floor(simulation.timer);
      const name='sy-01_g'+String(simulation.maxGenerations).padStart(2,'0')+'_'+String(Math.floor(t/60)).padStart(2,'0')+'m'+String(t%60).padStart(2,'0')+'s_'+(simulation.prey.length+simulation.predators.length)+'-agents';
      const badge=document.createElement('button');badge.type='button';badge.className='sy-record-indicator';badge.setAttribute('aria-label','Stop video recording');badge.title='Stop recording';badge.innerHTML='<span class="sy-record-dot"></span><span data-record-time>00:00</span><i class="ph ph-stop" aria-hidden="true"></i>';
      const state={recorder,stream,badge,run,start,seconds,name,chunks:[],timer:null,failed:false};
      this.recording=state;
      const finish=()=>{
        clearInterval(state.timer);
        badge.remove();
        stream.getTracks().forEach(track=>track.stop());
        if(this.recording===state)this.recording=null;
        if(state.failed)return;
        try{
          const mime=recorder.mimeType||state.chunks[0]?.type||'video/webm';
          const blob=new Blob(state.chunks,{type:mime});
          if(!blob.size)throw Error('Empty recording');
          const extension=mime.includes('mp4')?'mp4':'webm';
          const url=URL.createObjectURL(blob),a=document.createElement('a');
          a.href=url;a.download=name+'_clean.'+extension;document.body.appendChild(a);a.click();a.remove();
          setTimeout(()=>URL.revokeObjectURL(url),30000);
          this.showWarning('VIDEO DOWNLOAD REQUESTED');
        }catch(error){console.error(error);this.showWarning('VIDEO RECORDING FAILED');}
      };
      recorder.ondataavailable=e=>{if(e.data.size)state.chunks.push(e.data);};
      recorder.onerror=e=>{state.failed=true;console.error(e.error||e);this.stopRecording();this.showWarning('VIDEO RECORDING FAILED');};
      recorder.onstop=finish;
      badge.onclick=()=>this.stopRecording();
      recorder.start(250);
      this.settingsPanel.elt.classList.remove('active');
      document.body.appendChild(badge);
      state.timer=setInterval(()=>{
        const elapsed=(performance.now()-start)/1000;
        const remaining=Math.max(0,Math.ceil(seconds-elapsed));
        badge.querySelector('[data-record-time]').textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
        if(elapsed>=seconds||simulation.state!==2||simulation.environment!==run)this.stopRecording();
      },100);
      badge.querySelector('[data-record-time]').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      if(simulation.isPaused){simulation.togglePause();const icon=document.querySelector('#btn-pause i');if(icon){icon.classList.remove('ph-play');icon.classList.add('ph-pause');}}
    }catch(error){
      console.error(error);
      if(this.recording){this.recording.failed=true;this.stopRecording();}
      else stream?.getTracks().forEach(track=>track.stop());
      this.showWarning('VIDEO RECORDING FAILED');
    }
  }

  stopRecording(){
    const state=this.recording;if(!state)return;
    clearInterval(state.timer);
    state.badge.disabled=true;
    if(state.recorder.state!=='inactive'){try{state.recorder.stop();return;}catch(error){console.error(error);}}
    state.badge.remove();state.stream.getTracks().forEach(track=>track.stop());
    if(this.recording===state)this.recording=null;
  }

  drawSnapshotFooter(ctx,w,h,sim,capturedAt=new Date()){
    const theme=Config.theme[Config.theme.current],mode=sim.observationMode||'none';
    const t=Math.floor(sim.timer),time=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
    const heat=['density','condition','mortality','activity'].includes(mode);
    const title=mode==='none'?'Ecosystem':UIManager.mapModes.find(m=>m.key===mode)?.label||'Ecosystem';
    const labels={none:'Species distribution',communities:'H: Herd · P: Pack',specializations:'D: Defender · E: Explorer · G: Guardian · F: Gatherer · H: Hunter · S: Scout · B: Builder',family:'GP: Grandparents · P: Parents · C: Children · SELF: Selected',genetics:'G: Prey · g: Predator',territories:'Rolling occupancy · 300 s',density:'Live · Relative density',condition:'Health · Energy · Inverse stress',mortality:'Full run · Relative mortality',activity:'Full run · Relative movement'};
    let detail=labels[mode]||'';
    if(mode==='territories'&&!sim.observationMap?.territoryVisible)detail='Accumulating territorial data';
    if(mode==='communities'&&!sim.communities?.length)detail='No communities recorded';
    if(mode==='family'&&!(typeof inspector!=='undefined'&&inspector.selected&&!inspector.selected.removed))detail='No organism selected';
    const u=Math.max(.65,Math.min(w/900,h/450,2)),margin=15*u,row=16*u;
    const credit='© '+capturedAt.getFullYear()+' VRSM Labs · By Pax Red · simulation01.vrsm.cc';
    const left=[{text:'SY-01',bold:true},{text:String(sim.prey.length),color:theme.agents.prey[0]},{text:String(sim.predators.length),color:theme.agents.predator[0]},{text:time},{text:'G'+sim.maxGenerations}];
    ctx.save();ctx.textBaseline='top';
    const font=(size,bold=false)=>{ctx.font=(bold?'600 ':'400 ')+size+'px Arial,sans-serif';};
    const measure=(v,size,bold=false)=>{font(size,bold);return ctx.measureText(v).width;};
    const draw=(v,x,y,size,bold=false,align='left')=>{font(size,bold);ctx.textAlign=align;ctx.fillStyle=theme.text;ctx.fillText(v,x,y);};
    const gap=10*u;
    let size=12*u,small=10*u;
    const statsWidth=()=>left.reduce((sum,v)=>sum+measure(v.text,size,v.bold)+(v.color?10*u:0),0)+gap*(left.length-1);
    // Fit two rows without overlap on narrow captures; no cards or border.
    const available=w-2*margin;
    const fit1=Math.min(1,available/(statsWidth()+measure(title.toUpperCase(),size,true)+gap));
    size*=fit1;
    const scaleW=heat?90*u:0;
    const low=mode==='condition'?'0%':'Low',high=mode==='condition'?'100%':'High';
    const scaleTotal=heat?scaleW+measure(low,small)+measure(high,small)+16*u:0;
    const fit2=Math.min(1,available/(measure(credit,small)+measure(detail,small)+scaleTotal+gap*2));
    small*=fit2;
    const pad=10*u,footerH=2*row+2*pad,top=h-footerH,y=top+pad+row/2;
    ctx.textBaseline='middle';
    // A continuous, theme-matched footer strip preserves legibility without boxed panels.
    ctx.fillStyle=theme.background;ctx.globalAlpha=.94;ctx.fillRect(0,top,w,footerH);ctx.globalAlpha=1;
    let x=margin;
    for(const v of left){
      if(v.color){ctx.fillStyle=v.color;ctx.beginPath();ctx.arc(x+3*u,y,2.7*u,0,Math.PI*2);ctx.fill();x+=10*u;}
      draw(v.text,x,y,size,v.bold);x+=measure(v.text,size,v.bold)+gap;
    }
    draw(title.toUpperCase(),w-margin,y,size,true,'right');
    draw(credit,margin,y+row,small);
    let r=w-margin;
    if(heat){
      draw(high,r,y+row,small,false,'right');r-=measure(high,small)+5*u;
      const sw=scaleW*fit2,gradient=ctx.createLinearGradient(r-sw,0,r,0);
      for(let i=0;i<=10;i++){const v=i/10;gradient.addColorStop(v,mode==='condition'?'hsl('+Math.round(120*v)+',80%,45%)':'hsl('+(mode==='activity'?205-35*v:mode==='mortality'?350-20*v:55-48*v)+',85%,'+(66-25*v)+'%)');}
      ctx.fillStyle=gradient;ctx.fillRect(r-sw,y+row-small*.25,sw,small*.5);r-=sw+5*u;
      draw(low,r,y+row,small,false,'right');r-=measure(low,small)+gap;
    }
    draw(detail,r,y+row,small,false,'right');
    ctx.restore();
  }

  static async embedSnapshotMetadata(blob,fields){
    // PNG international text chunks, uncompressed UTF-8. Preserve all original image bytes.
    const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);
    if(bytes.length<20||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error('Invalid PNG');
    const encoder=new TextEncoder(),chunks=[];
    const crc32=data=>{let crc=0xffffffff;for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
    for(const [key,value] of Object.entries(fields)){
      if(value===undefined||value===null)continue;
      const k=encoder.encode(key),v=encoder.encode(String(value)),payload=new Uint8Array(k.length+5+v.length);
      payload.set(k);payload.set(v,k.length+5);
      const chunk=new Uint8Array(payload.length+12),dv=new DataView(chunk.buffer);
      dv.setUint32(0,payload.length);chunk.set([105,84,88,116],4);chunk.set(payload,8);
      dv.setUint32(chunk.length-4,crc32(chunk.subarray(4,chunk.length-4)));chunks.push(chunk);
    }
    let pos=8;
    while(pos+12<=bytes.length){
      const len=view.getUint32(pos);if(len>bytes.length-pos-12)throw Error('Invalid PNG chunk');
      if(view.getUint32(pos+4)===0x49454e44)return new Blob([bytes.subarray(0,pos),...chunks,bytes.subarray(pos)],{type:'image/png'});
      pos+=12+len;
    }
    throw Error('PNG end chunk missing');
  }

  async takeSnapshot(mode){
    if(this.snapshotBusy||this.recording||simulation.state!==2||!['full','clean'].includes(mode))return;
    this.snapshotBusy=true;
    const wasPaused=simulation.isPaused,settings=this.settingsPanel.elt,canvas=document.getElementById('sy-world');
    settings.classList.remove('active');
    this.armed=null;this.syncInterventions();
    simulation.isPaused=true;
    document.body.classList.add('sy-snapshot-busy');
    const capturedAt=new Date(),t=Math.floor(simulation.timer),name='sy-01_g'+String(simulation.maxGenerations).padStart(2,'0')+'_'+String(Math.floor(t/60)).padStart(2,'0')+'m'+String(t%60).padStart(2,'0')+'s_'+(simulation.prey.length+simulation.predators.length)+'-agents_'+mode+'.png';
    // Start privileged operations during the original click, before asynchronous rendering.
    let resolvePNG,rejectPNG;
    const png=new Promise((resolve,reject)=>{resolvePNG=resolve;rejectPNG=reject;});
    png.catch(()=>{});
    let clipboard=null,picker=null,captured=false;
    try{
      if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
        clipboard=navigator.clipboard.write([new ClipboardItem({'image/png':png})]).then(()=>true,error=>{console.warn('Snapshot clipboard:',error);return false;});
      }
    }catch(error){console.warn('Snapshot clipboard:',error);}
    try{
      if(typeof window.showSaveFilePicker==='function'){
        picker=window.showSaveFilePicker({suggestedName:name,types:[{description:'PNG image',accept:{'image/png':['.png']}}]}).then(handle=>({handle}),error=>({error}));
      }
    }catch(error){console.warn('Snapshot picker:',error);}
    try{
      this.lastHUDUpdate=undefined;
      redraw();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(document.fonts?.ready)await document.fonts.ready;
      const scale=Math.min(2,Math.sqrt(16777216/Math.max(1,innerWidth*innerHeight)),4096/Math.max(innerWidth,innerHeight));
      const w=Math.round((mode==='clean'?canvas.width:innerWidth)*scale),h=Math.round((mode==='clean'?canvas.height:innerHeight)*scale);
      let result;
      if(mode==='clean'){
        result=document.createElement('canvas');result.width=w;result.height=h;
        const ctx=result.getContext('2d');ctx.drawImage(canvas,0,0,w,h);
         this.drawSnapshotFooter(ctx,w,h,simulation,capturedAt);
      }else{
        if(typeof html2canvas!=='function')throw Error('Snapshot renderer unavailable');
        result=await html2canvas(document.body,{scale,width:innerWidth,height:innerHeight,windowWidth:innerWidth,windowHeight:innerHeight,scrollX:0,scrollY:0,backgroundColor:Config.theme[this.theme].background,logging:false,useCORS:true,ignoreElements:el=>el===settings||el.id==='sy-onboarding'||el.classList?.contains('sy-toast')||el.classList?.contains('sy-record-indicator'),onclone:doc=>{doc.body.classList.remove('sy-hud-hidden');doc.querySelectorAll('.sy-snapshot-busy').forEach(el=>el.classList.remove('sy-snapshot-busy'));}});
      }
      let blob=await new Promise((resolve,reject)=>result.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed')),'image/png'));
      const mapMode=simulation.observationMode||'none',mapLabel=mapMode==='none'?'Ecosystem':UIManager.mapModes.find(m=>m.key===mapMode)?.label||mapMode;
      try{blob=await UIManager.embedSnapshotMetadata(blob,{
        Title:'SY-01 / '+mapLabel,Author:'Pax Red',Copyright:'© '+capturedAt.getFullYear()+' VRSM Labs',
        Software:'SY-01 v'+Config.version,'Creation Time':capturedAt.toISOString(),
        Source:'https://simulation01.vrsm.cc/',Description:'Artificial life and emergent intelligence simulation snapshot',
        'Simulation Seed':simulation.runSeed,'Prey':simulation.prey.length,'Predators':simulation.predators.length,
        'Elapsed Seconds':simulation.timer.toFixed(3),'Generation':simulation.maxGenerations,'Observation Mode':mapMode,'Snapshot Mode':mode
      });}catch(error){console.warn('Snapshot metadata:',error);}
      resolvePNG(blob);captured=true;
      simulation.isPaused=wasPaused;document.body.classList.remove('sy-snapshot-busy');if(!wasPaused)loop();else redraw();
      let saved=false,downloaded=false,cancelled=false,saveFailed=false;
      const choice=picker?await picker:null;
      if(choice?.handle){
        try{const stream=await choice.handle.createWritable();await stream.write(blob);await stream.close();saved=true;}
        catch(error){console.error('Snapshot save:',error);saveFailed=true;}
      }else if(choice?.error?.name==='AbortError'){cancelled=true;}
      else{
        const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);downloaded=true;
      }
      let copied=clipboard?await clipboard:false;
      if(!copied&&navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
        try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);copied=true;}catch(error){console.warn('Snapshot clipboard retry:',error);}
      }
      const resultLabel=saved?'SNAPSHOT SAVED':downloaded?'SNAPSHOT DOWNLOAD REQUESTED':cancelled?'SAVE CANCELLED':saveFailed?'SNAPSHOT SAVE FAILED':'SNAPSHOT NOT SAVED';
      this.showWarning(resultLabel+(copied?' · COPIED TO CLIPBOARD':' · CLIPBOARD UNAVAILABLE'),{kind:'guidance',message:resultLabel+(copied?' · COPIED TO CLIPBOARD':' · CLIPBOARD UNAVAILABLE')});
    }catch(error){rejectPNG(error);console.error(error);this.showWarning('SNAPSHOT FAILED');}
    finally{this.snapshotBusy=false;document.body.classList.remove('sy-snapshot-busy');if(!captured){simulation.isPaused=wasPaused;if(!wasPaused)loop();else redraw();}}
  }

  downloadResearch(format='json'){
    const data=simulation.exportResearch(),stamp=Date.now();
    const csv=format!=='json';
    const contents=csv?Simulation.researchCSV(data,format):JSON.stringify(data,null,2);
    const url=URL.createObjectURL(new Blob([csv?'\uFEFF':'',contents],{type:csv?'text/csv;charset=utf-8':'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='SY-01-'+(csv?format:'research')+'-'+stamp+(csv?'.csv':'.json');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  openResearch(){
    if(document.getElementById('sy-restart-confirm'))return;
    const wasRunning=simulation.state===2&&!simulation.isPaused;
    if(wasRunning){simulation.isPaused=true;try{soundManager.pause();}catch(e){}}
    const theme=Config.theme[Config.theme.current],el=document.createElement('div');el.id='sy-restart-confirm';el.className='sy-research-overlay';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.setAttribute('aria-labelledby','sy-research-title');
    el.style.setProperty('--research-bg',theme.background);el.style.setProperty('--research-fg',theme.text);
    el.innerHTML='<section><header class="sy-research-heading"><h2 id="sy-research-title">RESEARCH</h2><button type="button" data-close aria-label="Close research" title="Close"><span aria-hidden="true">×</span></button></header><p>Start a seeded experiment using current simulation settings. This replaces the current run.</p><form><label>Seed<input name="seed" type="number" min="0" max="4294967295" step="1" required></label><label>Initial prey<input name="prey" type="number" min="0" max="800" step="1" required></label><label>Initial predators<input name="predators" type="number" min="0" max="200" step="1" required></label><small>Same seed, viewport, parameters and interventions are required for reproduction.</small><div role="status" data-error></div><button type="submit">START EXPERIMENT</button></form><div class="sy-research-exports"><h3>EXPORT CURRENT RUN</h3><button data-export="json">COMPLETE DATA · JSON</button><button data-export="history">POPULATION HISTORY · CSV</button><button data-export="genealogy">GENEALOGY · CSV</button><button data-export="agents">LIVING AGENTS · CSV</button><button data-export="genetics">GENETIC DIVERSITY · CSV</button></div></section>';
    document.body.appendChild(el);
    const form=el.querySelector('form'),setup=simulation.runSetup||{};
    form.elements.seed.value=setup.seed??Math.floor(Math.random()*4294967296);
    form.elements.prey.value=setup.preyRequested??100;form.elements.predators.value=setup.predatorsRequested??17;
    const close=()=>{el.remove();document.removeEventListener('keydown',key);if(wasRunning){simulation.isPaused=false;loop();try{soundManager.resume();}catch(e){}}};
    const key=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',key);
    el.querySelector('[data-close]').onclick=close;
    for(const button of el.querySelectorAll('[data-export]'))button.onclick=()=>{try{this.downloadResearch(button.dataset.export);el.querySelector('[data-error]').textContent='Download requested.';}catch(e){el.querySelector('[data-error]').textContent='Export failed.';}};
    form.onsubmit=e=>{e.preventDefault();try{const settings=Simulation.experimentSettings(form.elements.seed.value,form.elements.prey.value,form.elements.predators.value);el.remove();document.removeEventListener('keydown',key);simulation.start(settings);this.updateVisibility(2);this.settingsPanel?.elt.classList.remove('active');const icon=document.querySelector('#btn-pause i');if(icon){icon.classList.remove('ph-play');icon.classList.add('ph-pause');}}catch(e){el.querySelector('[data-error]').textContent=e.message;}};
  }
  confirmRestart(){
    if(document.getElementById('sy-restart-confirm'))return;
    const wasPaused=simulation.isPaused, wasRunning=simulation.state===2;
    if(wasRunning&&!wasPaused){simulation.isPaused=true;try{soundManager.pause();}catch(e){console.warn(e);}}
    const theme=Config.theme[Config.theme.current],el=document.createElement('div');
    el.id='sy-restart-confirm';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.style.cssText='position:fixed;inset:0;z-index:2147483647;pointer-events:auto;display:grid;place-items:center;background:rgba(0,0,0,.32);padding:24px;';
    el.innerHTML=`<section style="width:100%;max-width:330px;box-sizing:border-box;padding:24px;background:${theme.background};color:${theme.text};border:1px solid #8886;border-radius:4px;font-size:13px;line-height:1.55"><h2 style="margin:0 0 12px;font-size:18px;letter-spacing:1px">RESTART SIMULATION?</h2><p>Current organisms, lineages and progress will be lost. A new ecosystem will be generated.</p><div style="display:flex;gap:8px;margin-top:22px"><button data-cancel style="flex:1;padding:10px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer">CANCEL</button><button data-restart style="flex:1;padding:10px;border:1px solid currentColor;background:${theme.text};color:${theme.background};cursor:pointer">RESTART</button></div></section>`;
    document.body.appendChild(el);
    const cancel=()=>{el.remove();document.removeEventListener('keydown',key);if(wasRunning&&!wasPaused){simulation.isPaused=false;loop();try{soundManager.resume();}catch(e){console.warn(e);}}};
    const key=e=>{if(e.key==='Escape')cancel();};
    document.addEventListener('keydown',key);
    el.querySelector('[data-cancel]').onclick=cancel;
    el.querySelector('[data-restart]').onclick=()=>{el.remove();document.removeEventListener('keydown',key);simulation.start();const icon=document.querySelector('#btn-pause i');if(icon){icon.classList.remove('ph-play');icon.classList.add('ph-pause');}};
    el.querySelector('[data-cancel]').focus();
  }

  createControls() {
    this.controlsDiv = createDiv(`
      <button class="control-btn" id="btn-pause" title="Pause"><i class="ph ph-pause"></i></button>
      <button class="control-btn" id="btn-reset" title="Reset"><i class="ph ph-arrow-counter-clockwise"></i></button>
      <button class="control-btn" id="btn-theme" title="Theme"><i class="ph ph-sun"></i></button>
    `);
    this.controlsDiv.class('controls-container pointer-events-auto');
    this.controlsDiv.parent(this.uiContainer);
    this.controlsDiv.style('position', 'absolute');
    this.controlsDiv.style('bottom', '40px');
    this.controlsDiv.style('left', '50%');
    this.controlsDiv.style('transform', 'translateX(-50%)');

    setTimeout(() => {
        document.getElementById('btn-pause').onclick = () => {
            soundManager.playClick();
            simulation.togglePause();
            this.syncToolbarState?.();
            const icon = document.querySelector('#btn-pause i');
            if (simulation.isPaused) {
                icon.classList.replace('ph-pause', 'ph-play');
            } else {
                icon.classList.replace('ph-play', 'ph-pause');
            }
        };
        document.getElementById('btn-reset').onclick = (event) => { event.preventDefault();event.stopPropagation();this.confirmRestart();try{soundManager.playClick();}catch(e){console.warn(e);} };
        document.getElementById('btn-theme').onclick = () => {
            soundManager.playClick();
            this.toggleTheme();
        };
    }, 100);
  }

  createTouchControls(){
    this.placement='random';this.quantity=1;this.armed=null;
    this.touchBar=createDiv('<div class="sy-intervention-options"><div class="sy-intervention-placement"><button type="button" data-placement="random" aria-pressed="true" title="Introduce at random valid positions"><i class="ph ph-shuffle"></i> RANDOM</button><button type="button" data-placement="manual" aria-pressed="false" title="Arm placement on the map"><i class="ph ph-crosshair"></i> MANUAL</button></div><div class="sy-intervention-quantity"><button type="button" data-quantity="1" aria-pressed="true">×1</button><button type="button" data-quantity="5" aria-pressed="false">×5</button><button type="button" data-quantity="10" aria-pressed="false">×10</button></div></div><div class="sy-intervention-actions"><button type="button" data-spawn="prey" aria-pressed="false"><span class="sy-action-title"><span class="touch-dot prey"></span>+ PREY</span><small id="touch-prey-count"></small></button><button type="button" data-spawn="predator" aria-pressed="false"><span class="sy-action-title"><span class="touch-dot predator"></span>+ PREDATOR</span><small id="touch-predator-count"></small></button><button type="button" id="touch-remove"><span class="sy-action-title"><i class="ph ph-minus-circle"></i> REMOVE</span><small>RANDOM</small></button></div><div class="sy-intervention-status" role="status"></div>');
    this.touchBar.class('sy-intervention-tray pointer-events-auto');this.touchBar.elt.hidden=true;this.touchBar.parent(this.uiContainer);
    const root=this.touchBar.elt;
    const panel=document.createElement('div');panel.className='sy-intervention-content';panel.id='sy-intervention-content';
    for(const child of Array.from(root.children))panel.appendChild(child);
    const guide=document.createElement('p');guide.className='sy-intervention-guide';guide.textContent='Intervene in the ecosystem using your limited samples.';
    const modeHint=document.createElement('p');modeHint.className='sy-intervention-hint';
    panel.prepend(guide);
    panel.querySelector('.sy-intervention-options').after(modeHint);
    const handle=document.createElement('button');handle.type='button';handle.className='sy-intervention-handle';handle.setAttribute('aria-controls',panel.id);
    handle.innerHTML='<i class="ph ph-caret-down" aria-hidden="true"></i>';
    root.append(panel,handle);
    this.interventionExpanded=true;
    const setExpanded=open=>{
      this.interventionExpanded=!!open;
      panel.hidden=!open;root.classList.toggle('sy-intervention-collapsed',!open);
      handle.setAttribute('aria-expanded',String(!!open));handle.setAttribute('aria-label',open?'Collapse intervention controls':'Expand intervention controls');handle.title=open?'Collapse intervention controls':'Expand intervention controls';
      handle.querySelector('i').className=open?'ph ph-caret-down':'ph ph-caret-up';
      if(!open&&this.armed){this.armed=null;this.syncInterventions();}
      this.layoutMobile?.();
    };
    handle.onclick=()=>{soundManager.playClick();setExpanded(!this.interventionExpanded);};
    setExpanded(true);

    for(const button of root.querySelectorAll('[data-placement]'))button.onclick=()=>{this.placement=button.dataset.placement;this.armed=null;this.syncInterventions();soundManager.playClick();};
    for(const button of root.querySelectorAll('[data-quantity]'))button.onclick=()=>{this.quantity=Number(button.dataset.quantity);this.syncInterventions();soundManager.playClick();};
    for(const button of root.querySelectorAll('[data-spawn]'))button.onclick=()=>{
      if(simulation.state!==2)return;const species=button.dataset.spawn;soundManager.playClick();
      if(this.placement==='manual'){this.armed=this.armed===species?null:species;this.syncInterventions();}
      else this.intervene(species);
    };
    const remove=root.querySelector('#touch-remove'),holdMs=1000;
    remove.title='Tap to remove random organisms; hold for 1 second to remove all and end the run.';
    let holdTimer=null,pointer=null,held=false,startX=0,startY=0;
    const cancelHold=()=>{clearTimeout(holdTimer);holdTimer=null;pointer=null;remove.classList.remove('sy-remove-holding');};
    remove.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||remove.disabled||this.placement!=='random')return;
      cancelHold();held=false;pointer=e.pointerId;startX=e.clientX;startY=e.clientY;
      remove.classList.add('sy-remove-holding');
      holdTimer=setTimeout(()=>{
        if(pointer===null||remove.disabled||this.placement!=='random'||simulation.state!==2||root.hidden||!this.interventionExpanded||this.hudHidden){cancelHold();return;}
        held=true;cancelHold();this.armed=null;this.syncInterventions();
        soundManager.playClick();
        simulation.removeAllAgents();
        this.update(simulation.prey.length,simulation.predators.length,simulation.timer);
        if(simulation.isPaused)redraw();
      },holdMs);
    });
    remove.addEventListener('pointermove',e=>{if(pointer===e.pointerId&&Math.hypot(e.clientX-startX,e.clientY-startY)>12){held=true;cancelHold();}});
    window.addEventListener('pointerup',e=>{if(pointer===e.pointerId)cancelHold();},true);
    window.addEventListener('pointercancel',e=>{if(pointer===e.pointerId){held=true;cancelHold();}},true);
    remove.addEventListener('pointerleave',()=>{if(pointer!==null){held=true;cancelHold();}});
    window.addEventListener('blur',()=>{if(pointer!==null){held=true;cancelHold();}});
    remove.onclick=e=>{if(held&&e.detail!==0){held=false;return;}held=false;soundManager.playClick();if(this.placement==='manual'){this.armed=this.armed==='remove'?null:'remove';this.syncInterventions();}else{this.armed=null;this.intervene('remove');}};
    this.touchAbout=document.createElement('button');this.touchAbout.className='control-btn sy-touch-about';this.touchAbout.title='About';this.touchAbout.setAttribute('aria-label','About SY-01');this.touchAbout.innerHTML='<i class="ph ph-info"></i>';this.touchAbout.onclick=()=>{soundManager.playClick();this.showAbout();};this.controlsDiv.elt.appendChild(this.touchAbout);
    this.statsCard.elt.id='sy-stats-card';
    const card=this.statsCard.elt;
    const details=document.createElement('div');details.className='sy-stats-details';details.id='sy-population-details';
    for(const child of Array.from(card.children).slice(2))details.appendChild(child);
    const summary=document.createElement('button');summary.type='button';summary.className='sy-population-summary';summary.setAttribute('aria-controls',details.id);
    for(const child of Array.from(card.children))summary.appendChild(child);
    card.append(summary,details);this.populationSummary=summary;
    const expand=document.createElement('button');expand.className='sy-stats-expand';expand.type='button';expand.innerHTML='<i class="ph ph-caret-down" aria-hidden="true"></i>';expand.setAttribute('aria-expanded','false');expand.setAttribute('aria-controls',details.id);card.appendChild(expand);
    this.bindStatsExpansion(card,details,expand,!mobileControls());
    this.syncInterventions();
    this.touchUrl=createDiv('<a href="https://simulation01.vrsm.cc">simulation01.vrsm.cc</a>');this.touchUrl.class('sy-touch-url pointer-events-auto');this.touchUrl.parent(this.uiContainer);
    this.guidanceDiv?.elt?.classList.add('sy-desktop-guide');
    this.footerDiv?.elt?.classList.add('sy-desktop-footer');
  }

  syncInterventions(){
    const root=this.touchBar?.elt;if(!root)return;
    for(const b of root.querySelectorAll('[data-placement]'))b.setAttribute('aria-pressed',String(b.dataset.placement===this.placement));
    for(const b of root.querySelectorAll('[data-quantity]')){b.disabled=this.armed==='remove';b.setAttribute('aria-pressed',String(Number(b.dataset.quantity)===this.quantity&&this.armed!=='remove'));}
    for(const b of root.querySelectorAll('[data-spawn]'))b.setAttribute('aria-pressed',String(b.dataset.spawn===this.armed));
    const remove=root.querySelector('#touch-remove'),manual=this.placement==='manual';
    remove.setAttribute('aria-pressed',String(this.armed==='remove'));
    remove.querySelector('small').textContent=manual?'MANUAL':'RANDOM';
    remove.title=manual?'Select individual organisms to remove.':'Tap to remove random organisms; hold for 1 second to remove all and end the run.';
    if(this.armed!=='remove')this.removalPointer=null;
    const hint=root.querySelector('.sy-intervention-hint');
    if(hint)hint.textContent=this.placement==='random'?'Choose a species to place samples at random locations.':'Choose an action, then tap or click the map.';
    root.querySelector('.sy-intervention-status').textContent=this.armed==='remove'?'SELECT ORGANISM TO REMOVE · ESC TO CANCEL':this.armed?'PLACE '+this.quantity+' '+this.armed.toUpperCase()+' · TAP MAP · ESC TO CANCEL':'';
    document.getElementById('sy-world')?.classList.toggle('placement-armed',!!this.armed);
  }
  removeTarget(agent){
    if(this.placement!=='manual'||this.armed!=='remove'||simulation.state!==2||this.snapshotBusy||this.hudHidden||document.getElementById('sy-restart-confirm')||document.getElementById('about-overlay')?.classList.contains('visible'))return 0;
    const count=simulation.removeSpecificAgent(agent);
    this.update(simulation.prey.length,simulation.predators.length,simulation.timer);
    if(simulation.isPaused)redraw();
    return count;
  }
  intervene(species,point=null){
    if(simulation.state!==2||document.getElementById('sy-restart-confirm')||document.getElementById('about-overlay')?.classList.contains('visible'))return 0;
    const count=simulation.observerBatch(species,this.quantity,point);
    this.armed=null;this.syncInterventions();
    if(count&&species!=='remove')soundManager.playSpawn();
    if(simulation.isPaused)redraw();
    this.update(simulation.prey.length,simulation.predators.length,simulation.timer);
    return count;
  }
  createWorkstation(){
    const bar=document.createElement('header');bar.className='sy-global-bar';bar.hidden=true;
    bar.innerHTML='<strong class="sy-global-brand">SY-01</strong><div class="sy-global-metrics"><span><i class="touch-dot prey"></i><b id="global-prey">0</b></span><span><i class="touch-dot predator"></i><b id="global-pred">0</b></span><span id="global-gen">G1</span><span class="sy-global-food" id="global-food">FOOD —</span></div><span class="sy-global-time" id="global-time">00:00</span><div class="sy-global-controls"></div>';
    this.uiContainer.elt.appendChild(bar);this.globalBar=bar;
    const controls=bar.querySelector('.sy-global-controls');
    const center=document.createElement('div');center.className='sy-global-center';
    const right=document.createElement('div');right.className='sy-global-right';
    const shortcut=(icon,label)=>{const b=document.createElement('button');b.type='button';b.className='control-btn sy-desktop-shortcut';b.title=label;b.setAttribute('aria-label',label);b.innerHTML='<i class="ph '+icon+'" aria-hidden="true"></i>';return b;};
    const snapshot=shortcut('ph-camera','Snapshot'),hud=shortcut('ph-eye-slash','Hide HUD');
    snapshot.setAttribute('aria-expanded','false');
    const menu=document.createElement('div');menu.className='sy-quick-snapshot';menu.hidden=true;
    menu.innerHTML='<button type="button" data-quick-snapshot="full"><i class="ph ph-camera"></i><span class="sy-snapshot-copy">With HUD<small>Exports the current view with interface elements exactly as shown on screen.</small></span></button><button type="button" data-quick-snapshot="clean"><i class="ph ph-image"></i><span class="sy-snapshot-copy">Clean<small>Exports the simulation without interface elements. Active map tool modes and overlays are retained.</small></span></button>';
    const closeSnapshot=()=>{menu.hidden=true;snapshot.setAttribute('aria-expanded','false');};
    this.closeQuickSnapshot=closeSnapshot;
    snapshot.onclick=()=>{if(this.snapshotBusy||this.recording)return;soundManager.playClick();if(!menu.hidden){closeSnapshot();return;}this.closeEvents?.();this.settingsPanel?.elt.classList.remove('active');menu.hidden=false;snapshot.setAttribute('aria-expanded','true');};
    for(const b of menu.querySelectorAll('[data-quick-snapshot]'))b.onclick=()=>{closeSnapshot();soundManager.playClick();this.takeSnapshot(b.dataset.quickSnapshot);};
    hud.onclick=()=>{closeSnapshot();soundManager.playClick();this.setHudHidden(true);};
    document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!snapshot.contains(e.target))closeSnapshot();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSnapshot();});
    center.append(this.controlsDiv.elt,this.musicToggleBtn.elt);
    right.append(snapshot,hud,this.settingsBtn.elt,menu);
    controls.append(center,right);
    this.settingsBtn.elt.title='Settings';this.musicToggleBtn.elt.title='Toggle music';
    this.hudShortcut=hud;
    this.syncToolbarState=()=>{
      const set=(el,key,value)=>{if(el&&el.getAttribute(key)!==String(!!value))el.setAttribute(key,String(!!value));};
      set(this.settingsBtn?.elt,'aria-expanded',this.settingsPanel?.elt.classList.contains('active'));
      set(document.getElementById('btn-pause'),'aria-pressed',simulation.isPaused);
      set(document.getElementById('btn-theme'),'aria-pressed',this.theme==='dark');
      set(this.musicToggleBtn?.elt,'aria-pressed',!soundManager.isMusicPaused);
      set(this.hudShortcut,'aria-pressed',this.hudHidden);
    };
    this.toolbarStateObserver=new MutationObserver(()=>this.syncToolbarState());
    this.toolbarStateObserver.observe(this.settingsPanel.elt,{attributes:true,attributeFilter:['class']});
    this.syncToolbarState();
    const analytics=document.createElement('button');analytics.type='button';analytics.className='sy-mobile-analytics control-btn';analytics.innerHTML='<i class="ph ph-chart-line" aria-hidden="true"></i>';analytics.setAttribute('aria-label','Ecology and map modes');analytics.setAttribute('aria-controls','sy-stats-card');analytics.setAttribute('aria-expanded','false');this.analyticsButton=analytics;controls.prepend(analytics);
    this.analyticsOpen=false;
    this.populationSummary?.setAttribute('aria-expanded',String(!mobileControls()));
    analytics.onclick=()=>{this.setAnalytics(!this.analyticsOpen);try{soundManager.playClick();}catch(e){}};
    this.settingsBtn.elt.addEventListener('click',()=>{closeSnapshot();this.closeEvents?.();if(mobileControls())this.setAnalytics(false);});
    const card=this.statsCard.elt;
    const modeTitle=document.createElement('div');modeTitle.className='sy-mobile-map-title';modeTitle.textContent='MAP MODES';card.appendChild(modeTitle);
    this.layoutMobile=()=>{
      const mobile=mobileControls();
      if(mobile)closeSnapshot();
      if(mobile){if(this.mapDock.parentElement!==card)card.appendChild(this.mapDock);}
      else if(this.mapDock.parentElement!==document.body)document.body.appendChild(this.mapDock);
      this.populationSummary?.setAttribute('aria-expanded',String(mobile?this.analyticsOpen:card.classList.contains('expanded')));
      card.classList.toggle('sy-mobile-drawer',mobile);card.classList.toggle('sy-analytics-open',mobile&&this.analyticsOpen);
      const r=bar.getBoundingClientRect();document.body.style.setProperty('--global-bar-bottom',Math.round(r.bottom)+'px');
      if(typeof layoutWorldViewport==='function')layoutWorldViewport();
      const tray=this.touchBar.elt.getBoundingClientRect();document.body.style.setProperty('--intervention-top',Math.round(tray.top)+'px');
      this.layoutMapDock();this.layoutToast();
    };
    window.addEventListener('resize',this.layoutMobile);
    if(typeof ResizeObserver!=='undefined'){this.workstationObserver=new ResizeObserver(this.layoutMobile);this.workstationObserver.observe(bar);this.workstationObserver.observe(this.touchBar.elt);}
    this.layoutMobile();
  }

  setAnalytics(open){
    if(open)this.closeEvents?.();
    this.analyticsOpen=!!open;
    if(mobileControls())this.populationSummary?.setAttribute('aria-expanded',String(this.analyticsOpen));
    this.analyticsButton?.setAttribute('aria-expanded',String(this.analyticsOpen));
    this.statsCard?.elt.classList.toggle('sy-analytics-open',this.analyticsOpen);
    if(open&&mobileControls()){this.settingsPanel?.elt.classList.remove('active');if(typeof inspector!=='undefined'&&inspector){inspector.selected=null;inspector.familyId=null;inspector.panel.style.display='none';}}
    this.layoutMobile?.();
  }
  bindStatsExpansion(card,details,button,initialOpen=false){
    let open=initialOpen,lastPointer=-Infinity;
    const sync=()=>{
      card.classList.toggle('expanded',open);
      button.innerHTML='<i class="ph ph-caret-'+(open?'up':'down')+'" aria-hidden="true"></i>';
      button.setAttribute('aria-label',open?'Collapse population index':'Expand population index');
      button.title=open?'Collapse population index':'Expand population index';
      button.setAttribute('aria-expanded',String(open));
      details.dataset.open=String(open);
      if(!mobileControls())this.populationSummary?.setAttribute('aria-expanded',String(open));
      if(typeof uiManager!=='undefined')uiManager?.layoutMapDock?.();
    };
    const toggle=()=>{
      open=!open;sync();
      try{soundManager.playClick();}catch(e){console.warn(e);}
    };
    sync();
    this.populationSummary.onclick=e=>{e.stopPropagation();if(mobileControls()){this.setAnalytics(!this.analyticsOpen);try{soundManager.playClick();}catch(e){}}else toggle();};
    button.addEventListener('pointerdown',e=>{e.stopPropagation();});
    button.addEventListener('pointerup',e=>{if(e.button>0||e.isPrimary===false)return;e.preventDefault();e.stopPropagation();lastPointer=performance.now();toggle();});
    button.addEventListener('click',e=>{e.stopPropagation();if(performance.now()-lastPointer<700)return;toggle();});
  }

  static mapModes=[
    {key:'none',icon:'ph-eye-slash',label:'Off',detail:'Original map appearance. Hide all observational markings without changing the simulation.'},
    {key:'communities',icon:'ph-users-three',label:'Communities',detail:'Matching rings and identifiers show observed social groups. H = prey herd, P = predator pack. Membership changes as relationships develop.'},
    {key:'specializations',icon:'ph-sparkle',label:'Specializations',detail:'Learned dominant skills: D defender, E explorer, G guardian, F gatherer, H hunter, S scout, B builder. Roles can change during life.'},
    {key:'family',icon:'ph-git-branch',label:'Family',detail:'Select an organism using population inspection. Lines show living relatives: P parents, GP grandparents, C offspring. SELF marks the selected organism.'},
    {key:'genetics',icon:'ph-dna',label:'Genetic clusters',detail:'G = prey, g = predator. Rings identify sampled genetic similarity across inherited traits. Cluster ranks update every five simulated seconds; they are not fixed subspecies.'},
    {key:'territories',icon:'ph-flag',label:'Territorial influence',detail:'Community-colored regions show occupancy over the last five simulated minutes, weighted toward recent samples. Dissolved communities fade gradually. Weak or contested areas remain unmarked. Colors represent influence, not ownership.',legend:'COMMUNITY INFLUENCE · LAST 5 MIN'},
    {key:'density',icon:'ph-stack',label:'Population density',detail:'Current organism counts sampled each simulated second on a spatial grid. Smoothed colors are relative to the current peak, not absolute density.',legend:'DENSITY · LIVE',gradient:'linear-gradient(90deg,#f9df82,#d84421)'},
    {key:'condition',icon:'ph-heartbeat',label:'Biological condition',detail:'Organism rings show an equally weighted mean of health, energy and inverse stress, normalized to 0–100%. Original species colors remain visible.',legend:'CONDITION · 0–100%',gradient:'linear-gradient(90deg,#cf2929,#d4bd24,#24a124)'},
    {key:'mortality',icon:'ph-crosshair',label:'Mortality',detail:'Accumulated recorded deaths from all causes, including observer removals. Smoothed intensity is relative to the highest observed concentration since run start.',legend:'DEATHS · FULL RUN',gradient:'linear-gradient(90deg,#f7a1b5,#ba3024)'},
    {key:'activity',icon:'ph-footprints',label:'Activity',detail:'Accumulated sampled movement distance since run start. Paths are approximated between one-second samples; stationary organisms add no movement. Intensity is relative to the run peak.',legend:'MOVEMENT · FULL RUN',gradient:'linear-gradient(90deg,#9ac9ed,#146e9e)'}
  ];
  static nextMapMode(current,requested){
    return this.mapModes.some(m=>m.key===requested)?(current===requested?'none':requested):current||'none';
  }
  createObservationDock(){
    const dock=document.createElement('div');dock.id='sy-mapmode-dock';dock.className='sy-mapmode-dock';dock.setAttribute('role','group');dock.setAttribute('aria-label','Map modes');dock.hidden=true;
    const tip=document.createElement('div');tip.className='sy-mapmode-tip';tip.id='sy-mapmode-tip';tip.setAttribute('role','tooltip');tip.hidden=true;
    const heading=document.createElement('strong'),detail=document.createElement('span');tip.append(heading,detail);
    const buttons=[];
    const legend=document.createElement('div');legend.className='sy-mapmode-legend';legend.hidden=true;
    const legendTitle=document.createElement('span'),scale=document.createElement('div');scale.className='sy-mapmode-scale';
    const low=document.createElement('small'),bar=document.createElement('i'),high=document.createElement('small');scale.append(low,bar,high);legend.append(legendTitle,scale);
    const show=m=>{heading.textContent=m.label;detail.textContent=m.detail;tip.hidden=false;};
    const hide=()=>{tip.hidden=true;};
    const sync=()=>{const mode=simulation.observationMode||'none';for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
      const m=UIManager.mapModes.find(x=>x.key===mode);legend.hidden=!m?.legend;legendTitle.textContent=mode==='territories'&&!simulation.observationMap?.territoryVisible?'ACCUMULATING TERRITORIAL DATA…':m?.legend||'';scale.hidden=!m?.gradient;
      bar.style.background=m?.gradient||'';low.textContent=mode==='condition'?'0%':'Low';high.textContent=mode==='condition'?'100%':'High';};
    for(const m of UIManager.mapModes){
      const b=document.createElement('button');b.type='button';b.className='sy-mapmode-btn';b.dataset.mode=m.key;b.setAttribute('aria-label',m.label);b.setAttribute('aria-description',m.detail);b.innerHTML='<i class="ph '+m.icon+'" aria-hidden="true"></i>';
      b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(m);});
      b.addEventListener('pointerleave',hide);b.addEventListener('focus',()=>show(m));b.addEventListener('blur',hide);
      b.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
      b.onclick=()=>{simulation.observationMode=UIManager.nextMapMode(simulation.observationMode||'none',m.key);sync();if(simulation.observationMode==='family'){hide();clearTimeout(this.mapTipTimer);if(!inspector.selected||inspector.selected.removed){this.toastQueue=this.toastQueue.filter(item=>item.kind!=='guidance'||!item.mode);const message=inspector.active()?'Select an organism to view its family.':'Enable population inspection to select an organism.';this.showWarning(message,{kind:'guidance',mode:'family',message});}if(mobileControls())this.setAnalytics(false);}else if(simulation.observationMode==='communities'&&!simulation.communities?.length){hide();clearTimeout(this.mapTipTimer);this.toastQueue=this.toastQueue.filter(item=>item.kind!=='guidance'||!item.mode);const message='Give organisms time to form social bonds and establish communities.';this.showWarning(message,{kind:'guidance',mode:'communities',message});if(mobileControls())this.setAnalytics(false);}else if(simulation.observationMode==='territories'&&!simulation.observationMap?.territoryVisible){hide();clearTimeout(this.mapTipTimer);this.toastQueue=this.toastQueue.filter(item=>item.kind!=='guidance'||!item.mode);const message='Give organisms time to form communities and establish territorial patterns.';this.showWarning(message,{kind:'guidance',mode:'territories',message});if(mobileControls())this.setAnalytics(false);}else if(mobileControls()){show(UIManager.mapModes.find(x=>x.key===simulation.observationMode));clearTimeout(this.mapTipTimer);this.mapTipTimer=setTimeout(hide,5000);}try{soundManager.playClick();}catch(e){}if(simulation.isPaused)redraw();};
      buttons.push(b);dock.appendChild(b);
    }
    dock.append(legend,tip);document.body.appendChild(dock);this.mapDock=dock;this.syncMapDock=sync;
    this.layoutMapDock=()=>{
      if(dock.hidden)return;
      if(mobileControls()){dock.style.top='';dock.style.left='';dock.style.width='';return;}
      const r=this.statsCard.elt.getBoundingClientRect();
      dock.style.top=Math.round(r.bottom+6)+'px';
      dock.style.left=Math.round(r.left)+'px';
      dock.style.width=Math.round(r.width)+'px';
    };
    if(typeof ResizeObserver!=='undefined'){this.mapDockObserver=new ResizeObserver(this.layoutMapDock);this.mapDockObserver.observe(this.statsCard.elt);}
    window.addEventListener('resize',this.layoutMapDock);sync();
  }

  createEventsPanel(){
    const button=document.createElement('button');button.type='button';button.className='control-btn sy-events-trigger';button.title='Events';button.setAttribute('aria-label','Open events');button.setAttribute('aria-expanded','false');button.innerHTML='<i class="ph ph-list-bullets" aria-hidden="true"></i>';
    this.settingsBtn.elt.before(button);
    const panel=document.createElement('aside');panel.className='sy-events-panel';panel.hidden=true;panel.setAttribute('aria-label','Simulation events');
    panel.innerHTML='<header><strong>EVENTS</strong><span data-event-count></span><button type="button" data-close aria-label="Close events"><i class="ph ph-x"></i></button></header><div class="sy-events-filters"><select aria-label="Filter events"><option value="all">All events</option><option value="ecology">Ecology</option><option value="environment">Environment</option><option value="observer">Observer</option><option value="system">System</option></select><button type="button" data-more>SHOW OLDER</button></div><div class="sy-events-list"></div>';
    this.uiContainer.elt.appendChild(panel);this.eventsPanel=panel;this.eventsButton=button;this.eventLimit=100;
    const toggle=open=>{panel.hidden=!open;button.setAttribute('aria-expanded',String(open));if(open){this.setAnalytics(false);this.settingsPanel?.elt.classList.remove('active');this.eventRenderKey=null;this.renderEvents();}};
    this.closeEvents=()=>toggle(false);this.openEvents=()=>toggle(true);
    button.onclick=()=>{soundManager.playClick();toggle(panel.hidden);};
    panel.querySelector('[data-close]').onclick=()=>{soundManager.playClick();toggle(false);};
    panel.querySelector('select').onchange=()=>{this.eventLimit=100;this.eventRenderKey=null;this.renderEvents();};
    panel.querySelector('[data-more]').onclick=()=>{this.eventLimit+=100;this.eventRenderKey=null;this.renderEvents();};
    panel.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false);});
    const coords=document.createElement('div');coords.className='sy-coordinate-readout';coords.hidden=true;this.uiContainer.elt.appendChild(coords);this.coordinateReadout=coords;
  }
  setCoordinates(p){
    if(!this.coordinateReadout)return;
    const visible=p&&simulation.state===2&&!mobileControls()&&!this.hudHidden&&p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height;
    this.coordinateReadout.hidden=!visible;
    if(visible)this.coordinateReadout.textContent='X '+Math.round(p.x)+'  /  Y '+Math.round(p.y);
  }
  renderEvents(){
    const panel=this.eventsPanel;if(!panel||panel.hidden)return;
    const events=simulation.events||[],filter=panel.querySelector('select').value;
    const key=[simulation.runSeed,events.length,filter,this.eventLimit].join(':');if(key===this.eventRenderKey)return;this.eventRenderKey=key;
    const matching=events.filter(e=>filter==='all'||e.kind===filter);
    panel.querySelector('[data-event-count]').textContent=matching.length+' RECORDED';
    panel.querySelector('[data-more]').hidden=matching.length<=this.eventLimit;
    const list=panel.querySelector('.sy-events-list'),opened=new Set([...list.querySelectorAll('details[open]')].map(e=>e.dataset.id)),scroll=list.scrollTop,atTop=scroll<8;
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
    const nodes=matching.slice(-this.eventLimit).reverse().map(e=>{
      const row=el('details','sy-event');row.dataset.id=e.id;row.open=opened.has(String(e.id));
      row.dataset.kind=e.kind;
      const summary=el('summary',''),glyph=el('i','sy-event-icon ph '+({ecology:'ph-leaf',environment:'ph-cube',observer:'ph-hand-pointing',system:'ph-info'}[e.kind]||'ph-info'));
      glyph.setAttribute('aria-hidden','true');
      const heading=el('div','sy-event-heading');heading.append(el('small','sy-event-kind',e.kind.toUpperCase()),el('span','sy-event-title',e.title));
      const end=el('div','sy-event-end');end.append(el('span','sy-event-time',ScientificReport.time(e.time)),el('i','ph ph-caret-down sy-event-caret'));
      summary.append(glyph,heading,end);row.append(summary);
      const body=el('div','sy-event-detail');body.append(el('p','',e.detail));
      if(e.position)body.append(el('p','sy-event-meta','LOCATION / X '+e.position.x+' / Y '+e.position.y));
      if(e.objectId!=null)body.append(el('p','sy-event-meta','OBJECT #'+e.objectId+(e.from?' / FROM '+e.from.x+', '+e.from.y:'')));
      if(e.seed!=null)body.append(el('p','sy-event-meta','SEED '+e.seed+' / '+e.world.width+' × '+e.world.height));
      if(e.prey!=null)body.append(el('p','sy-event-meta',e.prey+' PREY / '+e.predators+' PREDATORS'));
      for(const party of e.parties||[]){const record=simulation.genealogy.get(party.id);const b=el('button','sy-event-party',party.role+' / '+party.name+' · '+party.species+' · #'+party.id+' · G'+party.generation+(record?.death!=null?' · Deceased ('+AgentInspector.deathCause(record.cause)+')':''));b.type='button';b.disabled=!record||simulation.state!==2;b.title=simulation.state!==2?'Organism inspection is available during an active run':'';b.onclick=()=>{this.closeEvents();if(!inspector.active())inspector.setEnabled(true);if(record.agent&&!record.agent.removed)inspector.select(record.agent.position.x,record.agent.position.y,record.agent);else{soundManager.playClick();inspector.openFamily(party.id);}if(simulation.isPaused)redraw();};body.append(b);}
      row.append(body);return row;
    });
    if(!nodes.length)nodes.push(el('p','sy-event-empty','No events recorded in this category.'));
    list.replaceChildren(...nodes);if(!atTop)list.scrollTop=scroll;
  }
  createFooter() {
    this.footerDiv = createDiv(`
      <a href="https://pax.red" target="_blank" class="footer-link pointer-events-auto">PAX RED <svg class="sy-external-arrow" width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M5 4h7v7"/></svg></a>
      <a href="https://github.com/px6/sy-01-prey-vs-predator" target="_blank" class="footer-link pointer-events-auto">GITHUB <svg class="sy-external-arrow" width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M5 4h7v7"/></svg></a>
      <a href="#" id="about-link" class="footer-link pointer-events-auto">ABOUT <i class="ph-bold ph-info footer-arrow"></i></a>
      <span class="sy-build-version">v${Config.version}</span>
    `);
    this.footerDiv.class('footer pointer-events-auto sy-desktop-footer');
    this.footerDiv.parent(this.uiContainer);
    this.footerDiv.style('position', 'absolute');
    this.footerDiv.style('bottom', '24px');
    this.footerDiv.style('left', '24px');
    this.footerDiv.style('display', 'flex');
    this.footerDiv.style('gap', '8px');
    this.footerDiv.style('flex-direction', 'column');
    this.footerDiv.style('align-items', 'flex-start');

    setTimeout(() => {
        const aboutLink = document.getElementById('about-link');
        if (aboutLink) {
            aboutLink.onclick = (e) => {
                e.preventDefault();
                this.showAbout();
            };
        }
    }, 100);
  }

  showAbout() {
      if (!document.getElementById('about-overlay')) {
          this.createAboutOverlay();
      }
      
      const overlay = document.getElementById('about-overlay');
      overlay.classList.add('visible');
      
      this.aboutWasRunning=simulation.state===2&&!simulation.isPaused;
      if (this.aboutWasRunning) {
          document.getElementById('btn-pause').click(); // pause via button so the icon updates too
      }
  }

  static observerControls=[
    ['ph-cursor','Inspect organisms','Click or tap near an organism to open its properties. Click empty terrain to clear selection.'],
    ['ph-shuffle','Random introduction','Select RANDOM, a batch size and a species to introduce samples at valid locations.'],
    ['ph-crosshair','Manual placement','Select MANUAL, choose a species, then click or tap the map. Press Esc to cancel, or tap the armed species again.'],
    ['ph-minus-circle','Remove organisms','Select a batch size and REMOVE to remove random organisms from the population.'],
    ['ph-hand','Move objects','Drag movable square objects to modify the environment. Walls and solid terrain remain fixed.'],
    ['ph-users-three','Map modes','Use the map mode icons in the population panel or mobile analytics drawer to view communities, roles, family or genetic clusters.'],
    ['ph-pause','Pause / resume','Use the top toolbar to pause or resume observation. Inspection and interventions remain available while paused.'],
    ['ph-gear','Settings & research','Adjust parameters, hide the HUD, download snapshots, run seeded experiments and export data. Tap the map to restore a hidden HUD.']
  ];
  static observerControlsMarkup(){
    return this.observerControls.map(([icon,title,description])=>'<div class="sy-about-control"><div class="sy-about-control-icon"><i class="ph '+icon+'" aria-hidden="true"></i></div><div><h4>'+title+'</h4><p>'+description+'</p></div></div>').join('');
  }

  createAboutOverlay() {
      const overlay = createDiv(`
        <div class="about-content">
            <div class="about-header">
                <h2>ABOUT SY-01</h2>
                <button id="close-about" class="icon-btn" type="button" aria-label="Close About"><i class="ph-bold ph-x"></i></button>
            </div>
            <div class="sy-about-intro">
              <p class="sy-about-lead">SY-01 is an experiment in artificial life and emergent intelligence, developed by Pax Red.</p>
              <p>Autonomous prey and predators compete for resources, reproduce through genetic inheritance, learn from experience and develop social relationships in a shared environment.</p>
              <p>Observe how individual decisions, environmental pressures and inherited variation shape populations over time. Seeded experiments and research exports support repeatable observation under controlled settings. The system is experimental, not a validated predictive model of real ecosystems.</p>
            </div>
            <section class="sy-about-controls" aria-labelledby="sy-about-controls-title">
              <h3 id="sy-about-controls-title">OBSERVER CONTROLS</h3>
              <p class="sy-about-section-note">Observe freely. Intervene deliberately.</p>
              <div class="sy-about-control-grid">${UIManager.observerControlsMarkup()}</div>
            </section>
            <div class="sy-about-credit">DESIGNED BY <a href="https://pax.red" target="_blank" rel="noopener noreferrer">PAX RED <svg class="sy-external-arrow" width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M5 4h7v7"/></svg></a></div>
        </div>
      `);
      overlay.id('about-overlay');
      overlay.class('cinematic-overlay');
      overlay.parent(document.body);
      
      const close = () => {
          document.getElementById('about-overlay').classList.remove('visible');
          if (this.aboutWasRunning && simulation.isPaused) {
              document.getElementById('btn-pause').click(); // same button to resume and update the icon
          }
      };
      
      overlay.mouseClicked((e) => {
          if (e.target.id === 'about-overlay') close();
      });
      
      setTimeout(() => {
          const closeBtn = document.getElementById('close-about');
          if (closeBtn) closeBtn.onclick = close;
      }, 100);
      
      this.applyTheme();
  }

  updatePopulationColors() {
    for(const [id,list] of [['prey-colors',simulation.prey],['predator-colors',simulation.predators]]){
      const el=document.getElementById(id);if(!el)continue;
      const bins=new Map();
      for(const a of list){const k=Math.round(a.dna.pigment*12);const bin=bins.get(k)||{count:0,color:a.pigment()};bin.count++;bins.set(k,bin);}
      el.replaceChildren();
      for(const bin of [...bins.values()].sort((a,b)=>b.count-a.count).slice(0,8)){
        const dot=document.createElement('div');dot.style.cssText='height:9px;min-width:3px;width:'+Math.max(3,Math.round(40*bin.count/list.length))+'px;background:'+bin.color+';border-radius:1px';dot.title=bin.count+' agents';el.appendChild(dot);
      }
    }
  }

  updateThemeColors() {
      const populateColors = (containerId, colors) => {
          const container = document.getElementById(containerId);
          if (!container) return;
          
          container.innerHTML = '';
          
          const colorList = Array.isArray(colors) ? colors : [colors];
          
          colorList.forEach(color => {
              const box = document.createElement('div');
              box.className = 'status-dot';
              box.style.backgroundColor = color;
              box.style.width = '12px';
              box.style.height = '12px';
              box.style.border = 'none';
              container.appendChild(box);
          });
      };

      try {
          const theme = Config.theme[this.theme].agents;
          populateColors('prey-colors', theme.prey);
          populateColors('predator-colors', theme.predator);
      } catch (e) {
          console.error("error updating theme colors", e);
      }
  }

  update(preyCount, predatorCount, timerValue) {
    const now=performance.now();
    if(this.touchBar){const p=this.touchBar.elt.querySelector('#touch-prey-count'),h=this.touchBar.elt.querySelector('#touch-predator-count');p.textContent=simulation.userSamples.prey+' LEFT';h.textContent=simulation.userSamples.predator+' LEFT';const disabled=simulation.state!==2||preyCount+predatorCount===0;this.touchBar.elt.querySelector('#touch-remove').disabled=disabled;for(const b of this.touchBar.elt.querySelectorAll('[data-spawn]'))b.disabled=simulation.state!==2||simulation.userSamples[b.dataset.spawn]<=0;}
    if(this.lastUIState!==simulation.state){this.updateVisibility(simulation.state);this.lastUIState=simulation.state;}
    if(this.lastHUDUpdate!==undefined && now-this.lastHUDUpdate<250 && simulation.state===2)return;
    this.lastHUDUpdate=now;
    this.syncToolbarState?.();
    this.renderEvents();
    if(simulation.observationMode==='territories')this.syncMapDock?.();
    this.updateEcologyChart();
    if(simulation.state===2 && (!this.lastPaletteUpdate || performance.now()-this.lastPaletteUpdate>700)){this.lastPaletteUpdate=performance.now();this.updatePopulationColors();}
    
    if (simulation.state === 1) return;

    const m = Math.floor(timerValue / 60);
    const s = Math.floor(timerValue % 60);
    const timerStr = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;



    // direct dom updates here for performance
    const pPrey = document.getElementById('stat-prey-count');
    const pPred = document.getElementById('stat-predator-count');
    const pTime = document.getElementById('stat-timer');
    const pGen = document.getElementById('stat-generation');
    const pMutation = document.getElementById('stat-mutation');
    const pPreySamples = document.getElementById('stat-prey-samples');
    const pPredSamples = document.getElementById('stat-predator-samples');

    for(const [id,value] of [['global-prey',preyCount],['global-pred',predatorCount],['global-gen','G'+simulation.maxGenerations],['global-time',timerStr],['global-food','FOOD '+Math.round((simulation.ecology.history.at(-1)?.food||0)*100)+'%']]){const e=document.getElementById(id);if(e)e.textContent=value;}
    if (pPrey) pPrey.innerText = preyCount;
    if (pPred) pPred.innerText = predatorCount;
    if (pTime) pTime.innerText = timerStr;
    if (pGen) pGen.innerText = (window.simulation && window.simulation.maxGenerations) || 1;
    if (pMutation) pMutation.innerText = (Config.sim.mutationRate ?? 0.2).toFixed(2);
    
    if (window.simulation && window.simulation.userSamples) {
        if (pPreySamples) pPreySamples.innerText = window.simulation.userSamples.prey;
        if (pPredSamples) pPredSamples.innerText = window.simulation.userSamples.predator;
    }
  }

  updateEcologyChart(){
    const history=simulation.ecology?.history;if(!history?.length)return;
    const last=history.at(-1);if(this.lastEcoRow===last)return;this.lastEcoRow=last;
    const peak=Math.max(1,...history.map(r=>Math.max(r.p,r.h))),start=history[0].t,span=Math.max(1,last.t-start);
    for(const [id,key,species] of [['eco-prey','p','prey'],['eco-pred','h','predator']]){
      const el=document.getElementById(id);if(!el)continue;
      el.setAttribute('stroke',Config.theme[Config.theme.current].agents[species][0]);
      el.setAttribute('d',history.map((r,i)=>(i?'L':'M')+((r.t-start)/span*160).toFixed(1)+' '+(54-r[key]/peak*52).toFixed(1)).join(' '));
    }
    const info=document.getElementById('eco-info');if(info)info.textContent='KILLS '+last.kills;
    const genetics=simulation.ecology.geneticHistory.at(-1),node=document.getElementById('eco-genetics');if(node&&genetics)node.textContent='GENETIC DIVERSITY · PREY '+(genetics.prey.diversity*100).toFixed(1)+'% / PRED '+(genetics.predators.diversity*100).toFixed(1)+'%';
  }

  renderReportLayout(){
    if(!this.reportData)return;
    const overlay=document.getElementById('cinematic-overlay');if(!overlay)return;
    const portrait=window.matchMedia('(any-pointer:coarse) and (max-width:1024px), (max-width:700px)').matches;
    overlay.classList.toggle('report-portrait',portrait);
    ScientificReport.render(overlay.querySelector('#sy-report-image'),this.reportData,portrait);
  }
  showCinematicEnd(data) {
    const overlay=document.getElementById('cinematic-overlay');
    if(!overlay)return;
    this.reportData=ScientificReport.collect(simulation);
    this.renderReportLayout();
    overlay.querySelector('#report-status').textContent='';
    overlay.classList.add('visible');overlay.scrollTop=0;
  }

  updateVisibility(state) {
    const isSimOrEnd = state === 2;
    if(state!==2&&this.recording)this.stopRecording();
    if(state!==2){this.closeQuickSnapshot?.();this.closeEvents?.();this.setCoordinates(null);}
    if(state!==2&&this.hudHidden)this.setHudHidden(false);
    if(this.touchBar)this.touchBar.elt.hidden=state!==2;
    if(this.globalBar)this.globalBar.hidden=state!==2;
    if(state!==2){this.armed=null;this.syncInterventions();this.setAnalytics(false);}
    if(this.touchUrl)this.touchUrl.elt.hidden=state!==2;
    if(this.mapDock){this.mapDock.hidden=state!==2;this.syncMapDock();if(state===2)requestAnimationFrame(()=>this.layoutMapDock());}
    if(state!==2)this.settingsPanel?.elt.classList.remove('active');
    
    if (this.statsCard){this.statsCard.elt.hidden=!isSimOrEnd;this.statsCard.style('display', isSimOrEnd ? 'flex' : 'none');}
    if (this.controlsDiv) this.controlsDiv.style('display', isSimOrEnd ? 'flex' : 'none');
    if (this.settingsBtn) this.settingsBtn.style('display', isSimOrEnd ? 'flex' : 'none');
    if (this.musicToggleBtn) this.musicToggleBtn.style('display', isSimOrEnd ? 'flex' : 'none');
    if (this.footerDiv) this.footerDiv.style('display', isSimOrEnd ? 'flex' : 'none');
    if (this.guidanceDiv) this.guidanceDiv.style('display', isSimOrEnd ? 'block' : 'none');
    
    this.syncToolbarState?.();
    this.layoutMobile?.();
    if (state === 2) {
        const overlay = document.getElementById('cinematic-overlay');
        if (overlay) overlay.classList.remove('visible');
    }
  }

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    Config.theme.current = this.theme;
    
    const icon = document.querySelector('#btn-theme i');
    if (icon) {
        if (this.theme === 'dark') {
            icon.classList.replace('ph-sun', 'ph-moon');
        } else {
            icon.classList.replace('ph-moon', 'ph-sun');
        }
    }

    this.applyTheme();
    this.updateThemeColors();
    if(simulation.state===2)this.updatePopulationColors();
    if(simulation.isPaused)redraw();
  }

  applyTheme() {
    const colors = Config.theme[this.theme];
    document.body.style.setProperty('--touch-bg',colors.background);
    document.body.style.setProperty('--sy-active-bg',colors.text);
    document.body.style.setProperty('--sy-active-fg',colors.background);
    this.syncToolbarState?.();
    document.body.style.backgroundColor = colors.background;
    document.body.style.color = colors.text;
    if(this.settingsPanel){this.settingsPanel.elt.style.setProperty('--settings-bg',colors.background);this.settingsPanel.elt.style.setProperty('--settings-fg',colors.text);this.settingsPanel.elt.style.setProperty('--settings-muted',colors.ui);}
    
    const overlays = ['cinematic-overlay', 'about-overlay'];
    
    overlays.forEach(id => {
        const overlay = document.getElementById(id);
        if (overlay) {
            overlay.style.background = colors.background;
            
            const texts = overlay.querySelectorAll('h2, p, .academy-title, .academy-stat-value, button');
            texts.forEach(el => el.style.color = colors.text);
            
            const labels = overlay.querySelectorAll('.academy-stat-label');
            labels.forEach(el => el.style.color = colors.ui);
            
            const btns = overlay.querySelectorAll('.icon-btn');
            btns.forEach(btn => {
                btn.style.color = colors.text;
                btn.style.borderColor = colors.text;
            });
        }
    });

    this.applyToastTheme();
  }
  
  getThemeColor(key) {
      return Config.theme[this.theme][key];
  }
}