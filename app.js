/* Each project belongs to a physical tooth; its plate unfolds at the center. */
(() => {
  const body=document.body,reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const roomy=matchMedia('(min-width: 1000px) and (min-height: 720px)');
  const motionButton=document.querySelector('.motion-control');
  let userMotionOff=false,compact=false,fitFallback=false,active=0,pending=false,lastFocus=null,state=GearSequence.at(0);
  try{userMotionOff=localStorage.getItem('zaq-motion')==='off';}catch{}
  const story=document.querySelector('.tooth-story'),stage=document.querySelector('.tooth-stage'),lane=document.querySelector('.tooth-lane');
  const teeth=[...document.querySelectorAll('[data-tooth]')],selectors=[...document.querySelectorAll('[data-tooth-select]')];
  /* The sequence length is whatever the markup holds, so trimming the carousel
     is an HTML edit and never a second edit in here. */
  const COUNT=teeth.length,LAST=COUNT-1;
  const prev=document.querySelector('#tooth-prev'),next=document.querySelector('#tooth-next'),compactButton=document.querySelector('#tooth-compact');
  const names=['Motorcycle Assembly','Kinematic Gear-Drive Vehicle','Applied CFD: Five Fluid Systems','Stair-Climbing Robot'];
  const projectPicker=document.querySelector('#project-picker');
  const clamp=GearSequence.clamp;
  function motionOff(){return userMotionOff||reduce.matches;}
  function orbit(){return body.classList.contains('tooth-orbit');}
  function bounds(){return {start:story.getBoundingClientRect().top+scrollY-80,range:Math.max(1,story.offsetHeight-stage.offsetHeight)};}
  function paint(s,announce=false){
    /* An index past the end would hide every tooth and leave an empty gear band,
       which is what a cached older copy of this file did against newer markup.
       Clamping means a count mismatch degrades to a wrong project, never a blank one. */
    state=s;active=clamp(s.index,0,LAST);
    const h=lane.clientHeight,w=lane.clientWidth,fullW=w-230,fullH=Math.min(470,Math.max(370,h-80)),cy=h/2,cx=-55,r=245;
    story.style.setProperty('--tooth-angle',(-s.position*60)+'deg');
    story.style.setProperty('--lane-middle',cy+'px');
    teeth.forEach((tooth,i)=>{
      const d=i-s.position,angle=d*Math.PI/3,isCurrent=i===active,opening=isCurrent?s.open:0;
      tooth.classList.toggle('is-current',isCurrent);
      if(orbit()){
        const visible=Math.abs(d)<1.28;
        /* The plate grows from the tooth ROOT so plate and gear read as one piece. */
        const rootX=cx+r*Math.cos(Math.PI/3),capX=cx+r*Math.cos(angle);
        const inset=isCurrent?(capX-rootX)*opening:0;
        const width=130+(fullW-130)*opening+inset,height=76+(fullH-76)*opening;
        const x=capX-inset,y=cy+r*Math.sin(angle)-height/2;
        tooth.style.setProperty('--root-inset',inset+'px');
        tooth.hidden=!visible;tooth.style.width=width+'px';tooth.style.height=height+'px';
        tooth.style.transform=`translate(${x}px, ${y}px)`;
        tooth.style.setProperty('--plate-width',fullW+'px');tooth.style.setProperty('--plate-height',fullH+'px');
        tooth.style.setProperty('--content-opacity',clamp((opening-.55)/.45,0,1));
        tooth.style.setProperty('--preview-opacity',1-clamp(opening*3,0,1));
        /* Neighbour caps sit in FRONT of the plate. */
        tooth.style.zIndex=isCurrent?'2':'4';
        // Partial and neighboring plates are previews; only the fully docked project is actionable.
        tooth.inert=!(isCurrent&&opening>.97);tooth.setAttribute('aria-hidden',String(!(isCurrent&&opening>.97)));
      }else{
        tooth.hidden=!isCurrent;tooth.removeAttribute('style');tooth.inert=!isCurrent;tooth.setAttribute('aria-hidden',String(!isCurrent));
      }
    });
    selectors.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
    if(projectPicker)projectPicker.value=String(active);
    document.querySelector('#tooth-count').textContent=String(active+1).padStart(2,'0')+' OF '+String(COUNT).padStart(2,'0');
    document.querySelector('.tooth-track i').style.width=((active+1)/COUNT*100)+'%';
    document.querySelector('#tooth-hint').textContent=active===LAST?'Last project · keep scrolling to continue ↓':'Scroll to bring the next tooth into view ↓';
    prev.disabled=active===0;next.textContent=active===LAST?'Continue ↓':'→';next.setAttribute('aria-label',active===LAST?'Continue to all projects':'Next project');
    if(announce)document.querySelector('#tooth-status').textContent=`Project ${active+1} of ${COUNT}: ${names[active]}`;
  }
  /* The scroll position is the TARGET. What gets painted eases toward it every
     frame, so a coarse wheel step still renders a continuous retract/turn/expand
     instead of jumping the whole transition in one frame. Monotonic: the eased
     value only moves toward the target, so down-scroll indices never decrease. */
  /* ---------------------------------------------------------------------
     Scroll chooses WHICH project is active. The retract / turn / expand is
     then animated on a clock, not scrubbed by the wheel, which is what made
     it feel stepped: a coarse wheel notch used to cover a whole transition.
     The three phases deliberately OVERLAP and use an expo-out curve, so the
     plate is already turning before it has finished closing.
     --------------------------------------------------------------------- */
  const DUR=460;
  const expoOut=t=>t>=1?1:1-Math.pow(2,-10*t);
  const inOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const sub=(t,a,b)=>clamp((t-a)/(b-a),0,1);
  let fromIdx=0,toIdx=0,renderedIdx=0,animStart=0,animating=false,settled=true;
  function targetIndex(){
    const b=bounds();
    return clamp(Math.floor(clamp((scrollY-b.start)/b.range,0,0.99999)*COUNT),0,LAST);
  }
  function tick(now){
    animating=false;lastTickAt=now;
    if(!story||!orbit())return;
    const t=clamp((now-animStart)/DUR,0,1);
    const closing=1-expoOut(sub(t,0,.34));
    const opening=expoOut(sub(t,.62,1));
    const turn=inOut(sub(t,.26,.74));
    const position=fromIdx+(toIdx-fromIdx)*turn;
    const docked=Math.abs(position-Math.round(position))<1e-6;
    const open=fromIdx===toIdx?1:(t<.5?closing:opening);
    const idx=t<.5?fromIdx:toIdx; renderedIdx=idx;
    paint({position:docked?Math.round(position):position,
           index:idx,
           open:docked?open:0,
           progress:toIdx/COUNT,complete:toIdx===LAST});
    if(t<1){animating=true;requestAnimationFrame(tick);}
    else{fromIdx=toIdx;settled=true;}
  }
  function retarget(i){
    if(i===toIdx&&settled)return;
    if(i===toIdx)return;
    /* Restart from what is actually on screen, not from the previous tween's
       origin: otherwise a retarget mid-flight can show an index it has already
       passed, and the down-scroll sequence stops being monotonic. */
    fromIdx=settled?toIdx:renderedIdx;
    toIdx=i;settled=false;animStart=performance.now();
    if(motionOff()){fromIdx=toIdx;renderedIdx=toIdx;settled=true;paint({position:toIdx,index:toIdx,open:1,progress:toIdx/COUNT,complete:toIdx===LAST});return;}
    if(!animating||performance.now()-lastTickAt>400){animating=true;lastTickAt=performance.now();requestAnimationFrame(tick);}
  }
  function updateScroll(){
    pending=false;if(!story||!orbit())return;
    if(stage.offsetHeight>innerHeight-80+8){fitFallback=true;configure();return;}
    // A keyboard user's active link is not removed during reading or tabbing.
    if(teeth[active].contains(document.activeElement))return;
    retarget(targetIndex());
  }
  let scheduledAt=0,lastTickAt=0;
  /* `pending` and `animating` are latches guarding a queued animation frame. A
     bfcache restore (browser Back) or a frozen background tab can drop that frame
     without ever running the callback, which used to leave the latch stuck true:
     the gear then ignored every later scroll. Both now expire. */
  function schedule(){
    const now=performance.now();
    if(pending&&now-scheduledAt<400)return;
    pending=true;scheduledAt=now;requestAnimationFrame(updateScroll);
  }
  function configure(){
    body.classList.toggle('motion-off',motionOff());
    if(motionOff()&&document.getAnimations)document.getAnimations().forEach(a=>a.cancel());
    motionButton.setAttribute('aria-pressed',String(motionOff()));motionButton.textContent=reduce.matches?'Motion: reduced':motionOff()?'Motion: off':'Motion: on';
    if(!story)return;
    const enabled=roomy.matches&&!compact&&!motionOff()&&!fitFallback;
    body.classList.toggle('tooth-orbit',enabled);
    compactButton.textContent=enabled?'Compact view':'Scroll view';compactButton.setAttribute('aria-pressed',String(!enabled));
    compactButton.disabled=!roomy.matches||motionOff()||fitFallback;
    paint({position:active,index:active,open:1,progress:active/COUNT,complete:false});
    if(enabled)schedule();
  }
  function scrollInstant(top){const el=document.documentElement,old=el.style.scrollBehavior;el.style.scrollBehavior='auto';window.scrollTo({top,behavior:'auto'});el.style.scrollBehavior=old;}
  function choose(index){
    index=clamp(index,0,7);
    /* Compact mode: each project's copy is a different length, so swapping
       project changes the height of the whole gear band (measured: up to
       140px). That reflow moved the page under the reader and pushed the
       prev/next arrows off screen, so they had to scroll back up to change
       project again. Pin the toolbar's on-screen position across the change:
       measure it before, re-measure after the reflow, and absorb the
       difference. The page then does not appear to move at all. */
    const anchor=document.querySelector('.tooth-toolbar');
    const before=(!orbit()&&anchor)?anchor.getBoundingClientRect().top:null;
    fromIdx=toIdx;toIdx=index;renderedIdx=index;settled=true;
    paint({position:index,index,open:1,progress:index/COUNT,complete:false},true);
    if(orbit()){const b=bounds();scrollInstant(b.start+b.range*(index+.2)/COUNT);return;}
    if(!anchor)return;
    requestAnimationFrame(()=>{
      const header=document.querySelector('.header');
      const offset=(header?.getBoundingClientRect().height||80)+12;
      let r=anchor.getBoundingClientRect();
      if(before!==null&&Math.abs(r.top-before)>1){
        scrollInstant(scrollY+(r.top-before));
        r=anchor.getBoundingClientRect();
      }
      /* Only if the controls are genuinely off screen do we move the page. */
      if(r.bottom<offset||r.top>innerHeight-40)scrollInstant(scrollY+r.top-offset);
    });
  }
  if(story){
    body.classList.add('tooth-ready');
    selectors.forEach(b=>b.addEventListener('click',()=>choose(Number(b.dataset.toothSelect))));
    projectPicker?.addEventListener('change',()=>choose(Number(projectPicker.value)));
    prev.addEventListener('click',()=>choose(active-1));
    next.addEventListener('click',()=>{if(active===LAST)(document.querySelector('#all-projects')||document.querySelector('#experience')).scrollIntoView({behavior:motionOff()?'auto':'smooth'});else choose(active+1);});
    compactButton.addEventListener('click',()=>{compact=!compact;configure();const b=bounds();scrollInstant(orbit()?b.start+b.range*(active+.2)/COUNT:b.start);});
    addEventListener('scroll',schedule,{passive:true});addEventListener('resize',()=>{fitFallback=false;configure();schedule();},{passive:true});
    story.addEventListener('focusout',schedule);if('ResizeObserver'in window)new ResizeObserver(schedule).observe(lane);
  }
  /* Coming back from a project page, the browser restores the old scroll position
     but the gear may still be showing whatever it showed when the page was frozen.
     Clear the latches and snap the wheel to whatever the scroll position now means. */
  function resync(){
    pending=false;animating=false;
    if(!story)return;
    fitFallback=false;configure();
    if(!orbit())return;
    const i=targetIndex();
    fromIdx=toIdx=renderedIdx=i;settled=true;
    paint({position:i,index:i,open:1,progress:i/COUNT,complete:i===LAST});
    schedule();
  }
  addEventListener('pageshow',e=>{if(e.persisted)resync();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resync();});
  motionButton.addEventListener('click',()=>{const inside=story&&story.getBoundingClientRect().top<100&&story.getBoundingClientRect().bottom>100;userMotionOff=!userMotionOff;try{localStorage.setItem('zaq-motion',userMotionOff?'off':'on');}catch{}configure();if(inside){const b=bounds();scrollInstant(orbit()?b.start+b.range*(active+.2)/COUNT:b.start);}});
  reduce.addEventListener('change',configure);roomy.addEventListener('change',configure);configure();
  const menu=document.querySelector('.mobile-menu'),nav=document.querySelector('nav');
  function closeMenu(){menu.setAttribute('aria-expanded','false');nav.classList.remove('open');menu.textContent='Menu +';}
  menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);menu.textContent=open?'Close ×':'Menu +';});
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){closeMenu();menu.focus();}});
  const render=document.querySelector('#hero-render');
  const hasCad=!!document.querySelector('#inspect-cad');
  const alts={'01':'Motorcycle assembly, side view','02':'Motorcycle assembly, three-quarter front view','03':'Motorcycle assembly, three-quarter rear view'};
  document.querySelectorAll('[data-view]').forEach(b=>{
    b.setAttribute('aria-label',alts[b.dataset.view]);
    b.addEventListener('click',()=>{render.src=`assets/image-${b.dataset.view}.jpg`;render.alt=alts[b.dataset.view];document.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
  });
  if('IntersectionObserver' in window){
    const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){if(!motionOff()&&e.target.animate)e.target.animate([{opacity:.65,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:450,easing:'ease-out'});reveal.unobserve(e.target);}}),{threshold:.15});
    document.querySelectorAll('.index-card,.process-grid>a').forEach(el=>reveal.observe(el));
  }
  const inspect=document.querySelector('#inspect-cad');
  if(inspect){
    const pins=document.querySelector('.cad-hotspots'),notes=document.querySelector('#deb4a9-notes');
    const callouts=[['Frame / Weldments','Structural members form the motorcycle frame. Explore how the component geometry comes together in the complete assembly.'],['Fuel tank / Surfacing','The fuel tank was modelled with surfacing as a thin-wall body. The case study documents the modelling approach.'],['Assembly / Interfaces','The complete model brings 30 unique components and three subassemblies together. Open the project to inspect the other views.']];
    function sideView(){render.src='assets/image-01.jpg';render.alt=alts['01'];document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view==='01')));}
    inspect.addEventListener('click',()=>{const open=inspect.getAttribute('aria-expanded')!=='true';inspect.setAttribute('aria-expanded',String(open));inspect.textContent=open?'Close inspection −':'Inspect the design +';pins.hidden=!open;notes.hidden=!open;if(open)sideView();});
    document.querySelectorAll('[data-callout]').forEach(b=>b.addEventListener('click',()=>{const c=callouts[Number(b.dataset.callout)];document.querySelector('#deb4a9-note-title').textContent=c[0];document.querySelector('#deb4a9-note-text').textContent=c[1];document.querySelectorAll('[data-callout]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}));
    document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.view!=='01'){inspect.setAttribute('aria-expanded','false');inspect.textContent='Inspect the design +';pins.hidden=true;notes.hidden=true;}}));
  }
  const reviewButtons=[...document.querySelectorAll('[data-review]')];
  if(reviewButtons.length){body.classList.add('review-ready');reviewButtons.forEach(b=>b.addEventListener('click',()=>{const index=Number(b.dataset.review);reviewButtons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('[data-review-panel]').forEach(p=>{const current=Number(p.dataset.reviewPanel)===index;p.classList.toggle('current',current);p.hidden=!current;if(current&&!motionOff()&&p.animate)p.animate([{opacity:.4,transform:'translateX(12px)'},{opacity:1,transform:'translateX(0)'}],{duration:300,easing:'ease-out'});});document.querySelector('#review-status').textContent=b.textContent.trim()+' evidence shown';}));}
  const dialog=document.querySelector('.lightbox');
  if(dialog){
    document.querySelectorAll('.gal img,.proof img').forEach(img=>{
      const button=document.createElement('button');button.className='image-button';button.setAttribute('aria-label','Enlarge: '+img.alt);img.before(button);button.append(img);
      button.addEventListener('click',()=>{lastFocus=button;dialog.querySelector('img').src=img.src;dialog.querySelector('img').alt=img.alt;dialog.querySelector('p').textContent=img.closest('figure,.proof')?.querySelector('figcaption,.proof-label')?.textContent||img.alt;dialog.showModal();body.style.overflow='hidden';dialog.querySelector('button').focus();});
    });
    dialog.querySelector('.close-lightbox').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{body.style.overflow='';lastFocus?.focus();});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  }
})();

