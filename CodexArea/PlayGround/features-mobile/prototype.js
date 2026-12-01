(() => {
  'use strict';
  const mobile = document.querySelector('#features-sp');
  const pin = mobile.querySelector('.m-feature-pin');
  const viewport = mobile.querySelector('.m-viewport');
  const track = mobile.querySelector('.m-track');
  const roof = mobile.querySelector('.m-roof');
  const header = document.querySelector('.site-header');
  const panels = [...mobile.querySelectorAll('.m-panel')];
  const buttons = [...mobile.querySelectorAll('[data-mobile-slide]')];
  const pagination = mobile.querySelector('.m-pagination');
  const preference = matchMedia('(max-width:767px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
  const smooth = v => { v=clamp(v); return v*v*(3-2*v); };
  let frame=0, lastY=scrollY, up=0, down=0, hideRequested=false;
  let introShown=false, introTimer=0, active=-1, drag=null, navigationFrame=0;
  let wheelUsed=false, wheelDirection=0, wheelDistance=0, wheelTimer=0;
  let displayedNavHide=0, previousNavFrame=null;
  function geometry() {
    const headerHeight=header.offsetHeight;
    const step=innerHeight;
    const hold=step*.28;
    return {headerHeight,step,hold,start:mobile.getBoundingClientRect().top+scrollY-headerHeight,travel:hold+step*3};
  }
  function fullyPinned(){
    if(!preference.matches || document.body.classList.contains('menu-open'))return false;
    const g=geometry(),rect=pin.getBoundingClientRect(),top=parseFloat(getComputedStyle(pin).top)||0;
    return scrollY>=g.start-2 && scrollY<=g.start+g.travel+g.headerHeight+1 &&
      Math.abs(rect.top-top)<=2 && rect.bottom<=innerHeight+2;
  }
  function showHeader() {
    displayedNavHide=0;
    previousNavFrame=null;
    document.documentElement.style.removeProperty('--demo-nav-hide');
    document.body.classList.remove('demo-nav-hidden');
    header.inert=false;
    header.removeAttribute('aria-hidden');
  }
  function fitMedia() {
    const sizes=[...mobile.querySelectorAll('.m-media')].map(media=>({media,w:media.clientWidth,h:media.clientHeight}));
    sizes.forEach(({media,w,h},index)=>{
      const ratio=[345/700+449/723,437/723+287/669,.79][index];
      const note=media.querySelector('.areas-note');
      const stack=media.querySelector('.m-stack');
      const gap=parseFloat(getComputedStyle(stack).rowGap)||12;
      const extra=(index===1 ? 34+2*(parseFloat(getComputedStyle(note).lineHeight)||12) : [12,0,38][index])
        +(gap-12)*(stack.children.length-1);
      const width=Math.max(1,Math.floor(Math.min(w,(h-extra)/ratio)));
      if(stack.style.width!==width+'px')stack.style.width=width+'px';
    });
  }
  function render(now) {
    frame=0;
    if(!preference.matches) { showHeader();pin.classList.remove('m-touch-locked'); clearTimeout(introTimer);introTimer=0;return; }
    const g=geometry();
    const distance=scrollY-g.start;
    const inside=distance>=-1 && distance<=g.travel+g.headerHeight+1;
    const position=clamp((distance-g.hold)/g.step,0,3);
    const collapse=smooth(position/.85);
    if(!inside || position<.025)hideRequested=false;
    if(document.body.classList.contains('menu-open'))hideRequested=false;
    const targetHidden=inside && hideRequested ? collapse : 0;
    const navDelta=previousNavFrame===null?1000/60:Math.min(50,Math.max(0,now-previousNavFrame));
    if(reduced.matches)displayedNavHide=targetHidden;
    else displayedNavHide+=(targetHidden-displayedNavHide)*(1-Math.exp(-navDelta/75));
    if(Math.abs(targetHidden-displayedNavHide)<.001)displayedNavHide=targetHidden;
    const navAnimating=displayedNavHide!==targetHidden;
    previousNavFrame=navAnimating?now:null;
    const hidden=displayedNavHide;
    document.documentElement.style.setProperty('--demo-nav-hide',String(hidden));
    document.body.classList.toggle('demo-nav-hidden',hidden>.995);
    header.inert=hidden>.995;
    if(header.inert)header.setAttribute('aria-hidden','true');else header.removeAttribute('aria-hidden');
    pin.style.setProperty('--nav-space',g.headerHeight*(1-hidden)+'px');
    const expanded=innerWidth*.378,compact=innerWidth*.21;
    pin.style.setProperty('--roof-height',expanded+(compact-expanded)*collapse+'px');
    pin.style.setProperty('--roof-shoulder','0%');
    pin.style.setProperty('--roof-label-top',24-19*collapse+'px');
    pin.style.setProperty('--roof-title-opacity',1-collapse);
    roof.querySelector('h2').setAttribute('aria-hidden',String(collapse>.99));
    track.style.transform=`translate3d(${-position*viewport.clientWidth}px,0,0)`;
    const index=Math.round(position);
    pagination.hidden=inside && index>0 && hidden<.995;
    pin.dataset.group=panels[index].dataset.group;
    mobile.dataset.slidePosition=position.toFixed(4);
    mobile.dataset.inside=String(inside);
    mobile.dataset.roofCollapse=collapse.toFixed(4);
    if(index!==active){
      active=index;
      panels.forEach((panel,i)=>{panel.inert=i!==index;panel.setAttribute('aria-hidden',String(i!==index));});
      buttons.forEach((button,i)=>button.setAttribute('aria-current',String(i===index)));
      mobile.querySelector('.m-live').textContent=index===0?'刷頭前導，第1張，共4張':`亮點0${index}，第${index+1}張，共4張`;
    }
    if(inside && position<.15 && !introShown && !introTimer){
      introTimer=setTimeout(()=>{
        introTimer=0;
        const now=geometry();
        if(scrollY>=now.start-2 && scrollY<now.start+now.hold+now.step*.15){
          introShown=true;mobile.querySelector('.m-intro-art').classList.add('revealed');
        }
      },reduced.matches?0:160);
    }
    pin.classList.toggle('m-touch-locked',fullyPinned());
    fitMedia();
    if(navAnimating)schedule();
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render);}
  function resize(){
    if(preference.matches){const g=geometry();mobile.style.height=innerHeight+g.travel+'px';}
    else mobile.style.height='';
    drag=null;schedule();
  }
  function animateTo(target){
    cancelAnimationFrame(navigationFrame);
    const from=scrollY;
    if(reduced.matches || Math.abs(target-from)<1){scrollTo({top:target,behavior:'instant'});navigationFrame=0;schedule();return;}
    const started=performance.now();
    function tick(now){const p=clamp((now-started)/420);scrollTo({top:from+(target-from)*(1-Math.pow(1-p,3)),behavior:'instant'});if(p<1)navigationFrame=requestAnimationFrame(tick);else navigationFrame=0;}
    navigationFrame=requestAnimationFrame(tick);
  }
  function navigate(index){
    const g=geometry();
    if(index<0){animateTo(Math.max(0,g.start-90));return;}
    if(index>3){animateTo(g.start+g.travel+g.headerHeight+90);return;}
    animateTo(g.start+(index===0?0:g.hold+index*g.step));
  }
  function stopNavigation(){cancelAnimationFrame(navigationFrame);navigationFrame=0;}
  window.addEventListener('wheel',event=>{
    if(!fullyPinned())return;
    const delta=Math.abs(event.deltaY)>=Math.abs(event.deltaX)?event.deltaY:event.deltaX;
    if(!delta)return;
    const direction=Math.sign(delta),index=Math.max(0,active);
    if(direction<0){hideRequested=false;schedule();}
    if((index===0 && direction<0)||(index===3 && direction>0)){
      if(!wheelUsed){stopNavigation();return;}
    }
    event.preventDefault();
    clearTimeout(wheelTimer);
    wheelTimer=setTimeout(()=>{wheelUsed=false;wheelDirection=0;wheelDistance=0;},200);
    if(wheelDirection && wheelDirection!==direction){wheelUsed=false;wheelDistance=0;stopNavigation();}
    wheelDirection=direction;
    if(wheelUsed)return;
    wheelDistance+=Math.abs(delta)*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    if(wheelDistance<12)return;
    wheelUsed=true;navigate(clamp(index+direction,0,3));
  },{passive:false});
  window.addEventListener('touchstart',stopNavigation,{passive:true});
  window.addEventListener('pointerdown',stopNavigation,{passive:true});
  window.addEventListener('keydown',event=>{if(!event.defaultPrevented && ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))stopNavigation();});
  buttons.forEach((button,i)=>button.addEventListener('click',()=>navigate(i)));
  viewport.addEventListener('keydown',event=>{
    if(!preference.matches || !['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(event.key))return;
    const next=active+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1);
    if((next<0 || next>3) && ['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();navigate(clamp(next,0,3));
  });
  pin.addEventListener('pointerdown',event=>{
    if(!preference.matches || !event.isPrimary || event.button!==0)return;
    if(event.target.closest('button,a') || !fullyPinned())return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,scroll:scrollY,index:Math.max(0,active),dx:0,dy:0,axis:null};
  });
  pin.addEventListener('pointermove',event=>{
    if(!drag || event.pointerId!==drag.id)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;drag.dx=dx;drag.dy=dy;
    if(!drag.axis && Math.max(Math.abs(dx),Math.abs(dy))>10){
      drag.axis=Math.abs(dx)>Math.abs(dy)*1.15?'x':'y';
      pin.setPointerCapture(event.pointerId);viewport.classList.add('dragging');
    }
    if(drag.axis){
      event.preventDefault();const g=geometry(),distance=drag.axis==='x'?dx/viewport.clientWidth:dy/pin.clientHeight;
      scrollTo({top:clamp(drag.scroll-distance*(g.step+(drag.index===0?g.hold:0)),g.start,g.start+g.travel),behavior:'instant'});
    }
  });
  function endDrag(event){
    if(!drag || event.pointerId!==drag.id)return;
    const gesture=drag;drag=null;viewport.classList.remove('dragging');
    if(pin.hasPointerCapture(event.pointerId))pin.releasePointerCapture(event.pointerId);
    if(gesture.axis){
      const distance=gesture.axis==='x'?gesture.dx:gesture.dy;
      const direction=event.type==='pointercancel'||Math.abs(distance)<35?0:-Math.sign(distance);
      navigate(gesture.axis==='x'?clamp(gesture.index+direction,0,3):gesture.index+direction);
    }
  }
  pin.addEventListener('pointerup',endDrag);pin.addEventListener('pointercancel',endDrag);
  window.addEventListener('scroll',()=>{
    const delta=scrollY-lastY;lastY=scrollY;
    if(delta<0){up-=delta;down=0;if(up>=5)hideRequested=false;}
    if(delta>0){down+=delta;up=0;if(down>=8)hideRequested=true;}
    schedule();
  },{passive:true});
  window.addEventListener('resize',resize);preference.addEventListener('change',resize);
  new ResizeObserver(schedule).observe(viewport);
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[data-go]');
    if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    stopNavigation();
    const name=link.dataset.go;
    if(['products','features','comparison'].includes(name)){
      event.preventDefault();history.replaceState(null,'',location.pathname+location.search+'#'+name);window.dispatchEvent(new Event('ha:route'));
      const target=name==='features'?(preference.matches?mobile:document.querySelector('#features')):document.getElementById(name);
      scrollTo({top:target.getBoundingClientRect().top+scrollY-header.offsetHeight,behavior:'instant'});
    }else{
      event.preventDefault();location.href=new URL('_test_index.html#'+name,document.baseURI).href;
    }
  });
  function followHash(){
    if(!['#features','#features-sp'].includes(location.hash))return;
    stopNavigation();
    const target=preference.matches?mobile:document.querySelector('#features');
    scrollTo({top:target.getBoundingClientRect().top+scrollY-header.offsetHeight,behavior:'instant'});schedule();
  }
  window.addEventListener('hashchange',followHash);
  resize();
  Promise.all([...document.images].map(img=>img.decode().catch(()=>{}))).then(()=>{resize();requestAnimationFrame(followHash);});
  document.body.dataset.ready='true';window.dispatchEvent(new Event('ha:ready'));
})();
