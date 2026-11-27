(() => {
  "use strict";
  const assets = "../../Dev/assets/image/home/";
  const settings = {
    a: { title: "A · 經典斜光", duration: 450, description: "窄窄的銀白斜光快速滑過，收尾乾淨，最接近經典的拋光閃光。" },
    b: { title: "B · 柔霧亮光", duration: 900, description: "一團柔和的珍珠白亮光輕輕拂過，邊緣較柔，整體更淡、更慢。" },
    c: { title: "C · 星點閃光", duration: 1000, description: "幾個細小亮點依序閃一下，不使用長條掃光，像乾淨牙齒的局部反光。" },
    d: { title: "D · 雙道拋光", duration: 800, description: "兩條細細的亮白光接續滑過，節奏輕快，比單道閃光更有層次。" }
  };
  const contentControl = document.getElementById("content");
  const backgroundControl = document.getElementById("background");
  const speedControl = document.getElementById("speed");
  const views = [];
  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, p) => a+(b-a)*p;

  function makeMask(view) {
    const {stage, content, mask} = view;
    const bounds = stage.getBoundingClientRect();
    view.width = bounds.width; view.height = bounds.height;
    view.ratio = Math.min(devicePixelRatio || 1, 2);
    for (const canvas of [view.canvas, mask]) {
      canvas.width = Math.ceil(bounds.width*view.ratio);
      canvas.height = Math.ceil(bounds.height*view.ratio);
    }
    const ctx = mask.getContext("2d");
    ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
    for (const img of content.querySelectorAll("img")) {
      const r = img.getBoundingClientRect();
      if (img.complete && img.naturalWidth) ctx.drawImage(img,r.left-bounds.left,r.top-bounds.top,r.width,r.height);
    }
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const segmenter = new Intl.Segmenter(undefined,{granularity:"grapheme"});
    ctx.fillStyle = "white";
    ctx.textBaseline = "alphabetic";
    for (let node=walker.nextNode();node;node=walker.nextNode()) {
      const style=getComputedStyle(node.parentElement);
      ctx.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const m=ctx.measureText("Mg"), ascent=m.fontBoundingBoxAscent ?? parseFloat(style.fontSize)*.8;
      const descent=m.fontBoundingBoxDescent ?? parseFloat(style.fontSize)*.2;
      for (const {segment,index} of segmenter.segment(node.data)) {
        if (!segment.trim()) continue;
        range.setStart(node,index);range.setEnd(node,index+segment.length);
        const r=range.getBoundingClientRect();
        ctx.fillText(segment,r.left-bounds.left,r.top-bounds.top+(r.height-ascent-descent)/2+ascent);
      }
    }
    const rect=content.getBoundingClientRect();
    view.bounds={left:rect.left-bounds.left,top:rect.top-bounds.top,right:rect.right-bounds.left,bottom:rect.bottom-bounds.top};
    const pixels=ctx.getImageData(0,0,mask.width,mask.height).data;
    view.points=[];
    // Put the star centres on visible strokes rather than transparent gaps.
    for (const fraction of [.15,.38,.62,.85]) {
      const tx=mix(view.bounds.left,view.bounds.right,fraction)*view.ratio;
      const ty=(view.bounds.top+view.bounds.bottom)*.5*view.ratio;
      let best=null, distance=Infinity;
      for(let y=0;y<mask.height;y+=2)for(let x=0;x<mask.width;x+=2) {
        if(pixels[(y*mask.width+x)*4+3]<200)continue;
        const d=(x-tx)**2+(y-ty)**2;
        if(d<distance){distance=d;best={x:x/view.ratio,y:y/view.ratio};}
      }
      if(best)view.points.push(best);
    }
  }

  function band(ctx, view, progress, width, tilt, strength, silver=true) {
    const b=view.bounds, height=b.bottom-b.top;
    const x=mix(b.left-width-height*Math.abs(tilt),b.right+width+height*Math.abs(tilt),progress);
    ctx.save();
    ctx.transform(1,0,tilt,1,x,b.top);
    const g=ctx.createLinearGradient(-width,0,width,0);
    g.addColorStop(0,"#ffffff00");
    if(silver)g.addColorStop(.22,`rgba(150,150,150,${strength*.3})`);
    g.addColorStop(.46,`rgba(245,245,245,${strength*.7})`);
    g.addColorStop(.5,`rgba(255,255,255,${strength})`);
    g.addColorStop(.54,`rgba(245,245,245,${strength*.7})`);
    if(silver)g.addColorStop(.78,`rgba(150,150,150,${strength*.3})`);
    g.addColorStop(1,"#ffffff00");
    ctx.fillStyle=g;ctx.fillRect(-width,0,width*2,height);ctx.restore();
  }

  function draw(view, progress) {
    const ctx=view.canvas.getContext("2d");
    ctx.setTransform(view.ratio,0,0,view.ratio,0,0);
    ctx.clearRect(0,0,view.width,view.height);
    const b=view.bounds, width=b.right-b.left, height=b.bottom-b.top;
    if(view.id==="a") {
      band(ctx,view,progress,Math.max(12,width*.065),-.35,.85);
    } else if(view.id==="b") {
      const x=mix(b.left-width*.3,b.right+width*.3,progress);
      const y=(b.top+b.bottom)/2;
      ctx.save();ctx.translate(x,y);ctx.scale(1,Math.max(.5,height/Math.max(1,width)));
      const radius=width*.4, g=ctx.createRadialGradient(0,0,0,0,0,radius);
      g.addColorStop(0,"#ffffff99");g.addColorStop(.4,"#f2f2f26b");g.addColorStop(.72,"#b8b8b829");g.addColorStop(1,"#ffffff00");
      ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
    } else if(view.id==="c") {
      view.points.forEach((point,index)=>{
        const pulse=Math.sin(clamp((progress-index*.16)/.36)*Math.PI);
        if(pulse<=0)return;
        ctx.save();ctx.translate(point.x,point.y);ctx.scale(pulse,pulse);
        const radius=Math.max(12,height*.3), g=ctx.createRadialGradient(0,0,0,0,0,radius);
        g.addColorStop(0,"#ffffffd9");g.addColorStop(.3,"#ffffff80");g.addColorStop(.6,"#a8a8a84d");g.addColorStop(1,"#ffffff00");
        ctx.fillStyle=g;ctx.fillRect(-radius,-radius,radius*2,radius*2);
        ctx.fillStyle="#fffffff2";ctx.shadowColor="#b0b0b0";ctx.shadowBlur=5;
        ctx.beginPath();ctx.moveTo(0,-radius*.7);ctx.quadraticCurveTo(2,-2,radius*.7,0);ctx.quadraticCurveTo(2,2,0,radius*.7);ctx.quadraticCurveTo(-2,2,-radius*.7,0);ctx.quadraticCurveTo(-2,-2,0,-radius*.7);ctx.fill();ctx.restore();
      });
    } else {
      band(ctx,view,clamp(progress*1.35),Math.max(8,width*.035),.12,.9);
      band(ctx,view,clamp(progress*1.35-.32),Math.max(8,width*.035),.12,.65);
    }
    ctx.save();ctx.globalCompositeOperation="destination-in";
    ctx.drawImage(view.mask,0,0,view.width,view.height);ctx.restore();
    view.canvas.dataset.phase="shine";
    view.canvas.dataset.progress=progress.toFixed(3);
  }

  async function run(view) {
    const token=++view.token;
    cancelAnimationFrame(view.frame);
    await Promise.all([...view.content.querySelectorAll("img")].map(img=>img.decode().catch(()=>{})));
    await document.fonts.ready;
    if(token!==view.token)return;
    makeMask(view);
    view.status.textContent="播放中";
    const start=performance.now(), duration=settings[view.id].duration/Number(speedControl.value);
    function tick(now) {
      if(token!==view.token)return;
      const progress=clamp((now-start)/duration);
      if(progress>=1) {
        view.canvas.getContext("2d").clearRect(0,0,view.canvas.width,view.canvas.height);
        view.canvas.dataset.phase="done";view.status.textContent="可重播";return;
      }
      draw(view,progress);view.frame=requestAnimationFrame(tick);
    }
    view.frame=requestAnimationFrame(tick);
  }

  function setContent(view) {
    const mode=contentControl.value;
    view.content.replaceChildren();
    if(mode==="mixed") {
      view.content.className="demo-content mixed-content";
      view.content.innerHTML=`<h3>平凡的每一天，都成為精彩日子</h3><p><img src="${assets}logo_gray.png" alt="HaRENO/"><span>ハレの日</span></p>`;
    } else {
      view.content.className="demo-content";
      const img=new Image();img.src=assets+(mode==="white"?"logo_white.png":"logo_gray.png");img.alt="HaRENO/";
      view.content.append(img);
    }
    view.stage.dataset.background=backgroundControl.value;
  }

  for(const [id,config] of Object.entries(settings)) {
    const card=document.createElement("article");card.className="card";card.dataset.effect=id;
    card.innerHTML=`<div class="card-heading"><div><h2>${config.title}</h2><small>原速 ${(config.duration/1000).toFixed(2)} 秒 <span class="status">等待展示</span></small></div><button type="button">重播 ↻</button></div><div class="effect-stage"><div class="demo-content"></div><canvas aria-hidden="true"></canvas></div><p class="card-description">${config.description}</p>`;
    document.getElementById("cards").append(card);
    const view={id,card,stage:card.querySelector(".effect-stage"),content:card.querySelector(".demo-content"),canvas:card.querySelector("canvas"),mask:document.createElement("canvas"),status:card.querySelector(".status"),frame:0,token:0};
    setContent(view);card.querySelector("button").addEventListener("click",()=>run(view));views.push(view);
  }
  for(const control of [contentControl,backgroundControl,speedControl])control.addEventListener("change",()=>views.forEach(view=>{setContent(view);run(view);}));
  document.getElementById("replay-all").addEventListener("click",()=>views.forEach(run));
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){const view=views.find(v=>v.card===entry.target);run(view);observer.unobserve(entry.target);}
  },{threshold:.35});
  views.forEach(view=>observer.observe(view.card));
  let resizeTimer=0;
  window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>views.forEach(run),150);});
})();