/* ---- blurred backdrop source: each figure paints its own image behind ---- */
(function(){
  function paintBg(img){
    const host=img.closest('.gal figure')||img.closest('.tooth-content figure')||img.closest('.hero-image');
    if(!host)return;
    const url=img.currentSrc||img.getAttribute('src');
    if(url)host.style.setProperty('--bgimg',`url("${url}")`);
    /* Size the frame to the picture. Only when the picture's shape falls outside
       what the layout can give it does the blurred backdrop get used at all. */
    const w=img.naturalWidth,h=img.naturalHeight;
    if(w&&h){
      const ar=w/h, lo=0.80, hi=2.30;
      const use=Math.min(hi,Math.max(lo,ar));
      host.style.setProperty('--ar',use.toFixed(4));
      host.classList.toggle('fits', Math.abs(use-ar)<0.02);
    }
  }
  function all(){document.querySelectorAll('.gal img,.tooth-content figure img,.hero-image img').forEach(i=>{
    paintBg(i);                                   /* the src attribute is enough */
    if(!i.complete)i.addEventListener('load',()=>paintBg(i),{once:true});});}
  all();
  addEventListener('load',all);
  /* the view switcher swaps src, so repaint after any src change */
  const mo=new MutationObserver(ms=>ms.forEach(m=>{if(m.attributeName==='src')paintBg(m.target);}));
  document.querySelectorAll('.gal img,.tooth-content figure img,.hero-image img').forEach(i=>mo.observe(i,{attributes:true}));
})();

