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
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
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
  const AXIS_Y = 145, CONTACT_X = 155, LODGE_X = 568, FINAL_TAIL = 92;
  const easeOut = t => 1 - Math.pow(1-t, 3);
  function screenPoint(x, y) {
    const matrix = axis.getScreenCTM();
    if (!matrix) return {x:w/2,y:h/2};
    return new DOMPoint(x,y).matrixTransform(matrix);
  }
  // The trail is geometry inside the same SVG as the ink. It is never erased
  // at the end of the particle animation and zooms with the complete logo.
  function drawComet(x, tailX, energy=1, alpha=1) {
    const y=AXIS_Y, from=x-6, end=Math.min(from-1,tailX), span=from-end;
    const shoulder=from-span*.12, mid=from-span*.54;
    const width=18*energy+1.5;
    gem.setAttribute('transform',`translate(${x} ${y})`);
    gem.setAttribute('opacity',alpha);
    trail.setAttribute('opacity',1);
    aura.style.opacity=String(energy*.38);
    body.style.opacity=String(energy*.86);
    lines.style.opacity=String(energy*.7);
    core.style.opacity=String(.78+.22*(1-energy));
    aura.setAttribute('d',`M${from} ${y} Q${shoulder} ${y-width*1.7} ${mid} ${y-width*.8} L${end-28} ${y+5} Q${mid} ${y+width*.9} ${shoulder} ${y+width*1.5} Z`);
    body.setAttribute('d',`M${from} ${y} L${shoulder} ${y-width*.64} Q${mid} ${y-width*.6} ${end} ${y+4} Q${mid} ${y+width*.3} ${shoulder} ${y+width*.5} Z`);
    core.setAttribute('d',`M${end} ${y+4} C${end+span*.29} ${y-4} ${end+span*.72} ${y+1} ${from} ${y}`);
    lines.setAttribute('d',`M${from} ${y-3} L${end+span*.22} ${y-width*.47} M${shoulder} ${y+width*.42} L${end+20} ${y+5} M${from-22} ${y-width*.52} L${mid-22} ${y-width*.73}`);
  }
  function shard(b,t,alpha,unit) {
    const px=b.x+b.vx*t, py=b.y+b.vy*t+54*t*t;
    const size=b.size*unit;
    ctx.save();ctx.translate(px,py);ctx.rotate(b.angle+b.spin*t);ctx.globalAlpha=alpha;
    ctx.shadowColor=b.color;ctx.shadowBlur=size*1.6;ctx.fillStyle=b.color;
    ctx.beginPath();ctx.moveTo(-size*.65,-size*.25);ctx.lineTo(size*.7,-size*.6);ctx.lineTo(size*.28,size*.95);ctx.lineTo(-size*.3,size*.55);ctx.closePath();ctx.fill();ctx.restore();
    ctx.save();ctx.globalAlpha=alpha*.22;ctx.strokeStyle=b.color;ctx.lineWidth=Math.max(.6,size*.24);ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-b.vx*.025,py-b.vy*.025);ctx.stroke();ctx.restore();
  }
  const SPIN_START=440, SPIN_END=1140, FLASH_START=920, FLASH_PEAK=975, FLASH_END=1120;
  function drawStarBlink(x,elapsed) {
    const spin=clamp((elapsed-SPIN_START)/(SPIN_END-SPIN_START));
    const flash=elapsed<FLASH_START || elapsed>=FLASH_END ? 0 : elapsed<=FLASH_PEAK ? (elapsed-FLASH_START)/(FLASH_PEAK-FLASH_START) : ((FLASH_END-elapsed)/(FLASH_END-FLASH_PEAK))**1.5;
    gem.firstElementChild.setAttribute('transform', `rotate(${360*spin}) scale(.62)`);
    const pos=screenPoint(x,AXIS_Y);
    if(screenFlash){
      // A small local source blooms into a subdued screen-wide flash.
      const bloom=clamp((elapsed-FLASH_START)/55);
      screenFlash.style.background=`radial-gradient(circle at ${pos.x}px ${pos.y}px, rgba(255,255,255,${.52*(1-bloom)+.3}) 0%, rgba(255,255,255,.14) ${Math.round(15+85*bloom)}%, rgba(255,255,255,.08) 100%)`;
      screenFlash.style.opacity=String(flash*.65);
    }
    if(elapsed<SPIN_START || elapsed>=SPIN_END+120)starFlare.setAttribute('opacity','0');
    else {
      const fade=elapsed>SPIN_END?1-clamp((elapsed-SPIN_END)/120):1;
      starFlare.setAttribute('transform',`translate(${x} ${AXIS_Y}) rotate(${360*spin}) scale(${.66+.14*Math.sin(spin*Math.PI/2)+.055*flash})`);
      starFlare.setAttribute('opacity',String((.32+.5*Math.min(1,spin*3)+.16*flash)*fade));
    }
    if(elapsed>=FLASH_PEAK)intro.classList.add('is-color-complete');
  }
  function impactEffect() {
    if(!axis||!gem||!trail||!starFlare) {intro.classList.add('is-color-complete');return sleep(200);}
    return new Promise(resolve=>{
      const duration=1640, contact=230, stop=485, particles=[];
      const themeColor=getComputedStyle(intro).getPropertyValue('--signature-color').trim()||'#9083ed';
      const scale=Math.max(.01,Math.hypot(axis.getScreenCTM()?.a||1,axis.getScreenCTM()?.b||0));
      const initialX=CONTACT_X-Math.hypot(w,h)/scale*.73-120;
      let start=null,hit=false;
      const unit=Math.max(.42,Math.min(w/950,1.25));
      function burst(x,y,count,now,travel=1){
        for(let i=0;i<count;i++){
          const angle=random(0,Math.PI*2), speed=random(55,360)*unit*travel;
          particles.push({x,y,born:now,vx:Math.cos(angle)*speed+68*unit,vy:Math.sin(angle)*speed-32*unit,size:random(1.1,5.7),life:random(.38,.88),angle:random(0,Math.PI*2),spin:random(-10,10),color:i%4===0?themeColor:'#fff'});
        }
      }
      let second=false;
      function settle() {
        drawComet(LODGE_X, FINAL_TAIL, 0, .7);
        if (ctx) ctx.clearRect(0, 0, w, h);
        gem.firstElementChild.setAttribute('transform', 'scale(.62)');
        starFlare.setAttribute('opacity', '0');
        if (screenFlash) screenFlash.style.opacity = '0';
        intro.classList.add('is-lodged', 'is-color-complete');
        resolve();
      }
      function frame(now){
        if(intro.hidden){resolve();return;}
        if(motion.matches){settle();return;}
        if(start===null)start=now;
        const elapsed=now-start;
        if(ctx)ctx.clearRect(0,0,w,h);
        let x,tailX,energy,alpha;
        if(elapsed<contact){
          x=lerp(initialX,CONTACT_X,(elapsed/contact)**1.6);tailX=x-190;energy=1;alpha=.98;
        }else{
          if(!hit){
            hit=true;const c=screenPoint(CONTACT_X,AXIS_Y);burst(c.x,c.y,58,elapsed);
            intro.classList.add('is-impacted');
          }
          const q=easeOut(clamp((elapsed-contact)/(stop-contact)));
          x=lerp(CONTACT_X,LODGE_X,q);tailX=lerp(CONTACT_X-190,FINAL_TAIL,q);energy=1-clamp((elapsed-stop+50)/270);alpha=lerp(.98,.70,q);
          if(!second && elapsed>=contact+90){second=true;const c=screenPoint(340,AXIS_Y);burst(c.x,c.y,27,elapsed,.68);}
        }
        drawComet(x,tailX,energy,alpha);drawStarBlink(x,elapsed);
        if(ctx&&hit&&elapsed<FLASH_END){
          const age=(elapsed-contact)/1000, c=screenPoint(CONTACT_X,AXIS_Y);
          if(age<.23){
            const fade=(1-age/.23)**2,r=(24+age*360)*unit;
            const glow=ctx.createRadialGradient(c.x,c.y,0,c.x,c.y,r);
            glow.addColorStop(0,`rgba(255,255,255,${fade*.75})`);glow.addColorStop(.25,`rgba(255,255,255,${fade*.18})`);glow.addColorStop(1,'transparent');
            ctx.fillStyle=glow;ctx.fillRect(c.x-r,c.y-r,r*2,r*2);
          }
          for(const b of particles){const t=(elapsed-b.born)/1000;if(t<0||t>b.life)continue;const fade=Math.pow(1-t/b.life,.95)* (1-clamp((elapsed-FLASH_PEAK)/(FLASH_END-FLASH_PEAK)));shard(b,t,fade,unit);}
        }
        if(elapsed<duration)requestAnimationFrame(frame);else settle();
      }
      requestAnimationFrame(frame);
    });
  }
  async function writeSignature() {
    if (document.fonts) await document.fonts.load('144px "Archive Signature"', 'Hungg');
    if (motion.matches || intro.hidden) return;

    const pen = intro.querySelector('#signature-pen');
    const nib = intro.querySelector('#signature-nib');
    const gradient = intro.querySelector('#signature-wet-ink');
    const approach = intro.querySelector('#signature-approach');
    const lift = intro.querySelector('#signature-pen-lift');
    const flourish = intro.querySelector('#signature-finish');
    const dryInk = intro.querySelector('#signature-dry-ink');
    const [capital, ...letters] = intro.querySelectorAll('#signature-writing path');
    const paths = [approach, capital, lift, ...letters, flourish];
    let distance = 0;
    let duration = 0;

    const xy = (x, y) => x.toFixed(2) + ',' + y.toFixed(2);
    function edges(points, radiusAt) {
      const left = [], right = [];
      const end = points.length - 1;
      for (let i = 0; i <= end; i++) {
        const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(end, i + 1)];
        const dx = after.x - before.x, dy = after.y - before.y;
        const norm = Math.hypot(dx, dy) || 1;
        const radius = radiusAt(i / end, dy / norm);
        const nx = -dy / norm * radius, ny = dx / norm * radius;
        left.push(xy(p.x + nx, p.y + ny));
        right.push(xy(p.x - nx, p.y - ny));
      }
      return {left, right};
    }

    // Use the same lengths for the wet nib and the deposited ink. Cache points once,
    // in the word's local space, so a resize cannot detach the tip from the letters.
    const route = paths.map(path => {
      const length = path.getTotalLength();
      const ms = Number(path.dataset.ms);
      const count = Math.max(2, Math.ceil(length / 1.65));
      const matrix = path.transform.baseVal.consolidate()?.matrix;
      const points = Array.from({length: count + 1}, (_, i) => {
        const p = path.getPointAtLength(length * i / count);
        return matrix ? p.matrixTransform(matrix) : p;
      });
      const stroke = {path, points, length, ms, distance, start: duration};
      const width = Number(path.dataset.width);
      if (width) {
        stroke.mark = document.createElementNS(pen.namespaceURI, 'path');
        dryInk.append(stroke.mark);
        // The same downstroke pressure and end tapers used to draw the embedded face.
        stroke.edges = edges(points, (u, directionY) => {
          const pressure = .63 + .51 * (.5 + .5 * directionY);
          const taper = .24 + .76 * Math.min(1, u / .038, (1 - u) / .045) ** .68;
          return width * .5 * pressure * taper;
        });
      }
      distance += length;
      duration += ms;
      return stroke;
    });

    function pointOn(points, fraction) {
      const at = clamp(fraction) * (points.length - 1);
      const i = Math.min(Math.floor(at), points.length - 2);
      return {x: lerp(points[i].x, points[i + 1].x, at - i), y: lerp(points[i].y, points[i + 1].y, at - i)};
    }

    function tipAt(travelled, index) {
      while (index > 0 && travelled < route[index].distance) index--;
      const stroke = route[index];
      return pointOn(stroke.points, (travelled - stroke.distance) / stroke.length);
    }

    function reveal(stroke, fraction) {
      if (stroke.path === flourish) {
        flourish.style.visibility = 'visible';
        flourish.style.strokeDashoffset = String(1 - fraction);
      }
      if (!stroke.mark || fraction <= 0) return;
      // Grow just this stroke. A word-wide mask would uncover future letters at crossings.
      const count = 1 + Math.floor(fraction * (stroke.points.length - 1));
      const left = stroke.edges.left.slice(0, count);
      const right = stroke.edges.right.slice(0, count).reverse();
      if (fraction < 1) {
        const tip = pointOn(stroke.points, fraction);
        left.push(xy(tip.x, tip.y));
      }
      stroke.mark.setAttribute('d', 'M' + left.join(' L') + ' L' + right.join(' L') + ' Z');
    }

    function wetStroke(index, t, fraction) {
      const stroke = route[index];
      const head = stroke.distance + fraction * stroke.length;
      const speed = stroke.length / stroke.ms * (1 - .48 * Math.cos(2 * Math.PI * t));
      const easingOff = stroke.path === flourish ? Math.min(1, (1 - t) / .30) : 1;
      const contact = stroke.path === lift ? 1 - .86 * Math.sin(Math.PI * t) : 1;
      const maxTail = stroke.path === approach ? 73 : 32;
      const tail = Math.min(head, (8 + (maxTail - 8) * (1 - Math.exp(-speed))) * easingOff);

      // A tapered sliver bends around the actual pen track, including the joins.
      // Downstrokes press wider; the lifted pen leaves no line between the strokes of H.
      const spine = Array.from({length: 19}, (_, i) => tipAt(head - tail * (1 - i / 18), index));
      const {left, right} = edges(spine, (u, directionY) => {
        const pressure = (2.12 + .64 * directionY) * (.52 + .68 * u) * Math.sin(Math.PI * u) ** .72;
        return pressure * easingOff * (.7 + .3 * contact);
      });
      const first = spine[0], last = spine[18];
      gradient.setAttribute('x1', first.x);
      gradient.setAttribute('y1', first.y);
      gradient.setAttribute('x2', last.x);
      gradient.setAttribute('y2', last.y);
      const visibility = Math.min(1, head / 12) * easingOff;
      pen.setAttribute('d', 'M' + left.join(' L') + ' L' + right.reverse().join(' L') + ' Z');
      pen.setAttribute('opacity', (visibility * contact).toFixed(3));
      // The round nib stays visible while the pen is lifted between the two strokes of H.
      nib.setAttribute('transform', `translate(${last.x} ${last.y}) scale(${(.82 + .18 * contact) * easingOff})`);
      nib.setAttribute('opacity', (visibility * (.7 + .3 * contact)).toFixed(3));
    }

    return new Promise(resolve => {
      let index = 0, started;
      function frame(now) {
        if (started === undefined) started = now;
        const elapsed = now - started;
        while (index < route.length && (elapsed >= route[index].start + route[index].ms || motion.matches)) {
          reveal(route[index++], 1);
        }
        if (intro.hidden || index === route.length) {
          pen.setAttribute('opacity', '0');
          pen.removeAttribute('d');
          nib.setAttribute('opacity', '0');
          resolve();
          return;
        }
        const stroke = route[index];
        const t = clamp((elapsed - stroke.start) / stroke.ms);
        const fraction = t - .48 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
        reveal(stroke, fraction);
        wetStroke(index, t, fraction);
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  async function run() {
    try {
      // Start only after the loader's first layout; drawing is independent of CDN scripts.
      await writeSignature();
      if(intro.hidden)return cleanup();
      intro.classList.add('is-signed');
      await sleep(motion.matches ? 60 : 290);
      if(!motion.matches)await impactEffect();else { drawComet(LODGE_X,FINAL_TAIL,0,.7); intro.classList.add('is-color-complete'); }
      if(intro.hidden)return cleanup();
      await resources;
      if(intro.hidden)return cleanup();
      document.body.classList.remove('is-preloading');
      intro.classList.add('is-revealing');
      await sleep(motion.matches?200:880);
      cleanup();
    }catch(error){console.warn('Signature intro skipped:',error);cleanup();}
  }
  // The BFCache can restore a page mid-animation. Do not leave an overlay on it.
  window.addEventListener('pageshow',e=>{if(e.persisted)cleanup();});
  requestAnimationFrame(()=>requestAnimationFrame(run));
})();
