class SoundManager {
  constructor() {
    this.soundtrack = null;
    this.outro = null;
    this.spawnSounds = [];
    this.clickSound = null;
    this.killSound = null;
    this.tapSound = null;
    this.despawnSound = null;
    this.nomnomSounds = [];
    this.isMuted = false;
    this.isMusicPaused = false;
    this.fadeDuration = 2.0;
    this.currentTrack = null;
    this.fadeTimer = null;
    
    this.voices=new Map();
    this.lastEvent=new Map();
    this.transitionTimers=new Map();
    this.isThrottled=false;
    this.sfxScale=1;
    this.nativeVoices=new Map();this.effectGains=new Map();
    this.musicScale=.75;

  }

  preload() {
    // music
    this.soundtrack = loadSound("assets/sound/soundtrack.ogg");
    this.outro = loadSound("assets/sound/outro.ogg");

    // interactions
    this.killSound = loadSound("assets/sound/interactions/kill.mp3");
    this.clickSound = loadSound("assets/sound/interactions/click.mp3");
    this.tapSound = loadSound("assets/sound/interactions/tap.mp3");
    
    // randomized spawn sounds
    this.spawnSounds = [];
    for (let i = 1; i <= 8; i++) {
        this.spawnSounds.push(loadSound(`assets/sound/interactions/spawn/s${i}.mp3`));
    }

    // despawn sound
    this.despawnSound = loadSound("assets/sound/interactions/despawn.mp3");
    
    this.nomnomSounds = [
      loadSound("assets/sound/interactions/nomnom/nomnom1.mp3"),
      loadSound("assets/sound/interactions/nomnom/nomnom2.mp3"),
      loadSound("assets/sound/interactions/nomnom/nomnom3.mp3"),
      loadSound("assets/sound/interactions/nomnom/nomnom4.mp3"),
    ];
  }