/* ---- smooth open/close for every <details> disclosure ---- */
(function(){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('details').forEach(d=>{
    const sum=d.querySelector('summary'); if(!sum)return;
    /* mark the + so CSS can rotate it to x */
    let mark=[...sum.children].reverse().find(el=>el.tagName==='B'&&el.textContent.trim()==='+');
    if(!mark){mark=document.createElement('b');mark.textContent='+';sum.appendChild(mark);}
    mark.classList.add('plus');
    /* wrap everything after the summary so it has a measurable box */
    const rest=[...d.childNodes].filter(n=>n!==sum);
    if(!rest.length)return;
    const body=document.createElement('div'); body.className='disclosure-body';
    rest.forEach(n=>body.appendChild(n)); d.appendChild(body);
    if(!d.open)body.style.height='0px';
    sum.addEventListener('click',e=>{
      if(reduce.matches)return;                 /* let the browser do it plainly */
      e.preventDefault();
      const opening=!d.open;
      if(opening){
        d.open=true; body.style.height='0px'; body.dataset.opening='1';
        requestAnimationFrame(()=>{body.style.height=body.scrollHeight+'px';});
        body.addEventListener('transitionend',function te(ev){
          if(ev.propertyName!=='height')return;
          body.style.height='auto'; delete body.dataset.opening;
          body.removeEventListener('transitionend',te);
        });
      }else{
        body.style.height=body.scrollHeight+'px'; body.dataset.closing='1';
        requestAnimationFrame(()=>{body.style.height='0px';});
        body.addEventListener('transitionend',function te(ev){
          if(ev.propertyName!=='height')return;
          d.open=false; delete body.dataset.closing;
          body.removeEventListener('transitionend',te);
        });
      }
    });
  });
})();

