/* Homepage cinematic intro. The CV keeps its existing Sakuga loader. */
(() => {
  'use strict';
  const root = document.documentElement;
  const intro = document.getElementById('signature-intro');
  const legacy = document.getElementById('page-loader');
  const clearWatchdog = () => clearTimeout(window.hunggIntroWatchdog);
  const finish = () => {
    clearWatchdog();
    document.body.classList.remove('is-preloading');
    intro.hidden = true;
    if (legacy) legacy.hidden = true;
  };
  if (!intro) return;
  // Keep the old progress animation on navigation back from the CV.
  if (root.classList.contains('return-from-cv')) {
    intro.hidden = true;
    const startLegacy = () => {
      const script = document.createElement('script');
      script.src = 'js/loading.js';
      script.onerror = finish;
      document.head.append(script);
      if (legacy) new MutationObserver((_, observer) => {
        if (legacy.hidden) { clearWatchdog(); observer.disconnect(); }
      }).observe(legacy, {attributes:true,attributeFilter:['hidden']});
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startLegacy, {once:true});
    else startLegacy();
    return;
  }
  if (legacy) legacy.hidden = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
  const loaded = async () => {
    if (document.readyState !== 'complete') await new Promise(resolve => window.addEventListener('load',resolve,{once:true}));
    if (document.fonts) await document.fonts.ready.catch(()=>{});
  };
  // Never trap visitors behind the intro if an optional network resource stalls.
  const resources = Promise.race([loaded(),sleep(12000)]);
  const canvas = intro.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let w=1,h=1,dpr=1;
  function resize() {
    w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  resize();
  window.addEventListener('resize',resize,{passive:true});
  const cleanup = () => { window.removeEventListener('resize',resize);finish(); };
  const lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const random=(a,b)=>a+Math.random()*(b-a);
  const axis = document.getElementById('signature-axis');
  const trail = document.getElementById('signature-trail');
  const gem = document.getElementById('signature-gem');
  const aura = document.getElementById('signature-trail-aura');
  const body = document.getElementById('signature-trail-body');
  const core = document.getElementById('signature-trail-core');
  const lines = document.getElementById('signature-trail-lines');
  const starFlare = document.getElementById('signature-star-flare');
  const screenFlash = document.getElementById('signature-screen-flash');
  const AXIS_Y = 162, CONTACT_X = 250, LODGE_X = 592, FINAL_TAIL = 38;
  const easeOut = t => 1 - Math.pow(1-t, 3);
  function screenPoint(x, y) {
    const matrix = axis.getScreenCTM();
    if (!matrix) return {x:w/2,y:h/2};
    return new DOMPoint(x,y).matrixTransform(matrix);
  }
  // The trail is geometry inside the same SVG as the ink. It is never erased
  // at the end of the particle animation and zooms with the complete logo.
  function drawComet(x, tailX, width, alpha=1) {
    // The star travels toward increasing x along the -24 degree axis.
    // Its trail must extend in the opposite direction, toward the H.
    const y=AXIS_Y, from=x-9, end=Math.min(from-1,tailX), span=from-end;
    const mid=from-span*.48, shoulder=from-span*.16;
    gem.setAttribute('transform',`translate(${x} ${y})`);
    gem.setAttribute('opacity',alpha);
    trail.setAttribute('opacity',alpha);
    aura.setAttribute('d',`M${from} ${y} L${shoulder} ${y-width*1.7} L${mid} ${y-width*1.1} L${end} ${y-3} L${end-18} ${y} L${mid} ${y+width*1.2} L${shoulder} ${y+width*1.5} Z`);
    body.setAttribute('d',`M${from} ${y} L${shoulder} ${y-width*.82} L${mid} ${y-width*.56} L${end} ${y-1} L${end+21} ${y+3} L${mid} ${y+width*.52} L${shoulder} ${y+width*.83} Z`);
    core.setAttribute('d',`M${from} ${y} L${end+8} ${y}`);
    lines.setAttribute('d',`M${from-span*.06} ${y-4} L${end+35} ${y-5} M${from-span*.19} ${y+5} L${end+18} ${y+4} M${shoulder} ${y-11} L${mid-span*.22} ${y-8} M${shoulder-12} ${y+12} L${mid-span*.28} ${y+7}`);
  }
  function particleStar(x,y,size,rotation,color,alpha) {
    ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.globalAlpha=alpha;
    ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.27,-size*.27);ctx.lineTo(size,0);
    ctx.lineTo(size*.27,size*.27);ctx.lineTo(0,size);ctx.lineTo(-size*.27,size*.27);
    ctx.lineTo(-size,0);ctx.lineTo(-size*.27,-size*.27);ctx.closePath();
    ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=size*1.2;ctx.fill();ctx.restore();
  }
  // One slower, luminous revolution followed by a soft screen flash.
  // The star arrives only after the signature has finished drawing and rested.
  function drawStarBlink(x, elapsed) {
    const spinStart=1120, spinEnd=1940, peak=2030, end=2210;
    const spin=clamp((elapsed-spinStart)/(spinEnd-spinStart));
    const flash=elapsed<spinEnd || elapsed>=end ? 0 :
      elapsed<=peak ? (elapsed-spinEnd)/(peak-spinEnd) :
      ((end-elapsed)/(end-peak))**1.5;
    if(screenFlash) screenFlash.style.opacity=String(.16*flash);
    if(elapsed<spinStart || elapsed>=end) {
      starFlare.setAttribute('opacity','0');
    } else {
      const fade=elapsed<=peak ? 1 : clamp((end-elapsed)/(end-peak));
      const alpha=elapsed<spinEnd ? lerp(.22,.86,Math.min(1,spin*4)) : lerp(.86,1,flash)*fade;
      const size=lerp(.67,.85,Math.sin(Math.PI*spin/2)) + .04*flash;
      starFlare.setAttribute('transform',`translate(${x} ${AXIS_Y}) rotate(${360*spin}) scale(${size})`);
      starFlare.setAttribute('opacity',String(alpha));
    }
    if(elapsed>=peak && !intro.classList.contains('is-color-complete')) {
      intro.classList.add('is-color-complete');
    }
  }
  function impactEffect() {
    if(!axis||!gem||!trail||!starFlare) {intro.classList.add('is-impacted','is-color-complete');return sleep(400);}
    return new Promise(resolve => {
      const duration=2920, contact=1320/duration, stop=1790/duration, particles=[];
      const themeColor=getComputedStyle(intro).getPropertyValue('--signature-color').trim()||'#9083ed';
      const scale=Math.max(.01,Math.hypot(axis.getScreenCTM()?.a||1,axis.getScreenCTM()?.b||0));
      const initialX=CONTACT_X-Math.hypot(w,h)/scale*.73-210;
      let start=null,hit=false,hitTime=0;
      function createBurst(x,y) {
        for(let i=0;i<22;i++) {
          const angle=random(-Math.PI*.95,Math.PI*.35),speed=random(26,155);
          particles.push({x,y,vx:Math.cos(angle)*speed+70,vy:Math.sin(angle)*speed-25,
            size:random(1.0,3.2),life:random(.24,.62),angle:random(0,Math.PI),spin:random(-5.5,5.5)});
        }
      }
      function frame(now) {
        if(intro.hidden){resolve();return;}
        if(start===null)start=now;
        const elapsed=now-start,p=clamp(elapsed/duration);
        if(ctx)ctx.clearRect(0,0,w,h);
        let x,tailX,width,alpha;
        if(p<contact){
          x=lerp(initialX,CONTACT_X,p/contact);tailX=x-180;width=6.2;alpha=.72;
        }else{
          if(!hit){hit=true;hitTime=elapsed;const c=screenPoint(CONTACT_X,AXIS_Y);createBurst(c.x,c.y);}
          const q=easeOut(clamp((p-contact)/(stop-contact)));
          x=lerp(CONTACT_X,LODGE_X,q);tailX=lerp(CONTACT_X-180,FINAL_TAIL,q);width=lerp(6.2,4.8,q);alpha=lerp(.72,.6,q);
        }
        drawComet(x,tailX,width,alpha);
        drawStarBlink(x,elapsed);
        if(hit&&ctx){
          const t=(elapsed-hitTime)/1000,c=screenPoint(CONTACT_X,AXIS_Y);
          const unit=Math.max(.5,Math.min(w/1000,1.05));
          for(const b of particles){
            if(t>b.life)continue;
            const alpha=Math.pow(1-t/b.life,1.55),px=b.x+b.vx*t,py=b.y+b.vy*t+34*t*t;
            particleStar(px,py,b.size*unit,b.angle+t*b.spin,themeColor,alpha*.62);
          }
        }
        if(p<1)requestAnimationFrame(frame);else{
          drawComet(LODGE_X,FINAL_TAIL,4.8,.6);
          if(ctx)ctx.clearRect(0,0,w,h);
          starFlare.setAttribute('opacity','0');
          if(screenFlash) screenFlash.style.opacity='0';
          intro.classList.add('is-lodged','is-color-complete');resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  }
  async function run() {
    try {
      // Start only after the loader's first layout; drawing is independent of CDN scripts.
      intro.classList.add('is-writing');
      await Promise.all([sleep(reduced?150:3100),resources]);
      if(intro.hidden)return cleanup();
      intro.classList.add('is-signed');
      await sleep(reduced?60:760);
      if(!reduced)await impactEffect();else intro.classList.add('is-impacted','is-color-complete');
      if(intro.hidden)return cleanup();
      document.body.classList.remove('is-preloading');
      intro.classList.add('is-revealing');
      await sleep(reduced?200:880);
      cleanup();
    }catch(error){console.warn('Signature intro skipped:',error);cleanup();}
  }
  // The BFCache can restore a page mid-animation. Do not leave an overlay on it.
  window.addEventListener('pageshow',e=>{if(e.persisted)cleanup();});
  requestAnimationFrame(()=>requestAnimationFrame(run));
})();