  setup(){
    // One playback per decoded asset; reserve mix headroom and bound actual voices.
    // SFX use decoded buffers directly, avoiding p5's per-play position worklet.
    for(const sound of this.effects())sound.playMode('untilDone');
    for(const sound of [this.soundtrack,this.outro])if(sound){sound.playMode('restart');sound.setVolume(0);}
    this.refreshSfx();
  }
  effects(){return [...this.spawnSounds,...this.nomnomSounds,this.clickSound,this.tapSound,this.killSound,this.despawnSound].filter(Boolean);}
  refreshSfx(){
    const a=Config.audio,v=a.sfxVolume;
    for(const [sounds,boost] of [[this.spawnSounds,a.spawnVolumeBoost],[this.nomnomSounds,a.nomnomVolumeBoost],[[this.clickSound],a.clickVolumeBoost],[[this.tapSound],a.tapVolumeBoost],[[this.killSound],a.killVolumeBoost],[[this.despawnSound],a.despawnVolumeBoost]])for(const s of sounds)this.setGain(s,v*(boost||1));
  }
  setGain(sound,volume){if(!sound)return;const gain=Math.max(0,Math.min(.65,volume*.75));this.effectGains.set(sound,gain);sound.setVolume(gain,.025);const v=this.nativeVoices.get(sound);if(v)v.gain.gain.setTargetAtTime(gain*v.scale,v.context.currentTime,.015);}
  pruneVoices(){for(const [sound] of this.voices)if(!this.nativeVoices.has(sound)&&!sound.isPlaying())this.voices.delete(sound);}
  update(){
    this.pruneVoices();
    const pop=(window.simulation?.prey?.length||0)+(window.simulation?.predators?.length||0);
    this.isThrottled=Config.audio.optimization.enabled&&(pop>400||frameRate()<30);
  }
  effect(type,sounds,ui=false){
    if(this.isMuted||(!ui&&window.simulation?.state!==2))return false;
    const context=typeof getAudioContext==='function'?getAudioContext():null;
    if(context&&context.state!=='running'){if(ui&&context.resume)context.resume().then(()=>this.effect(type,sounds,ui)).catch(console.warn);return false;}
    this.pruneVoices();
    const now=performance.now(),gap=ui?70:this.isThrottled?450:({eat:180,kill:180,despawn:220,spawn:120}[type]||120);
    if(now-(this.lastEvent.get(type)??-Infinity)<gap)return false;
    const active=[...this.voices.values()],limit=this.isThrottled?2:4;
    if(!ui&&(active.filter(v=>v!=='click'&&v!=='tap').length>=limit||active.includes(type)))return false;
    if(ui){for(const [s,k] of this.voices)if(k==='click'||k==='tap')this.stopEffect(s);}
    const available=sounds.filter(s=>s&&!this.nativeVoices.has(s)&&!s.isPlaying());
    if(!available.length)return false;
    const sound=available[Math.floor(Math.random()*available.length)];
    try{
      if(context?.createBufferSource&&sound.buffer){
        const source=context.createBufferSource(),gain=context.createGain();source.buffer=sound.buffer;
        gain.gain.value=(this.effectGains.get(sound)??.35)*(ui?1:.65);
        source.connect(gain);gain.connect(this.getSfxBus(context));
        const voice={source,gain,context,scale:ui?1:.65};this.nativeVoices.set(sound,voice);
        source.onended=()=>{source.disconnect();gain.disconnect();if(this.nativeVoices.get(sound)===voice){this.nativeVoices.delete(sound);this.voices.delete(sound);}};
        source.start();
      }else sound.play();
      this.voices.set(sound,type);this.lastEvent.set(type,now);return true;
    }catch(e){this.stopEffect(sound);console.warn('SY-01 SFX playback failed',type,e);return false;}
  }
  getSfxBus(context){if(!this.sfxBus){const bus=context.createDynamicsCompressor();bus.threshold.value=-12;bus.knee.value=12;bus.ratio.value=8;bus.attack.value=.003;bus.release.value=.12;bus.connect(context.destination);this.sfxBus=bus;}return this.sfxBus;}
  stopEffect(sound){const v=this.nativeVoices.get(sound);if(v){this.nativeVoices.delete(sound);try{v.source.stop();}catch(e){}v.source.disconnect();v.gain.disconnect();}else if(sound.isPlaying())sound.stop();this.voices.delete(sound);}
  playSpawn(){return this.effect('spawn',this.spawnSounds);}
  playDespawn(){return this.effect('despawn',[this.despawnSound]);}
  playKill(){return this.effect('kill',[this.killSound]);}
  playEat(){return this.effect('eat',this.nomnomSounds);}
  playClick(){return this.effect('click',[this.clickSound],true);}
  playTap(){return this.effect('tap',[this.tapSound],true);}
  clearTransitions(){for(const id of this.transitionTimers.values())clearTimeout(id);this.transitionTimers.clear();}
  fadeStop(sound,seconds,pause=false){
    if(!sound||!sound.isPlaying())return;
    if(this.transitionTimers.has(sound))clearTimeout(this.transitionTimers.get(sound));
    sound.setVolume(0,seconds);
    this.transitionTimers.set(sound,setTimeout(()=>{this.transitionTimers.delete(sound);if(pause)sound.pause();else sound.stop();},seconds*1000+20));
  }
  currentSound(){return this.currentTrack==='outro'?this.outro:this.currentTrack==='soundtrack'?this.soundtrack:null;}
  musicGain(){return Math.max(0,Math.min(.27,Config.audio.musicVolume*this.musicScale));}
  playTrack(name,forceRestart=false){
    if(window.simulation?.state===1)return;
    this.clearTransitions();
    if(forceRestart){for(const s of this.effects())if(s!==this.clickSound)this.stopEffect(s);this.pruneVoices();this.lastEvent.clear();}
    this.currentTrack=name;
    const target=this.currentSound(),other=name==='outro'?this.soundtrack:this.outro;
    if(other){other.setVolume(0,.15);this.fadeStop(other,.15);}
    if(!target)return;
    if(forceRestart){target.stop();target.setVolume(0);}
    if(this.isMuted||this.isMusicPaused){target.setVolume(0);if(target.isPlaying())target.pause();return;}
    if(!target.isPlaying()){target.setVolume(0);target.loop();}
    target.setVolume(this.musicGain(),this.fadeDuration);
  }
  setMusicVolume(value){
    Config.audio.musicVolume=value;
    if(this.isMuted||this.isMusicPaused||window.simulation?.isPaused)return;
    this.currentSound()?.setVolume(this.musicGain(),.05);
  }
  toggleMusic(){this.isMusicPaused=!this.isMusicPaused;if(this.isMusicPaused)this.pauseMusicTrack();else this.resumeMusicTrack();return this.isMusicPaused;}
  toggleMute(){
    this.isMuted=!this.isMuted;
    if(this.isMuted){this.pauseMusicTrack();for(const s of this.effects())this.stopEffect(s);this.voices.clear();}
    else if(!this.isMusicPaused)this.resumeMusicTrack();
    return this.isMuted;
  }
  pause(){this.pauseMusicTrack();}
  resume(){if(!this.isMusicPaused)this.resumeMusicTrack();}
  pauseMusicTrack(){this.clearTransitions();for(const s of [this.soundtrack,this.outro])this.fadeStop(s,.3,true);}
  resumeMusicTrack(){
    if(this.isMuted||this.isMusicPaused||window.simulation?.isPaused||window.simulation?.state===1)return;
    this.clearTransitions();const target=this.currentSound();if(!target)return;
    for(const s of [this.soundtrack,this.outro])if(s&&s!==target){s.setVolume(0);s.stop();}
    if(!target.isPlaying()){target.setVolume(0);target.loop();}
    target.setVolume(this.musicGain(),.3);
  }
  setVolume(v,fade=0){if(!this.isMuted&&!this.isMusicPaused)this.currentSound()?.setVolume(Math.min(.27,Math.max(0,v*this.musicScale)),fade);}
}