/* ---- all-project index: filtering, and the copy-email control ---- */
(function(){
  const grid=document.querySelector('.pj-grid');
  if(grid){
    const cards=[...grid.querySelectorAll('.pj-card')];
    const buttons=[...document.querySelectorAll('.pj-filter')];
    const shown=document.querySelector('#pj-shown');
    const status=document.querySelector('#pj-status');
    /* Cards are visible in the markup; JS only ever hides. With JS off every
       project stays on the page and every case-study link still works. */
    function apply(tag){
      let n=0;
      cards.forEach(c=>{const on=tag==='all'||c.dataset.tag===tag;c.hidden=!on;if(on)n++;});
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===tag)));
      if(shown)shown.textContent=String(n).padStart(2,'0');
      const label=(buttons.find(b=>b.dataset.filter===tag)||{textContent:tag}).textContent;
      if(status)status.textContent=`${n} project${n===1?'':'s'} shown, filtered by ${label}`;
    }
    buttons.forEach(b=>b.addEventListener('click',()=>apply(b.dataset.filter)));
    /* The card header is a real button so keyboard and touch reach the same
       content hover gives a mouse. Hover state is CSS only; this is the click path. */
    cards.forEach(c=>{
      const head=c.querySelector('.pj-head'); if(!head)return;
      head.addEventListener('click',()=>{
        const open=head.getAttribute('aria-expanded')==='true';
        head.setAttribute('aria-expanded',String(!open));
      });
    });
  }
  const copy=document.querySelector('.copy-email');
  if(copy){
    const original=copy.textContent;
    let timer=0;
    copy.addEventListener('click',async()=>{
      clearTimeout(timer);
      try{
        await navigator.clipboard.writeText(copy.dataset.copy);
        copy.dataset.state='done';copy.textContent='Copied ✓';
      }catch{
        /* clipboard is blocked in some contexts; the address stays selectable beside it */
        copy.dataset.state='fail';copy.textContent='Press Ctrl+C to copy';
      }
      timer=setTimeout(()=>{copy.dataset.state='idle';copy.textContent=original;},2600);
    });
  }
})();

/* ---- scroll progress bar and scroll reveal ---- */
(function(){
  const bar=document.querySelector('#scroll-bar');
  if(bar){
    let queued=false;
    const draw=()=>{
      queued=false;
      const doc=document.documentElement;
      const max=doc.scrollHeight-doc.clientHeight;
      bar.style.width=(max>0?Math.min(100,(scrollY/max)*100):0)+'%';
    };
    addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(draw);}},{passive:true});
    addEventListener('resize',draw,{passive:true});
    draw();
  }
  /* Elements are visible in the markup and only get .reveal once JS is running,
     so with JS off or the observer missing nothing is ever left hidden. */
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const off=()=>document.body.classList.contains('motion-off')||reduce.matches;
  if(!('IntersectionObserver' in window)||off())return;
  const targets=[...document.querySelectorAll(
    '.exp-strip>div,.role-detail,.pj-card,.skill,.credlist>li,.section-head,.about-stats>div,.marquee')];
  if(!targets.length)return;
  targets.forEach(el=>el.classList.add('reveal'));
  const io=new IntersectionObserver(entries=>{
    entries.forEach(e=>{
      if(!e.isIntersecting)return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  },{threshold:0,rootMargin:'0px 0px -12% 0px'});
  /* threshold must stay 0: an element taller than the viewport can never reach a
     fractional threshold, and would sit at opacity 0 forever. */
  targets.forEach(el=>io.observe(el));
  /* anything already on screen at load should not wait for a scroll */
  const sweep=()=>targets.forEach(el=>{
    if(el.classList.contains('is-in'))return;
    const r=el.getBoundingClientRect();
    if(r.top<innerHeight&&r.bottom>0){el.classList.add('is-in');io.unobserve(el);}
  });
  requestAnimationFrame(sweep);
  let pending=false;
  addEventListener('scroll',()=>{if(!pending){pending=true;
    requestAnimationFrame(()=>{pending=false;sweep();});}},{passive:true});
})();

/* Copy the visible certificate ID; verification stays on the official issuer site. */
(function(){
  document.querySelectorAll('[data-certificate-id]').forEach(button=>{
    let timer;
    button.addEventListener('click',async()=>{
      clearTimeout(timer);
      try{
        await navigator.clipboard.writeText(button.dataset.certificateId);
        button.textContent='ID copied ✓';
      }catch{
        button.textContent=button.dataset.certificateId;
        const range=document.createRange();range.selectNodeContents(button);
        const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
      }
      timer=setTimeout(()=>{button.textContent='Copy certificate ID';},3000);
    });
  });
})();

/* ---- ambient vector field --------------------------------------------
 * A fixed canvas behind every page. A grid of small arrows that swing to
 * point at the pointer and brighten as it nears them; with no pointer
 * (touch, or before the first move) they drift on a slow ambient curl so
 * the page is never visibly dead.
 *
 * Sits at z-index -1 under a transparent body, so it is always behind the
 * content and never intercepts a click. Sections that carry their own
 * opaque background (the gear band, the tooth faces) simply cover it.
 *
 * Honours the site's Motion control and prefers-reduced-motion through the
 * same body.motion-off class the rest of the site uses.
 */
(() => {
  'use strict';
  if (document.documentElement.hasAttribute('data-zaq-field')) return;
  document.documentElement.setAttribute('data-zaq-field', '');

  const SPACING = 46;        // px between arrows
  const LEN     = 15;        // arrow length, px
  const REACH   = 330;       // px, how far the pointer's influence carries
  const EASE    = 0.14;      // angle approach per frame
  const DIM     = 0.14;     // resting opacity
  const BRIGHT  = 0.78;      // opacity directly under the pointer

  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');

  const canvas = document.createElement('canvas');
  canvas.className = 'zaq-field';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d', {alpha: true});
  if (!ctx) return;
  body.prepend(canvas);

  let cols = 0, rows = 0, w = 0, h = 0, dpr = 1;
  let angles = new Float32Array(0);
  let px = -9999, py = -9999, hasPointer = false;
  let raf = 0, running = false, t0 = performance.now();

  const ink = () => getComputedStyle(document.documentElement)
    .getPropertyValue('--ink').trim() || '#f4eeec';
  const accent = () => getComputedStyle(document.documentElement)
    .getPropertyValue('--accent').trim() || '#ff8465';

  function rgb(hex) {
    const v = hex.replace('#', '');
    const n = v.length === 3 ? v.split('').map(c => c + c).join('') : v;
    return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16),
            parseInt(n.slice(4, 6), 16)];
  }
  let INK = rgb(ink()), ACC = rgb(accent());

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = Math.ceil(w / SPACING) + 1, r = Math.ceil(h / SPACING) + 1;
    if (c !== cols || r !== rows) {
      cols = c; rows = r;
      const next = new Float32Array(cols * rows);
      // Seed from the ambient field so a resize does not snap every arrow.
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++)
          next[j * cols + i] = ambient(i * SPACING, j * SPACING, 0);
      angles = next;
    }
    INK = rgb(ink()); ACC = rgb(accent());
  }

  /* A slow, divergence-free-looking swirl. Pure function of position and
     time, so it is stable across resizes and cheap to evaluate. */
  function ambient(x, y, t) {
    return Math.sin(x * 0.0042 + t * 0.00021) +
           Math.cos(y * 0.0049 - t * 0.00017) +
           Math.sin((x + y) * 0.0021 + t * 0.00011);
  }

  function frame(now) {
    raf = 0;
    const t = now - t0;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1;

    const reach2 = REACH * REACH;
    let moving = false;

    for (let j = 0; j < rows; j++) {
      const y = j * SPACING + SPACING * 0.5;
      for (let i = 0; i < cols; i++) {
        const x = i * SPACING + SPACING * 0.5;
        const k = j * cols + i;

        let target, pull = 0;
        if (hasPointer) {
          const dx = px - x, dy = py - y, d2 = dx * dx + dy * dy;
          if (d2 < reach2) {
            pull = 1 - Math.sqrt(d2) / REACH;
            pull *= pull;                     // tighten the falloff
            target = Math.atan2(dy, dx);
          }
        }
        if (pull <= 0) target = ambient(x, y, t);

        // Shortest-path approach to the target angle.
        let diff = target - angles[k];
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 0.0015) moving = true;
        angles[k] += diff * EASE;

        const a = angles[k];
        const alpha = DIM + (BRIGHT - DIM) * pull;
        const m = pull;
        const cr = Math.round(INK[0] + (ACC[0] - INK[0]) * m);
        const cg = Math.round(INK[1] + (ACC[1] - INK[1]) * m);
        const cb = Math.round(INK[2] + (ACC[2] - INK[2]) * m);
        ctx.strokeStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`;

        const half = LEN * (0.5 + 0.22 * m);
        const ca = Math.cos(a), sa = Math.sin(a);
        const x1 = x - ca * half, y1 = y - sa * half;
        const x2 = x + ca * half, y2 = y + sa * half;
        const head = 4.2 + 1.6 * m;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head);
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head);
        ctx.stroke();
      }
    }
    // The ambient field never settles, so keep going while we are on.
    if (running && (moving || !hasPointer || true)) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    resize();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf), raf = 0;
    ctx.clearRect(0, 0, w, h);
  }
  function off() { return body.classList.contains('motion-off') || reduce.matches; }
  function apply() { off() || document.hidden ? stop() : start(); }

  addEventListener('pointermove', e => {
    // A coarse pointer reports a tap, not a hover; let those pass so the
    // field stays on its ambient drift rather than jumping to each tap.
    if (coarse.matches) return;
    px = e.clientX; py = e.clientY; hasPointer = true;
  }, {passive: true});
  addEventListener('pointerleave', () => {hasPointer = false;}, {passive: true});
  addEventListener('blur', () => {hasPointer = false;});
  addEventListener('resize', () => {if (running) resize();}, {passive: true});
  document.addEventListener('visibilitychange', apply);
  reduce.addEventListener('change', apply);
  // The Motion button toggles body.motion-off; follow it.
  new MutationObserver(apply).observe(body, {attributes: true, attributeFilter: ['class']});

  apply();
})();

/* ---- project grid: fire the cards like pistons ------------------------
 * Columns fire in an offset order, not left to right, so a row reads as a
 * bank of cylinders turning over rather than a wipe. The resting state is the
 * CSS default; this only arms the animation, so if anything here fails the
 * grid is still fully visible and readable.
 */
(() => {
  'use strict';
  const grid = document.querySelector('.pj-grid');
  if (!grid || !('IntersectionObserver' in window)) return;
  const cards = [...grid.querySelectorAll('.pj-card')];
  if (!cards.length) return;

  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const off = () => body.classList.contains('motion-off') || reduce.matches;

  const STEP = 58;                 // ms between cylinders
  // Firing orders borrowed from real engines, picked by how many columns the
  // grid actually has at this width.
  const ORDER = {1: [0], 2: [0, 1], 3: [0, 2, 1], 4: [0, 2, 3, 1]};

  function columns() {
    const n = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
    return Math.max(1, Math.min(n, 4));
  }

  let io = null;
  function arm() {
    if (off()) { disarm(); return; }
    grid.classList.add('pistons-armed');
    const cols = columns();
    const order = ORDER[cols] || ORDER[3];
    io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const card = e.target;
        const i = cards.indexOf(card);
        const row = Math.floor(i / cols);
        const phase = order.indexOf(i % cols);          // position in firing order
        card.style.setProperty('--stroke', `${phase * STEP + row * 26}ms`);
        card.classList.add('is-fired');
        io.unobserve(card);
      });
    }, {threshold: 0, rootMargin: '0px 0px -8% 0px'});
    cards.forEach(c => io.observe(c));
    // Anything already on screen at arm time fires immediately.
    requestAnimationFrame(() => {
      cards.forEach(c => {
        const r = c.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > 0 && !c.classList.contains('is-fired')) {
          c.classList.add('is-fired'); io.unobserve(c);
        }
      });
    });
  }
  function disarm() {
    io?.disconnect(); io = null;
    grid.classList.remove('pistons-armed');
    cards.forEach(c => { c.classList.remove('is-fired'); c.style.removeProperty('--stroke'); });
  }

  /* The Motion button toggles body.motion-off; follow it. The armed flag
     lives on the grid, not on <body>, so this observer can never be woken by
     its own writes. `want` also guards against a no-op class write firing a
     mutation record, which is how the first version of this locked the tab. */
  let want = null;
  function sync() {
    const next = !off();
    if (next === want) return;
    want = next;
    next ? arm() : disarm();
  }
  new MutationObserver(sync).observe(body, {attributes: true, attributeFilter: ['class']});
  reduce.addEventListener('change', sync);
  sync();
})();

/* ---- only one project card open at a time ------------------------------
 * Hover opens a card in CSS. A click also latches one open via
 * aria-expanded, and the two could stack: a card clicked open stayed open
 * while a second opened under the pointer, so two bodies were expanded at
 * once and the grid jumped. Entering any card now clears every latched card
 * except the one under the pointer.
 */
(() => {
  'use strict';
  const grid = document.querySelector('.pj-grid');
  if (!grid) return;
  const heads = [...grid.querySelectorAll('.pj-head')];
  if (heads.length < 2) return;
  const clear = keep => heads.forEach(h => {
    if (h !== keep && h.getAttribute('aria-expanded') === 'true') {
      h.setAttribute('aria-expanded', 'false');       // attribute only, no synthetic clicks
    }
  });
  heads.forEach(head => {
    const card = head.closest('.pj-card');
    card?.addEventListener('pointerenter', () => clear(head));
    head.addEventListener('click', () => clear(head));
    head.addEventListener('focus', () => clear(head));
  });
})();
