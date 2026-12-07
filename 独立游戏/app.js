/* 漆遇 — local-first, dependency-free interactive lacquer studio. */
'use strict';
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const STORAGE = 'qiyu-studio-v1';
  const COLLECTION = 'qiyu-collection-v1';
  const WORKSPACE = 'qiyu-workspace-v1';
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const has = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const shapes = {round: ['圆盘', '圆满 · 周而复始'], oval: ['长盘', '舒展 · 自在流动'], square: ['方匣', '方正 · 藏纳光阴']};
  const colors = {red: {name: '朱漆', base: '#922d22', dark: '#3b130f', light: '#b34532'}, black: {name: '玄漆', base: '#262c27', dark: '#070d0c', light: '#58604c'}, brown: {name: '褐漆', base: '#745035', dark: '#251a12', light: '#ab7e4c'}};
  const steps = [
    {name:'选胎', en:'SHAPE', subtitle:'择木为胎', title:'万千漆色，始于一胎。', description:'点选一件木胎，定下器物的模样。', note:'胎，是漆器的骨。此处选用木胎，传统漆器也有夹纻、竹胎等不同胎体。', hint:'点选一件胎骨', next:'下一步 · 制底'},
    {name:'制底', en:'PREPARE', subtitle:'三道灰，一程磨', title:'把不平，交给砂纸。', description:'选好目数，按住器物来回打磨，磨平每一道灰。', note:'传统制底要刮粗灰、中灰、细灰，每道阴干后再磨。粗灰找平、细灰修痕，目数要与灰相配。', hint:'选目数，按住器物打磨', next:'下一步 · 髹漆'},
    {name:'髹漆', en:'LACQUER', subtitle:'一髹一层', title:'以漆为衣，薄而有度。', description:'选一味漆色，按住器物涂抹，直到漆色铺满表面。', note:'髹，读作 xiū，即涂漆。传统髹漆薄施多层，每层之间还要阴干与修整。', hint:'按住器物涂抹，铺满漆色', next:'下一步 · 阴干'},
    {name:'阴干', en:'CURE', subtitle:'静候成膜', title:'不急不躁，静待漆成。', description:'调好温湿度，点击"入荫"开始阴干。', note:'大漆固化需要温暖潮湿的环境，并非晒干。本页范围与倒计时仅为演示。', hint:'调好温湿度，点击入荫', next:'下一步 · 装饰'},
    {name:'装饰', en:'DECORATE', subtitle:'随心入画', title:'把心意，点进漆光里。', description:'选金箔、螺钿或金线，在器物上点按或轻划，至少三笔。', note:'金箔取其闪烁，螺钿取其虹彩。真实制作中，不同装饰的黏结与罩护方式各有讲究。', hint:'在器物上轻点或拖动', next:'下一步 · 推光'},
    {name:'推光', en:'POLISH', subtitle:'磨退 · 灰擦 · 掌推', title:'光，是一层层擦出来的。', description:'按磨退、灰擦、掌推三段，依次把漆面擦匀。', note:'推光分三段：水砂纸磨退浮光，发团蘸瓦灰擦去磨痕，手掌蘸油灰推磨出光。真实工艺会用到 3000 甚至 8000 目。', hint:'按三段依次擦匀漆面', next:'完成，去落款'}
  ];

  /* ===== 制底：三道灰 =====
     每道灰一次"磨得动 / 磨得细"的取舍：
     目数偏粗 → 平整度涨得快，但留下深划痕；偏细 → 磨得慢，却能修掉上一道的划痕。
     同一道里先在粗目上找平、再换细目修痕，就是匠人真正在做的事。 */
  const GRITS = [40, 80, 120, 180, 240, 320, 400, 600];
  const COATS = [
    {name:'粗灰', grit:[40, 80],   target:90, tone:['#8d8577','#6b6357'], tip:'粗灰找起伏、去刮刀棱，40–80 目干磨最快。'},
    {name:'中灰', grit:[120, 180], target:91, tone:['#9a9383','#797265'], tip:'中灰填细陷，120–180 目，可以开始沾水磨。'},
    {name:'细灰', grit:[240, 320], target:92, tone:['#a8a191','#877f72'], tip:'细灰是为漆层铺床，240–320 目磨到不留划痕。'}
  ];
  /* 每种目数相对当前道的手感：半径决定磨得多快，scratch 决定留痕还是修痕 */
  const GRIND = {
    coarse: {radius:0.260, scratch: 1.00, burn:0.075},
    fit:    {radius:0.210, scratch: 0.12, burn:0.032},
    fine:   {radius:0.170, scratch: -1.60, burn:0.014}
  };
  /* 推光三段：介质不同，半径与光泽的性子也不同 */
  const PUSH = [
    {name:'磨退浮光', media:'水砂纸 1000–2000 目', verb:'磨', radius:0.240, tip:'磨掉罩漆后的浮光与研磨痕，让光变得均匀。'},
    {name:'灰擦',     media:'发团蘸瓦灰',           verb:'擦', radius:0.270, tip:'发团带瓦灰走细圈，把上一段的磨痕吃掉。'},
    {name:'掌推',     media:'手掌蘸油灰',           verb:'推', radius:0.310, tip:'掌心带一点温度与油灰，反复推磨，宝光才从里头透出来。'}
  ];
  const clampNum = (v, min, max, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; };

  /* ===== 四处常见瑕疵 =====
     真实漆作里的疵，往往不是"错"，而是留在器物上的证据。 */
  const FLAWS = {
    run:    { name:'流痕', where:'右肩', desc:'这一遍漆走得太厚，凝成一道垂流的痕。磨到最后它才显出来。', verse:'右肩有一道流痕，留之。' },
    bubble: { name:'气泡', where:'近足', desc:'髹得太急，底下封住了一口气。推光时才顶破出来。', verse:'近足曾起一泡，未补。' },
    dust:   { name:'落灰', where:'盘心', desc:'荫房里的一粒尘，正好落进了未干的漆。', verse:'盘心落过一尘，算作记号。' },
    nick:   { name:'磨穿', where:'边缘', desc:'掌推时手重了些，磨透了漆膜，露出底下的灰胎。', verse:'边缘微露胎，是手劲的凭据。' }
  };

  const fresh = () => ({version:1,step:0,unlocked:0,shape:'round',color:'red',grind:[],paint:[],polish:[],decor:[],material:'gold',brush:18,humidity:82,temperature:25,dry:0,sealed:false,finished:false,artworkId:null,name:'初见',trail:[],
    coat:0, grit:80, method:'dry', scratch:0, burn:0, dwell:0,
    pushStage:0, pushed:[0,0,0], flaw:null, flawAsked:false});
  function clean(raw) {
    if (!isRecord(raw) || raw.version !== 1) return fresh();
    const value = fresh();
    for (const key of Object.keys(value)) if (has(raw,key)) value[key] = raw[key];
    if (!has(shapes,value.shape)) value.shape = 'round';
    if (!has(colors,value.color)) value.color = 'red';
    value.step = Math.round(clampNum(value.step,0,5,0));
    value.unlocked = Math.max(value.step,Math.round(clampNum(value.unlocked,0,5,0)));
    for (const key of ['grind','paint','polish']) value[key] = Array.isArray(value[key]) ? [...new Set(value[key].filter(n => Number.isInteger(n) && n >= 0 && n < 400))] : [];
    value.decor = Array.isArray(value.decor) ? value.decor.filter(d => isRecord(d) && Number.isFinite(d.x) && Number.isFinite(d.y) && ['gold','shell','line'].includes(d.type)).slice(0,180).map(d => {
      const mark = {type:d.type,x:clampNum(d.x,-1.5,1.5,0),y:clampNum(d.y,-1.5,1.5,0),seed:Number(d.seed)>>>0};
      if (Number.isFinite(d.fromX) && Number.isFinite(d.fromY)) {mark.fromX=clampNum(d.fromX,-1.5,1.5,0);mark.fromY=clampNum(d.fromY,-1.5,1.5,0);}
      return mark;
    }) : [];
    value.sealed = value.sealed === true;
    value.finished = value.finished === true;
    value.artworkId = typeof value.artworkId === 'string' ? value.artworkId.slice(0,128) : null;
    value.name = typeof value.name === 'string' ? value.name.slice(0,16) : '初见';
    value.trail = Array.isArray(value.trail) ? value.trail.filter(text => typeof text === 'string').slice(0,16).map(text => text.slice(0,60)) : [];
    value.humidity = Math.max(50,Math.min(95,Number(value.humidity)||82));
    value.temperature = Math.max(15,Math.min(35,Number(value.temperature)||25));
    value.brush = Math.max(10,Math.min(28,Number(value.brush)||18));
    if (!['gold','shell','line'].includes(value.material)) value.material = 'gold';
    value.flaw = isRecord(value.flaw) && has(FLAWS, value.flaw.type) ? { type: value.flaw.type } : null;
    value.flawAsked = value.flawAsked === true;
    value.dry = Number(value.dry) >= 100 ? 100 : 0;

    /* 制底：老存档没有 coat 字段，若已磨满则视为三道俱成 */
    const legacyPrep = !('coat' in raw) && Array.isArray(raw.grind) && raw.grind.length > 200;
    value.coat = Math.round(clampNum(raw.coat, 0, 3, legacyPrep ? 3 : 0));
    if (value.coat >= 3) value.grind = [];
    value.grit = GRITS.includes(Number(value.grit)) ? Number(value.grit) : 80;
    value.method = value.method === 'wet' ? 'wet' : 'dry';
    value.scratch = clampNum(value.scratch, 0, 100, 0);
    value.burn = clampNum(value.burn, 0, 100, 0);
    value.dwell = clampNum(value.dwell, 0, 1, 0);

    /* 推光：老存档把三段压成了一段，磨满即视为三段俱成 */
    const legacyPolish = !Array.isArray(raw.pushed) && raw.sealed && Array.isArray(raw.polish) && raw.polish.length > 200;
    value.pushed = legacyPolish ? [100,100,100] : [0,1,2].map(i => Math.round(clampNum(Array.isArray(value.pushed)?value.pushed[i]:0,0,100,0)));
    value.pushStage = legacyPolish ? 3 : Math.round(clampNum(value.pushStage, 0, 3, 0));
    if (value.pushStage >= 3) value.polish = [];
    return value;
  }

  let storageOK = true;
  function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
  const savedWorkspace = load(WORKSPACE, null);
  const hasWorkspace = isRecord(savedWorkspace) && savedWorkspace.version === 1 && isRecord(savedWorkspace.state) && Array.isArray(savedWorkspace.collection);
  let state = clean(hasWorkspace ? savedWorkspace.state : load(STORAGE, null));
  let collection = hasWorkspace ? savedWorkspace.collection : load(COLLECTION, []);
  if (!Array.isArray(collection)) collection = [];
  collection = collection.slice(0,12).filter(a => a && typeof a.id === 'string' && a.state).map(a => ({...a,name:typeof a.name==='string'?a.name.slice(0,16):'未命名作品',state:clean(a.state)}));
  let saveTimer, toastTimer, pointer = null, previousPoint = null, queuedFrame = false, busy = false, timer = null;
  let previewColor = null;
  function remember(text) { if (!state.trail.includes(text)) state.trail.push(text); }
  /* 被拦下的那次点击要说的原因。单独存一份，是因为底部那行提示每次
     刷新状态都会重写；不存下来，刚说出口的原因会被立刻冲掉。 */
  let blockedMsg = null;
  let blockTimer = null;
  let renderedStep = -1;
  const canvas = $('#craft-canvas');
  const ctx = canvas.getContext('2d');

  /* ===== 阴干视听反馈：水珠粒子 / 环境警告 / 成膜微光 ===== */
  const dryFx = { active:false, startTime:0, justCured:0, particles:[] };
  const surfaceLight = {active:false, x:0, y:0};
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function initDryParticles() {
    const rng = rand(7182);
    const list = [];
    for (let i = 0; i < 96; i++) {
      const a  = rng() * Math.PI * 2;
      const rr = Math.sqrt(rng()) * 0.82;
      list.push({
        x: Math.cos(a) * rr,
        y: Math.sin(a) * rr * 0.92,
        r: 0.005 + rng() * 0.014,           // 归一化半径
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 1.1,
        grow:  rng() * 0.7
      });
    }
    dryFx.particles = list;
  }

  const grid = [];
  for (let y=0;y<20;y++) for (let x=0;x<20;x++) { const px=(x+.5)/10-1, py=(y+.5)/10-1; if (px*px+py*py<.91) grid.push({id:y*20+x,x:px,y:py}); }
  const gridById = new Map(grid.map(cell => [cell.id, cell]));
  function cellsAt(x, y, radius) {
    const out = [], r2 = radius * radius;
    for (const cell of grid) { const dx = cell.x - x, dy = cell.y - y; if (dx*dx + dy*dy < r2) out.push(cell); }
    return out;
  }
  function rand(seed) { let n=seed>>>0; return () => { n = (Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296; }; }
  function persist(nextState=state,nextCollection=collection) { localStorage.setItem(WORKSPACE,JSON.stringify({version:1,state:nextState,collection:nextCollection})); }
  function save() { clearTimeout(saveTimer); saveTimer=setTimeout(()=>{if(pointer!==null){save();return;}try{persist();storageOK=true;}catch{storageOK=false;}$('#save-status').textContent=storageOK?'进度自动保存在此浏览器':'浏览器无法保存进度，请保持页面打开并导出存档';},500); }
  function notify(message) { const el=$('#toast'); el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000); }
  function coverage(key, data=state) { return Math.min(100,Math.round(data[key].length/grid.length/0.82*100)); }
  /* 推光总进度：三段各占三分之一，当前段随打磨实时推进 */
  function polishLevel(data=state) {
    const done = (data.pushed || [0,0,0]).reduce((a,b)=>a+b,0);
    const cur = (data.pushStage||0) < 3 ? coverage('polish', data) : 0;
    return Math.min(100, Math.round((done + cur) / 3));
  }
  function currentCoat() { return COATS[Math.min(state.coat, 2)]; }
  function gritKind() {
    const coat = currentCoat();
    if (!coat) return 'fit';
    if (state.grit < coat.grit[0]) return 'coarse';
    if (state.grit > coat.grit[1]) return 'fine';
    return 'fit';
  }
  /* 一道灰磨好的条件：够平、且不留划痕 */
  function coatReady() {
    if (state.coat >= 3) return false;
    return coverage('grind') >= currentCoat().target && state.scratch <= 12;
  }
  function pushReady() { return state.sealed && state.pushStage < 3 && coverage('polish') >= 100; }
  function finishedStep(index) {
    return index===0
      || (index===1 && state.coat>=3)
      || (index===2 && coverage('paint')===100)
      || (index===3 && state.dry===100)
      || (index===4 && state.decor.length>=3)
      || (index===5 && state.sealed && state.pushStage>=3);
  }
  function readonly() { return state.step<state.unlocked || state.finished; }
  const shapeScale = shape => shape==='oval'?[1.17,.76]:shape==='square'?[.9,.9]:[1,.91];
  function pathShape(context, shape, r=1) { context.beginPath(); if(shape==='square')context.roundRect(-r,-r,r*2,r*2,r*.2);else context.arc(0,0,r,0,Math.PI*2); }
  function blend(a,b,t) { const aa=a.match(/\w\w/g).map(v=>parseInt(v,16)), bb=b.match(/\w\w/g).map(v=>parseInt(v,16)); return '#'+aa.map((v,i)=>Math.round(v+(bb[i]-v)*t).toString(16).padStart(2,'0')).join(''); }
  function leaf(context,x,y,size,random,tint='gold') {
    context.save();context.translate(x,y);context.rotate(random()*Math.PI*2);
    const gradient=context.createLinearGradient(-size,-size,size,size);
    if(tint==='shell'){gradient.addColorStop(0,'#e9ecd1');gradient.addColorStop(.26,'#73b4ae');gradient.addColorStop(.5,'#e9c9e9');gradient.addColorStop(.72,'#aecbbb');gradient.addColorStop(1,'#fff6cb');}
    else{gradient.addColorStop(0,'#6f4b1d');gradient.addColorStop(.28,'#dfc07c');gradient.addColorStop(.5,'#f0d69b');gradient.addColorStop(.74,'#9e762e');gradient.addColorStop(1,'#d4ad59');}
    context.fillStyle=gradient;context.beginPath();const count=tint==='shell'?5:6;
    for(let i=0;i<count;i++){const angle=i/count*Math.PI*2, radius=size*(.5+random()*.5);i?context.lineTo(Math.cos(angle)*radius,Math.sin(angle)*radius):context.moveTo(Math.cos(angle)*radius,Math.sin(angle)*radius);}context.closePath();context.fill();context.restore();
  }
  function drawVesselContent(context, data, options={}) {
    const {cx=500,cy=375,r=262,hero=false}=options;
    const [sx,sy]=shapeScale(data.shape), grind=coverage('grind',data)/100, paint=coverage('paint',data)/100, polish=polishLevel(data)/100;
    const preview = options.previewColor && has(colors, options.previewColor);
    const fullPaint=hero||paint>=1||preview, color=colors[preview ? options.previewColor : data.color];
    context.save();context.translate(cx,cy);context.rotate(hero?-.21: data.shape==='square'?-.05:0);context.scale(sx,sy);
    context.save();context.translate(10,28);context.scale(1.02,1.02);context.shadowColor='#21190955';context.shadowBlur=hero?45:28;context.shadowOffsetY=14;pathShape(context,data.shape,r);context.fillStyle='#40301a';context.fill();context.restore();
    const rim=context.createLinearGradient(-r,-r,r,r);rim.addColorStop(0,fullPaint?'#9b7950':'#b68d58');rim.addColorStop(.35,fullPaint?'#292119':'#9f7340');rim.addColorStop(.72,fullPaint?'#100f0c':'#65441f');rim.addColorStop(1,fullPaint?'#bd9661':'#c69f61');pathShape(context,data.shape,r);context.fillStyle=rim;context.fill();
    context.save();pathShape(context,data.shape,r*.975);context.clip();
    const random=rand(871);
    if((data.coat||0)>0 && !fullPaint && !hero){
      /* 已刮灰：器面是灰，不是木。磨得越平，颗粒与刮刀棱越淡 */
      const coat=COATS[Math.min(data.coat,3)-1], gi=Math.max(0,Math.min(1,grind));
      const base=context.createLinearGradient(-r,-r,r,r);
      base.addColorStop(0,coat.tone[0]);base.addColorStop(.5,blend(coat.tone[0],coat.tone[1],.45));base.addColorStop(1,coat.tone[1]);
      context.fillStyle=base;context.fillRect(-r,-r,r*2,r*2);
      /* 灰的颗粒：越磨越细 */
      context.fillStyle=`rgba(58,46,32,${.05+(1-gi)*.13})`;
      const specks=Math.round(1500*(1-gi*.85));
      for(let i=0;i<specks;i++){const x=(random()*2-1)*r,y=(random()*2-1)*r;if(x*x+y*y<r*r)context.fillRect(x,y,random()*2+.8,random()*2+.8);}
      /* 刮刀走向：磨平之前的一道道棱 */
      if(gi<.92){context.lineWidth=r*.013;context.strokeStyle=`rgba(255,252,240,${.09*(1-gi)})`;for(let i=0;i<12;i++){const y=-r+i*r/6;context.beginPath();context.moveTo(-r,y);context.bezierCurveTo(-r*.3,y+7,r*.3,y-8,r,y+random()*6);context.stroke();}}
      /* 划痕：粗目留下的平行细线，只有换细目才退得掉 */
      const scratch=data.scratch||0;
      if(scratch>6){const rng=rand(3311),alpha=Math.min(.5,scratch/300),lines=Math.round(6+scratch/7);context.strokeStyle=`rgba(70,56,38,${alpha})`;context.lineWidth=Math.max(.6,r*.0022);for(let i=0;i<lines;i++){const y=(rng()*2-1)*r*.94,sx=(rng()*.5-.25)*r,len=r*(1.1+rng()*.8),bend=(rng()-.5)*r*.07;context.beginPath();context.moveTo(sx,y);context.quadraticCurveTo(sx+len*.5,y+bend,sx+len,y+bend*.35);context.stroke();}}
      /* 磨穿：灰层被磨透，露出下面的木胎 */
      const burn=data.burn||0;
      if(burn>18){const rng=rand(9182),alpha=Math.min(.72,burn/140);for(let i=0;i<7;i++){const a2=rng()*Math.PI*2,rr=Math.sqrt(rng())*r*.82,px=Math.cos(a2)*rr,py=Math.sin(a2)*rr,pr=r*(.045+rng()*.075);const g=context.createRadialGradient(px,py,0,px,py,pr);g.addColorStop(0,`rgba(168,128,74,${alpha})`);g.addColorStop(.65,`rgba(122,88,48,${alpha*.7})`);g.addColorStop(1,'rgba(122,88,48,0)');context.fillStyle=g;context.beginPath();context.arc(px,py,pr,0,Math.PI*2);context.fill();}}
    }else{
      const wood=context.createLinearGradient(-r,-r,r,r);wood.addColorStop(0,blend('c9a96f','b7a183',grind*.5));wood.addColorStop(.45,blend('a9804b','b3a085',grind*.65));wood.addColorStop(1,blend('76502b','85715a',grind*.65));context.fillStyle=wood;context.fillRect(-r,-r,r*2,r*2);
      context.lineWidth=.7;
      for(let i=0;i<120;i++){let y=-r+i*r/60;context.beginPath();context.moveTo(-r,y);context.bezierCurveTo(-r*.4,y+20*Math.sin(i),r*.25,y-21,r,y+random()*12);context.strokeStyle=`rgba(60,30,10,${(.04+random()*.13)*(1-grind*.7)})`;context.stroke();}
      if(grind<1 && !fullPaint){context.fillStyle='#2c20161a';for(let i=0;i<650;i++){const x=(random()*2-1)*r,y=(random()*2-1)*r;context.fillRect(x,y,random()*2+1,1);}}
    }
    function lacquerFill() { const base=context.createLinearGradient(-r,-r,r,r);base.addColorStop(0,color.light);base.addColorStop(.25,color.base);base.addColorStop(1,color.dark);context.fillStyle=base;context.fillRect(-r,-r,r*2,r*2); }
    if(fullPaint){lacquerFill();}
    else if(data.paint.length){context.save();context.beginPath();for(const id of data.paint){const cell=gridById.get(id);if(cell){context.moveTo(cell.x*r+r*.11,cell.y*r);context.arc(cell.x*r,cell.y*r,r*.11,0,Math.PI*2);}}context.clip();lacquerFill();context.restore();}
    if(hero){
      for(let i=0;i<72;i++){let offset=(i-32)*5;context.beginPath();context.moveTo(-r-20,-r+offset);context.bezierCurveTo(-r*.5,-r*.2+offset,r*.2,-r*.2+offset,r+20,r*.25+offset);context.lineWidth=2+random()*13;context.strokeStyle=`rgba(${i%5===0?'137,58,31':'13,23,20'},${.27+random()*.7})`;context.stroke();}
      for(let i=0;i<29;i++){let offset=(i-12)*9;context.beginPath();context.moveTo(-r-20,-r*.9+offset);context.bezierCurveTo(r*.35,-r*.25+offset,-r*.25,r*.9+offset,r+20,r*.8+offset);context.lineWidth=1+random()*5;context.strokeStyle=`rgba(111,43,26,${.15+random()*.3})`;context.stroke();}
      for(let i=0;i<450;i++){let t=random(),x=-r+r*2*t,y=-r*.62+r*1.32*t+Math.sin(t*8)*r*.16+(random()-.5)*r*.37;if(x*x+y*y<r*r*.9)leaf(context,x,y,1+Math.pow(random(),3)*13,random);}
      for(let i=0;i<60;i++){let x=(random()*2-1)*r,y=(random()*2-1)*r;if(x*x+y*y<r*r*.7)leaf(context,x,y,1+random()*2.5,random);}
    }
    for(const decoration of data.decor){
      const rng=rand(decoration.seed||731),x=decoration.x*r,y=decoration.y*r;
      if(decoration.type==='line'){
        context.save();context.strokeStyle='#dfbd79';context.lineWidth=r*.009;context.lineCap='round';context.beginPath();context.moveTo((decoration.fromX??decoration.x-.025)*r,(decoration.fromY??decoration.y-.025)*r);if(Number.isFinite(decoration.fromX))context.lineTo(x,y);else context.quadraticCurveTo(x+r*.016,y-r*.025,x,y);context.stroke();context.restore();
      }else{const count=decoration.type==='shell'?4:13;for(let i=0;i<count;i++){const px=x+(rng()-.5)*r*.2,py=y+(rng()-.5)*r*.2;leaf(context,px,py,r*(decoration.type==='shell'?.018+rng()*.035:.003+Math.pow(rng(),2)*.032),rng,decoration.type);}}
    }
    if(fullPaint||data.paint.length){context.globalAlpha=hero?.4:.13;context.fillStyle='#d1a566';for(let i=0;i<1800;i++){let x=(random()*2-1)*r,y=(random()*2-1)*r;context.fillRect(x,y,.65,.65);}context.globalAlpha=1;}
    const depth=context.createRadialGradient(-r*.15,-r*.2,r*.1,0,0,r);depth.addColorStop(0,'#00000000');depth.addColorStop(.75,'#00000005');depth.addColorStop(.93,fullPaint?'#05070288':'#422a2333');depth.addColorStop(1,fullPaint?'#f1d7a127':'#f7e3b432');context.fillStyle=depth;context.fillRect(-r,-r,r*2,r*2);
    const shine=context.createRadialGradient(-r*.4,-r*.55,0,-r*.3,-r*.4,r*.9);shine.addColorStop(0,`rgba(255,247,215,${hero?.14:.03+polish*.23})`);shine.addColorStop(.6,'#fff8e405');shine.addColorStop(1,'#ffffff00');context.fillStyle=shine;context.fillRect(-r,-r,r*2,r*2);
    /* 推光三段的性子：灰擦出缎面，掌推出宝光 */
    const pushed=data.pushed||[0,0,0];
    if(!hero && pushed[1]>=100 && polish>.5){
      context.save();context.globalAlpha=.55*polish;
      for(let i=0;i<24;i++){const rr=r*(.16+i*.033)+Math.sin(i*2.3)*r*.004;context.beginPath();context.arc(0,0,rr,0,Math.PI*2);context.strokeStyle=`rgba(255,250,235,${.045+(i%3)*.014})`;context.lineWidth=1;context.stroke();}
      context.restore();
    }
    if(!hero && (data.pushStage||0)>=3){
      const glow=context.createRadialGradient(0,0,r*.35,0,0,r);
      glow.addColorStop(0,'rgba(255,244,210,0)');glow.addColorStop(.62,'rgba(255,238,196,.10)');glow.addColorStop(.88,'rgba(255,232,178,.26)');glow.addColorStop(1,'rgba(255,226,160,.14)');
      context.fillStyle=glow;context.beginPath();context.arc(0,0,r,0,Math.PI*2);context.fill();
    }
    if(data.sealed||hero){context.save();context.globalAlpha=hero?.28:.05+polish*.38;context.rotate(-.65);const streak=context.createLinearGradient(0,-r,0,r);streak.addColorStop(0,'#fff3d000');streak.addColorStop(.37,'#fff5d900');streak.addColorStop(.48,'#fff6d536');streak.addColorStop(.51,'#fff5e092');streak.addColorStop(.54,'#fff5d526');streak.addColorStop(.67,'#fff3d000');streak.addColorStop(1,'#fff3d000');context.fillStyle=streak;context.fillRect(-r*1.5,-r*1.5,r*3,r*3);context.restore();}
    context.restore();
    pathShape(context,data.shape,r*.947);context.strokeStyle=fullPaint?'#d6b06880':'#73502960';context.lineWidth=1.2;context.stroke();pathShape(context,data.shape,r*.91);context.strokeStyle=fullPaint?'#bd95522a':'#f2d1a05a';context.lineWidth=1;context.stroke();
    context.restore();
    drawFlawMark(context, data, cx, cy, r);
  }

  /* 留瑕：把瑕疵画在器面上，位置按类型固定在器物局部坐标，随缩放进退。
     它不是贴图——是这件器真正"带着"的那处痕，藏品缩略图与导出卡片上都在。 */
  const FLAW_SPOT = { run:[.60,-.36,1], bubble:[.28,.54,.55], dust:[-.20,-.12,.38], nick:[-.70,.14,.5] };
  function drawFlawMark(context, data, cx, cy, r) {
    const flaw = data && data.flaw;
    if (!flaw || !has(FLAW_SPOT, flaw.type)) return;
    const [sx,sy] = shapeScale(data.shape);
    const [gx,gy,k] = FLAW_SPOT[flaw.type];
    context.save();
    context.translate(cx,cy); context.scale(sx,sy);
    context.beginPath(); pathShape(context,data.shape,r*.985); context.clip();
    const x = gx*r, y = gy*r;
    if (flaw.type === 'run') {
      context.strokeStyle = 'rgba(34,17,11,.46)'; context.lineWidth = 5*k; context.lineCap = 'round';
      context.beginPath(); context.moveTo(x,y);
      context.quadraticCurveTo(x+9*k, y+34*k, x+2*k, y+74*k); context.stroke();
      context.strokeStyle = 'rgba(255,236,204,.10)'; context.lineWidth = 1.6*k;
      context.beginPath(); context.moveTo(x+3*k,y); context.quadraticCurveTo(x+11*k,y+34*k,x+5*k,y+72*k); context.stroke();
    } else if (flaw.type === 'bubble') {
      context.fillStyle = 'rgba(255,246,226,.34)';
      context.beginPath(); context.arc(x,y,6*k,0,Math.PI*2); context.fill();
      context.strokeStyle = 'rgba(28,16,11,.34)'; context.lineWidth = 1.6*k;
      context.beginPath(); context.arc(x,y,6*k,0,Math.PI*2); context.stroke();
    } else if (flaw.type === 'dust') {
      for (let i = 0; i < 6; i++) {
        context.fillStyle = `rgba(38,26,15,${0.20 + 0.10*(i%3)})`;
        context.beginPath(); context.arc(x + (i%3)*5*k - 5*k, y + Math.floor(i/3)*5*k - 3*k, 1.7*k, 0, Math.PI*2); context.fill();
      }
    } else {
      context.fillStyle = 'rgba(176,163,136,.30)';
      context.beginPath(); context.ellipse(x,y,13*k,8*k,-0.35,0,Math.PI*2); context.fill();
      context.strokeStyle = 'rgba(96,84,62,.42)'; context.lineWidth = 1.8*k;
      context.beginPath(); context.moveTo(x-12*k,y+7*k); context.lineTo(x+13*k,y-6*k); context.stroke();
    }
    context.restore();
  }

  /* 主画布只保留一张离屏位图；拖动时器面状态连续变化，旧帧几乎不会再用到。 */
  const vesselCache = document.createElement('canvas');
  const vesselCacheContext = vesselCache.getContext('2d');
  let vesselCacheSignature = null;
  function vesselSignature(data, options) {
    const o = options || {};
    const grind = coverage('grind', data);
    const paint = coverage('paint', data);
    const polish = polishLevel(data);
    const fullPaint = !!o.hero || paint >= 100;
    const decorSig = (data.decor || []).map(d =>
      (d.type || '') + Math.round((d.x || 0) * 100) + ',' + Math.round((d.y || 0) * 100) +
      ',' + (d.seed || 0) + (d.fromX != null ? 'f' + Math.round(d.fromX * 100) : '')
    ).join('|');
    return [
      Math.round(o.cx || 0), Math.round(o.cy || 0), Math.round(o.r || 0), o.hero ? 1 : 0, o.previewColor || '-',
      data.shape, data.color, data.coat || 0,
      Math.round(grind), Math.round(data.scratch || 0), Math.round(data.burn || 0), Math.round(polish),
      fullPaint ? 1 : 0, data.paint.length, data.sealed ? 1 : 0, (data.pushStage || 0) >= 3 ? 1 : 0,
      /* 打磨/推光的格子集合只增不减，长度即指纹；避免涂刷推进时签名不变、缓存不刷新 */
      data.grind.length, data.polish.length,
      data.flaw ? data.flaw.type : '-',
      decorSig
    ].join('#');
  }
  function drawVessel(context, data, options = {}) {
    if (context !== ctx) { drawVesselContent(context, data, options); return; }
    const sig = vesselSignature(data, options);
    if (sig !== vesselCacheSignature) {
      vesselCacheContext.clearRect(0, 0, 1000, 780);
      drawVesselContent(vesselCacheContext, data, options);
      vesselCacheSignature = sig;
    }
    context.drawImage(vesselCache, 0, 0, 1000, 780);
  }

  /* 阴干叠加层：水珠 / 起皱警告 / 成膜不足斑 / 边缘微光 */
  function drawDryOverlay(context) {
    if (state.step !== 3) return;
    const active  = dryFx.active;
    const cured   = state.dry === 100;
    const preview = !active && !cured;   // 还没入荫，只做环境预览
    if (!active && !cured && !preview) return;

    const cx = 500, cy = 375, r = 262;
    const [sx, sy] = shapeScale(state.shape);
    const now = performance.now();
    const t   = active ? (now - dryFx.startTime) / 1000 : 0;

    context.save();
    context.translate(cx, cy);
    context.scale(sx, sy);
    pathShape(context, state.shape, r * 0.945);
    context.clip();

    /* ── 1. 水珠凝结（仅阴干进行中）──────────────── */
    if (active) {
      for (const p of dryFx.particles) {
        const appear = Math.min(1, Math.max(0, (t * p.speed - p.grow) / 1.1));
        if (appear <= 0) continue;
        const twinkle = 0.6 + 0.4 * Math.sin(t * p.speed * 2.1 + p.phase);
        const px = p.x * r, py = p.y * r;
        const pr = p.r * r * (0.55 + 0.45 * appear);
        const g = context.createRadialGradient(px - pr * 0.32, py - pr * 0.32, 0, px, py, pr);
        g.addColorStop(0,   `rgba(255,252,240,${0.9 * appear * twinkle})`);
        g.addColorStop(0.55,`rgba(218,224,214,${0.30 * appear * twinkle})`);
        g.addColorStop(1,    'rgba(200,210,205,0)');
        context.fillStyle = g;
        context.beginPath();
        context.arc(px, py, pr, 0, Math.PI * 2);
        context.fill();
      }
    }

    /* ── 2. 环境警告：起皱 / 成膜不足 / 冷滞 ──────── */
    const ramp = active ? Math.min(1, t / 2.8) : (preview ? 0.55 : 0);
    if (ramp > 0) {
      const tooHot = state.temperature > 30;
      const tooCold= state.temperature < 22;
      const tooDry = state.humidity < 80;

      /* 温度过高 → 漆面起皱 */
      if (tooHot) {
        context.save();
        context.globalAlpha = 0.5 * ramp;
        context.strokeStyle = '#190c06';
        context.lineWidth   = r * 0.013;
        context.lineCap     = 'round';
        const rows = 15;
        for (let i = 0; i < rows; i++) {
          const off = (i - (rows - 1) / 2) * r * 0.108;
          const wob = r * 0.034;
          context.beginPath();
          for (let x = -r; x <= r; x += r * 0.05) {
            const y = off + Math.sin((x / r) * 5.5 + i * 0.8 + t * 0.4) * wob;
            if (x === -r) context.moveTo(x, y); else context.lineTo(x, y);
          }
          context.stroke();
        }
        context.restore();
      }

      /* 湿度过低 → 成膜不足的浅色斑 */
      if (tooDry) {
        context.save();
        context.globalAlpha = 0.55 * ramp;
        const rng = rand(4404);
        for (let i = 0; i < 26; i++) {
          const a  = rng() * Math.PI * 2;
          const rr = Math.sqrt(rng()) * r * 0.86;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          const pr = r * (0.045 + rng() * 0.095);
          const g = context.createRadialGradient(px, py, 0, px, py, pr);
          g.addColorStop(0, 'rgba(232,228,208,0.6)');
          g.addColorStop(1, 'rgba(232,228,208,0)');
          context.fillStyle = g;
          context.beginPath();
          context.arc(px, py, pr, 0, Math.PI * 2);
          context.fill();
        }
        context.restore();
      }

      /* 温度过低 → 淡青凝滞感 */
      if (tooCold) {
        context.save();
        context.globalAlpha = 0.28 * ramp;
        const g = context.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
        g.addColorStop(0, 'rgba(180,200,205,0)');
        g.addColorStop(1, 'rgba(180,200,205,0.55)');
        context.fillStyle = g;
        context.beginPath();
        context.arc(0, 0, r, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }

    /* ── 3. 成膜微光：从器物边缘向内渗出的温润光 ── */
    if (cured) {
      let flashT = 0;
      if (dryFx.justCured > 0) {
        const elapsed = now - dryFx.justCured;
        flashT = Math.max(0, 1 - elapsed / 1800);
        if (flashT <= 0) dryFx.justCured = 0;
      }
      const baseAlpha = 0.30 + flashT * 0.6;
      const ring = context.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 0.99);
      ring.addColorStop(0,    'rgba(255,247,215,0)');
      ring.addColorStop(0.66, `rgba(255,244,205,${baseAlpha * 0.28})`);
      ring.addColorStop(0.88, `rgba(255,240,180,${baseAlpha})`);
      ring.addColorStop(1,    `rgba(255,235,160,${baseAlpha * 0.55})`);
      context.fillStyle = ring;
      context.beginPath();
      context.arc(0, 0, r, 0, Math.PI * 2);
      context.fill();

      /* 边缘一圈细细的金描 */
      context.globalAlpha = 0.5 + flashT * 0.5;
      context.strokeStyle = 'rgba(224,188,110,0.85)';
      context.lineWidth   = r * 0.007;
      context.beginPath();
      context.arc(0, 0, r * 0.955, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }

    context.restore();
  }

  /* ===== 高清屏适配 =====
     canvas 位图按 devicePixelRatio 放大，绘制仍全部沿用 1000×780 逻辑坐标：
     主画布上设一次 scale，离屏缓存同倍生成，回贴时按逻辑宽高合成。
     上限取 1.5——画布显示宽度约 720 CSS px，1.5 倍已到 2× 屏的原生清晰度，
     再往上只是把每次重绘的面积与显存按倍数翻上去。 */
  const canvasScale = () => Math.min(1.5, Math.max(.5, canvas.getBoundingClientRect().width * (window.devicePixelRatio || 1) / 1000));
  let DPR = canvasScale();
  function setupHiDPI(){
    canvas.width = Math.round(1000 * DPR);
    canvas.height = Math.round(780 * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    vesselCache.width = canvas.width;
    vesselCache.height = canvas.height;
    vesselCacheContext.setTransform(DPR, 0, 0, DPR, 0, 0);
    vesselCacheSignature = null;
    scheduleDraw();
  }
  addEventListener('resize', () => {
    const next = canvasScale();
    if (Math.abs(next - DPR) > 0.01) { DPR = next; setupHiDPI(); }
  }, {passive:true});
  function drawSurfaceLight(context) {
    if (!surfaceLight.active || state.step < 2 || reducedMotion.matches) return;
    const [sx, sy] = shapeScale(state.shape);
    context.save();
    context.translate(500, 375);
    context.scale(sx, sy);
    pathShape(context, state.shape, 248);
    context.clip();
    const x = surfaceLight.x * 262, y = surfaceLight.y * 262;
    const glow = context.createRadialGradient(x - 18, y - 24, 2, x, y, state.step === 5 ? 150 : 95);
    glow.addColorStop(0, state.step === 5 ? 'rgba(255,247,210,.48)' : 'rgba(255,238,194,.3)');
    glow.addColorStop(1, 'rgba(255,244,210,0)');
    context.fillStyle = glow;
    context.fillRect(-280, -280, 560, 560);
    if (pointer !== null) {
      context.beginPath();
      context.arc(x, y, state.step === 2 ? state.brush * 3.1 : 42, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(255,246,218,.7)';
      context.lineWidth = 1.5;
      context.stroke();
    }
    context.restore();
  }
  function draw() {ctx.clearRect(0,0,1000,780);drawVessel(ctx,state,state.step===2&&previewColor?{previewColor}:{});drawDryOverlay(ctx);drawSurfaceLight(ctx);}
  function scheduleDraw(){if(queuedFrame)return;queuedFrame=true;requestAnimationFrame(()=>{queuedFrame=false;draw();});}
  function renderHero(){const h=$('#hero-canvas');if(!h)return;const c=h.getContext('2d');c.clearRect(0,0,h.width,h.height);drawVessel(c,{...fresh(),sealed:true,color:'red'}, {cx:510,cy:425,r:325,hero:true});}
  function progressMarkup(label,key){return `<div class="progress-label"><span>${label}</span><span id="progress-value">${coverage(key)}%</span></div><div class="progress-track" role="progressbar" aria-label="${label}" aria-valuenow="${coverage(key)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${coverage(key)}%"></span></div>`;}
  function assistMarkup(label){return `<button class="button secondary assist-button" id="assist-button">${icon('brush')}${label}</button>`;}
  function renderNav(){
    $('#step-nav').innerHTML=steps.map((step,i)=>`<li><button class="step-button ${i===state.step?'active':''} ${i<state.unlocked?'completed':''}" data-step="${i}" ${i>state.unlocked||busy?'disabled':''} title="${i>state.unlocked?'完成上一道后解锁':i<state.unlocked?'回看这道工序':'当前工序'}" ${i===state.step?'aria-current="step"':''} aria-label="第 ${i+1} 步 ${step.name}${i<state.unlocked?'，已完成':''}"><span class="step-digit">${i<state.unlocked?'✓':String(i+1).padStart(2,'0')}</span><span class="step-zh">${step.name}<small>${step.en}</small></span></button></li>`).join('');
    $$('.step-button[data-step]',$('#step-nav')).forEach(button=>button.addEventListener('click',()=>{if(busy)return;state.step=+button.dataset.step;render();save();}));
  }
  function coatTabsMarkup(){
    return `<div class="coat-tabs" aria-label="三道灰">${COATS.map((coat,i)=>{
      const cls=i<state.coat?'done':i===state.coat?'active':'';
      return `<span class="coat-tab ${cls}" ${i===state.coat?'aria-current="step"':''}><b>0${i+1}</b>${coat.name}<small>${coat.grit[0]}–${coat.grit[1]} 目</small></span>`;
    }).join('')}</div>`;
  }
  function gritOptionsMarkup(){
    const coat=currentCoat();
    return `<div class="grit-options" role="group" aria-label="砂纸目数">${GRITS.map(g=>{
      const recommend=g>=coat.grit[0]&&g<=coat.grit[1];
      return `<button class="grit-option ${g===state.grit?'selected':''} ${recommend?'recommend':''}" data-grit="${g}" aria-pressed="${g===state.grit}" title="${recommend?'本道建议目数':''}">${g}</button>`;
    }).join('')}</div>`;
  }
  function methodMarkup(){
    return `<div class="method-toggle" role="group" aria-label="打磨方式">
      <button class="method-option ${state.method==='dry'?'selected':''}" data-method="dry" aria-pressed="${state.method==='dry'}">干磨<small>快 · 粉屑重</small></button>
      <button class="method-option ${state.method==='wet'?'selected':''}" data-method="wet" aria-pressed="${state.method==='wet'}">水磨<small>慢 · 少划痕</small></button>
    </div>`;
  }
  function meterMarkup(){
    return `<div class="meter-grid">
      <div class="meter" id="meter-scratch"><span>划痕</span><div class="meter-track"><span style="width:${state.scratch}%"></span></div></div>
      <div class="meter" id="meter-burn"><span>磨穿</span><div class="meter-track"><span style="width:${state.burn}%"></span></div></div>
    </div>`;
  }
  function pushStepsMarkup(){
    return `<div class="push-steps" aria-label="推光三段">${PUSH.map((p,i)=>{
      const cls=i<state.pushStage?'done':i===state.pushStage?'active':'';
      return `<span class="push-step ${cls}" ${i===state.pushStage?'aria-current="step"':''}><b>0${i+1}</b>${p.name}<small>${p.media}</small></span>`;
    }).join('')}</div>`;
  }
  function surfaceResponse() {
    if (state.step === 0) return '木纹尚在，等你为它定形。';
    if (state.step === 1) {
      if (state.scratch > 35) return '粗砂留下了细痕，换细目能慢慢修平。';
      if (state.burn > 50) return '灰层露出木色，这一处磨得太深。';
      return state.coat >= 3 ? '三道灰已平，漆色可以落下。' : `${currentCoat().name}渐平，手下的颗粒正在退去。`;
    }
    if (state.step === 2) return coverage('paint') < 8 ? '木纹还透着光，第一笔漆将落在这里。' : `漆色已覆盖 ${coverage('paint')}%，木纹正被藏进漆层。`;
    if (state.step === 3) return state.dry === 100 ? '漆膜已成，边缘透出一圈微光。' : '漆面正在等待温湿相宜的荫房。';
    if (state.step === 4) return state.decor.length ? `${state.decor.length} 笔装饰留在漆面，位置由你决定。` : '漆面已经安静下来，等待第一笔点缀。';
    if (!state.sealed) return '罩漆之后，才能把光从漆里推出来。';
    return state.pushStage >= 3 ? '三段推光完成，器面终于有了温润的光。' : `第 ${state.pushStage + 1} 段推光，光泽正在漆面上聚拢。`;
  }
  function updateSurfaceResponse() {
    const response = $('#surface-response');
    if (response) response.textContent = surfaceResponse();
  }
  function historyDiscovery() {
    if (state.step === 2 && state.color === 'red') return {key:'hemudu',title:'朱漆 · 河姆渡木碗',text:'七千年前的朱漆木碗，让红色留在器物上。',era:'era-2'};
    if (state.step === 4 && ['gold','shell'].includes(state.material)) return {key:'tang',title:'金与贝 · 唐代漆艺',text:'金银平脱与螺钿，把贵金属和贝壳的光嵌进漆里。',era:'era-6'};
    if (state.step === 5) return {key:'song',title:'素髹 · 宋元之美',text:'不雕不嵌，只让漆色与推光本身说话。',era:'era-7'};
    return null;
  }
  function renderHistoryDiscovery() {
    const panel = $('#history-discovery');
    const item = historyDiscovery();
    panel.hidden = !item;
    if (!item) return;
    if (panel.dataset.key !== item.key) panel.open = false;
    panel.dataset.key = item.key;
    $('#history-discovery-title').textContent = item.title;
    $('#history-discovery-text').textContent = item.text;
    $('#history-discovery-link').href = `../网页项目/index.html#${item.era}`;
  }
  function render(){
    /* 只在换了工序时才丢掉"上一次被拦下的原因"。改器型、换目数这些
       重绘也会走这里，但它们不该把刚说出口的原因抹掉。 */
    if(state.step!==renderedStep){
      endStroke();
      const scroll=$('.control-scroll');if(scroll)scroll.scrollTop=0;
      blockedMsg=null;clearTimeout(blockTimer);renderedStep=state.step;
      previewColor=null;
    }
    const info=steps[state.step];
    /* 把当前工序写到工作台节点上：手机端样式据此为特定工序做取舍
       （例如阴干这一步需要把温湿度并排、并把画布让出一部分高度）。
       桌面端不读这个属性，行为完全不变。 */
    const bench=$('.workbench');if(bench){bench.dataset.step=state.step;bench.dataset.tone=previewColor||state.color;}
    renderNav();$('#step-number').textContent=`STEP 0${state.step+1} / 06`;$('#step-subtitle').textContent=info.subtitle;$('#step-title').textContent=info.title;$('#step-description').textContent=info.description;$('#craft-note').textContent=info.note;$('#canvas-hint span').textContent=readonly()?'这一道已完成，可回看或开始新作品':info.hint;
    updateSurfaceResponse();renderHistoryDiscovery();
    const tone=state.step<2?(state.coat>0?COATS[Math.min(state.coat,3)-1].name:'原木'):colors[state.color].name;
    $('#vessel-caption').textContent=`0${state.step+1} / ${tone}${shapes[state.shape][0]}`;
    const paintable=(state.step===1&&state.coat<3)||state.step===2||state.step===4||(state.step===5&&state.sealed&&state.pushStage<3);
    canvas.dataset.mode=paintable&&!readonly()?'paint':'view';
    const controls=$('#step-controls');
    if(state.step===0){controls.innerHTML=`<div class="option-label"><span>选择器型</span><span>三种胎骨</span></div><div class="shape-options">${Object.entries(shapes).map(([key,item])=>`<button class="shape-option ${key===state.shape?'selected':''}" data-shape="${key}" aria-pressed="${key===state.shape}"><span class="shape-icon ${key}"><i></i></span><strong>${item[0]}</strong><small>${item[1].split(' · ')[0]}</small></button>`).join('')}</div>`;}
    if(state.step===1){
      if(state.coat>=3){
        controls.innerHTML=`<div class="progress-label"><span>灰胎平整度</span><span>100%</span></div><div class="progress-track" role="progressbar" aria-label="灰胎平整度" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"><span style="width:100%"></span></div>`;
      }else{
        const coat=currentCoat(),kind=gritKind();
        const assistLabel=kind==='coarse'?'整面粗磨一遍':kind==='fine'?'细磨一遍':'整面磨一遍';
        controls.innerHTML=coatTabsMarkup()
          +`<div class="option-label"><span>砂纸目数</span><span>本道建议 ${coat.grit[0]}–${coat.grit[1]}</span></div>`
          +gritOptionsMarkup()+methodMarkup()
          +`<div class="progress-label"><span>${coat.name} · 平整度</span><span id="progress-value">${coverage('grind')}%</span></div>`
          +`<div class="progress-track" id="grind-track" role="progressbar" aria-label="胎面平整度" aria-valuenow="${coverage('grind')}" aria-valuemin="0" aria-valuemax="100"><span style="width:${coverage('grind')}%"></span></div>`
          +meterMarkup()+assistMarkup(assistLabel);
      }
    }
    if(state.step===2){controls.innerHTML=`<div class="option-label"><span>试一试漆色</span><span>先预览，再采用</span></div><div class="color-options">${Object.entries(colors).map(([key,c])=>`<button class="color-option ${previewColor===key?'selected':''}" data-color="${key}" aria-pressed="${previewColor===key}"><i style="background:${c.base}"></i>${c.name}</button>`).join('')}</div><div class="color-preview-actions"><span id="color-preview-label" role="status">${previewColor?`试色：${colors[previewColor].name}，作品尚未改变`:`当前作品：${colors[state.color].name}`}</span><button class="button secondary" id="confirm-color" type="button" ${previewColor?'':'disabled'}>采用此色</button></div><div class="range-row"><label for="brush-size">髹刷宽度 <span id="brush-value">${state.brush}</span></label><input id="brush-size" type="range" min="10" max="28" value="${state.brush}"></div>${progressMarkup('漆面覆盖度','paint')}${assistMarkup('均匀髹涂一次')}`;}
    if(state.step===3){controls.innerHTML=`<div class="range-row"><label for="temperature"><span>${icon('sun')}荫房温度</span><output id="temperature-value">${state.temperature} °C</output></label><input id="temperature" type="range" min="15" max="35" value="${state.temperature}"></div><div class="range-row"><label for="humidity"><span>${icon('drop')}相对湿度</span><output id="humidity-value">${state.humidity}%</output></label><input id="humidity" type="range" min="50" max="95" value="${state.humidity}"></div><div id="dry-readout" class="dry-readout"></div><div class="progress-label"><span>成膜进度</span><span id="progress-value">${state.dry}%</span></div><div class="progress-track" role="progressbar" aria-label="成膜进度" aria-valuenow="${state.dry}" aria-valuemin="0" aria-valuemax="100"><span style="width:${state.dry}%"></span></div><button id="dry-button" class="button secondary assist-button">${state.dry===100?'阴干完成': '入荫'}</button><p class="field-help">适宜：25–30 ℃ · 湿度 80–85%</p><div class="option-label"><span>器面现象</span><span>当前现象会亮起</span></div><ul class="dry-legend" id="dry-legend" aria-label="器面现象对照"><li class="legend-chip" data-legend="bead" title="湿度让水汽凝在未干的漆面上">水珠凝结</li><li class="legend-chip" data-legend="wrinkle" title="温度过高，表干快过内部结膜">漆面起皱</li><li class="legend-chip" data-legend="patch" title="湿度不足，成膜不匀">成膜浅斑</li><li class="legend-chip" data-legend="chill" title="温度过低，成膜迟滞">冷滞不发</li><li class="legend-chip" data-legend="glow" title="环境适宜，漆膜已成">边缘微光</li></ul>`;updateClimate();}
    if(state.step===4){controls.innerHTML=`<div class="option-label"><span>装饰材料</span><span>自由组合</span></div><div class="decor-options">${[['gold','金箔'],['shell','螺钿'],['line','金线']].map(([key,name])=>`<button class="decor-option ${state.material===key?'selected':''}" data-material="${key}" aria-pressed="${state.material===key}">${name}</button>`).join('')}</div><div class="progress-label"><span>点缀数量</span><span id="decor-count">${state.decor.length} 笔</span></div><div class="decor-actions"><button class="button secondary assist-button" id="assist-button">${icon('spark')}添一笔装饰</button><button class="icon-button" id="undo-decor" aria-label="撤销最后一笔装饰" title="撤销最后一笔">${icon('reset')}</button></div><p class="field-help">至少三笔，可自由创作。</p>`;}
    if(state.step===5){
      if(!state.sealed){
        controls.innerHTML=`<p class="seal-description">罩一层保护漆，成膜后开始推光。</p><button class="button secondary assist-button" id="seal-button">${icon('drop')}罩漆并阴干</button><div class="progress-label"><span>罩护与成膜</span><span id="seal-progress">未开始</span></div><div class="progress-track" role="progressbar" aria-label="罩护与成膜" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"><span></span></div>`;
      }else if(state.pushStage>=3){
        controls.innerHTML=`<div class="progress-label"><span>漆面温润度</span><span>100%</span></div><div class="progress-track" role="progressbar" aria-label="漆面温润度" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"><span style="width:100%"></span></div><p class="field-help">三段推光完成。</p>`;
      }else{
        const stage=PUSH[state.pushStage];
        controls.innerHTML=pushStepsMarkup()
          +`<p class="push-now">此刻 · ${stage.media}</p>`
          +progressMarkup('匀净度','polish')
          +assistMarkup(`均匀${stage.verb}一遍`);
      }
    }
    bindControls();
    if(readonly())$$('button,input',controls).forEach(el=>el.disabled=true);
    updateProgress();draw();
  }
  /* 阴干的状态文案：一句话说清"现在怎么了"，原理细节悬停图例可看 */
  const DRY_STATES = {
    cured: { tone:'good', now:'漆已成膜，可以装饰。' },
    hot:   { tone:'warn', now:'温度偏高，漆面易起皱。' },
    cold:  { tone:'warn', now:'温度偏低，成膜缓慢。' },
    dry:   { tone:'warn', now:'湿度偏低，成膜不匀。' },
    damp:  { tone:'warn', now:'湿度偏高，漆面返潮。' },
    good:  { tone:'good', now:'环境适宜，可以入荫。' }
  };
  function dryStateKey(){
    if(state.dry===100) return 'cured';
    if(state.temperature>30) return 'hot';
    if(state.temperature<22) return 'cold';
    if(state.humidity<80) return 'dry';
    if(state.humidity>85) return 'damp';
    return 'good';
  }
  /* 图例高亮与 drawDryOverlay 的画法一一对应：器面上真出现什么，哪一条才亮 */
  function syncDryLegend(){
    const chips=document.querySelectorAll('#dry-legend .legend-chip');
    if(!chips.length)return;
    const on=dryFx.active,cured=state.dry===100,showing=!cured;
    const live={
      bead: on || (showing && state.humidity > 85),  /* 返潮时尚未入荫也会凝珠 */
      wrinkle: showing && state.temperature>30,
      patch: showing && state.humidity<80,
      chill: showing && state.temperature<22,
      glow: cured
    };
    for(const chip of chips){
      const hit=!!live[chip.dataset.legend];
      chip.classList.toggle('is-live',hit);
      if(hit)chip.setAttribute('aria-current','true');else chip.removeAttribute('aria-current');
    }
  }
  function updateClimate(){
    if(state.step!==3)return;
    const readout=$('#dry-readout');
    if(!readout)return;
    const info=DRY_STATES[dryStateKey()];
    readout.className=`dry-readout ${info.tone}`;
    readout.innerHTML=`<span class="dry-now">${info.now}</span>`;
    const btn=$('#dry-button');
    /* 同上：置灰但点得动，点了会说明差在哪一项 */
    if(btn){
      if(climateGood()&&state.dry<100&&!busy&&!readonly())btn.removeAttribute('aria-disabled');
      else btn.setAttribute('aria-disabled','true');
    }
    syncDryLegend();
  }
  function climateGood(){return state.temperature>=25&&state.temperature<=30&&state.humidity>=80&&state.humidity<=85;}
  /* 环境不适宜时，说清是"哪一项"不对 */
  function dryBlockText(){
    switch(dryStateKey()){
      case 'hot':  return '温度偏高，降到 30 ℃ 以下再入荫';
      case 'cold': return '温度偏低，升到 25 ℃ 以上再入荫';
      case 'dry':  return '湿度偏低，拖到 80% 以上再入荫';
      case 'damp': return '湿度过高，降到 85% 以下再入荫';
      default:     return '先调好温湿度再入荫';
    }
  }
  function bindControls(){
    $$('[data-shape]').forEach(b=>b.onclick=()=>{if(readonly())return;state.shape=b.dataset.shape;remember(`选了${shapes[state.shape][0]}作胎`);render();save();});
    $$('[data-color]').forEach(b=>b.onclick=()=>{if(readonly())return;previewColor=b.dataset.color;render();$('#color-preview-label').textContent=`试色：${colors[previewColor].name}，作品尚未改变`;});
    if($('#confirm-color'))$('#confirm-color').onclick=()=>{if(!previewColor||readonly())return;state.color=previewColor;remember(`选定${colors[state.color].name}`);previewColor=null;render();save();};
    $$('[data-material]').forEach(b=>b.onclick=()=>{if(readonly())return;state.material=b.dataset.material;render();save();});
    $$('[data-grit]').forEach(b=>b.onclick=()=>{if(readonly())return;state.grit=+b.dataset.grit;render();save();});
    $$('[data-method]').forEach(b=>b.onclick=()=>{if(readonly())return;state.method=b.dataset.method;render();save();});
    if($('#brush-size'))$('#brush-size').oninput=e=>{state.brush=+e.target.value;$('#brush-value').textContent=state.brush;save();};
    for(const key of ['temperature','humidity'])if($('#'+key))$('#'+key).oninput=e=>{state[key]=+e.target.value;$('#'+key+'-value').textContent=key==='temperature'?`${state[key]} °C`:`${state[key]}%`;updateClimate();scheduleDraw();save();};
    if($('#assist-button'))$('#assist-button').onclick=assist;
    if($('#dry-button'))$('#dry-button').onclick=()=>{
      if(readonly()||busy||state.dry>=100)return;
      if(!climateGood()){
        /* 原因写两处：底部那行（常驻可见）+ 按钮上方那行判定（就近），
           并让它闪一下。两处都写，是因为滑动容器里的元素不一定在视野内。 */
        blocked(dryBlockText());
        const ro=$('#dry-readout');
        if(ro){
          const now=ro.querySelector('.dry-now');
          if(now)now.textContent=dryBlockText();
          try{ro.scrollIntoView({block:'nearest'});}catch(e){}
          flash(ro);
        }
        return;
      }
      runTimer('dry',4000);
    };
    if($('#seal-button'))$('#seal-button').onclick=()=>{if(!busy)runTimer('seal',2600);};
    if($('#undo-decor'))$('#undo-decor').onclick=()=>{state.decor.pop();updateProgress();draw();save();};
  }
  function stepFeedback(done){
    if(readonly())return '这一道已完成，可回看或重新制作。';
    if(busy)return '进行中，请稍候…';
    if(state.step===0)return '已选 · '+shapes[state.shape][0];
    if(state.step===1){
      if(state.coat>=3)return '灰胎已定，可以髹漆。';
      const cov=coverage('grind'),coat=currentCoat();
      if(state.burn>78)return '快磨穿了，换个地方或换细目。';
      if(state.scratch>45)return '划痕太重，换细目修掉。';
      if(cov<coat.target)return `还差 ${Math.round(coat.target-cov)}%`;
      if(state.scratch>12)return '够平了，用细目磨掉划痕。';
      return '这一道完成，刮下一道灰。';
    }
    if(state.step===3)return done?'漆已成膜，可以装饰。':'环境适宜后，点击入荫。';
    if(state.step===4)return done?'点缀完成，可以推光。':`还需 ${Math.max(0,3-state.decor.length)} 笔点缀`;
    if(state.step===5){
      if(!state.sealed)return '先罩漆阴干，再推光。';
      if(state.pushStage>=3)return '三遍走完，去落款。';
      const stage=PUSH[state.pushStage];
      return coverage('polish')>=100?`这一段完成，换${PUSH[Math.min(state.pushStage+1,2)].name}。`:`把这一段${stage.verb}匀`;
    }
    return done?'这一道已完成。':'照顾到每一处，进度满后继续。';
  }
  function updateProgress(){
    updateSurfaceResponse();
    if(state.step===1&&state.coat<3){
      const cov=coverage('grind');
      if($('#progress-value'))$('#progress-value').textContent=cov+'%';
      const track=$('#grind-track');
      if(track){track.setAttribute('aria-valuenow',cov);track.querySelector('span').style.width=cov+'%';}
      const ms=$('#meter-scratch'),mb=$('#meter-burn');
      if(ms){ms.querySelector('.meter-track>span').style.width=state.scratch+'%';ms.classList.toggle('hot',state.scratch>40);}
      if(mb){mb.querySelector('.meter-track>span').style.width=state.burn+'%';mb.classList.toggle('hot',state.burn>55);}
    }else{
      const key={2:'paint',5:'polish'}[state.step];
      if(key&&$('#progress-value')){
        const percent=coverage(key);$('#progress-value').textContent=percent+'%';
        const track=$('.progress-track');
        if(track){track.setAttribute('aria-valuenow',percent);track.querySelector('span').style.width=percent+'%';}
      }
    }
    if($('#decor-count'))$('#decor-count').textContent=`${state.decor.length} 笔`;
    if($('#undo-decor'))$('#undo-decor').disabled=state.decor.length===0||readonly();

    /* 推光：这一段走匀了，就换下一种介质 */
    if(state.step===5&&state.sealed&&state.pushStage<3&&!busy&&coverage('polish')>=100)nextPush();

    const done=finishedStep(state.step);
    const ready=state.step===1?(state.coat>=3||coatReady()):done;
    const button=$('#next-button');
    /* 这里刻意不用 disabled：置灰的按钮点了完全没反应，体验者只会以为
       应用坏了。改用 aria-disabled —— 外观照旧，但点得动，点了会解释
       原因（见下面的 blocked）。语义上对读屏器仍是"禁用"。 */
    if(ready&&!busy)button.removeAttribute('aria-disabled');
    else button.setAttribute('aria-disabled','true');
    button.title=ready?'':'完成当前工序后即可继续';
    let label=steps[state.step].next;
    if(state.finished&&state.step===5)label='查看我的作品';
    else if(state.step===1&&state.coat<3){
      const names=['刮中灰','刮细灰','去髹漆'];
      label=coatReady()?names[state.coat]:['磨粗灰','磨中灰','磨细灰'][state.coat];
    }
    if(button.dataset.label!==label){button.innerHTML=label+icon('arrow');button.dataset.label=label;}
    const fb=$('#step-feedback');
    /* 有"刚被拦下"的原因时先说它，否则说这一道工序的进展 */
    fb.textContent=blockedMsg||stepFeedback(done);
    /* 常规提示是灰的；只有真的做错了、或这一步还没走完，才转成红色警示 */
    fb.classList.toggle('alert',!!blockedMsg||(!ready&&!busy)||warningState());

    /* 就近提示：画布上出的错，就写在画布正下方那条提示里。
       手指停在哪里，字就出现在哪里，不用去屏幕底下找。 */
    const hintEl=$('#canvas-hint');
    if(hintEl){
      const hs=canvasHintState();
      const span=hintEl.querySelector('span');
      if(span)span.textContent=hs.text;
      hintEl.classList.toggle('alert',hs.alert);
    }
  }

  /* 这一步是不是"做错了"：决定提示条要不要转成警示色 */
  function warningState(){
    if(readonly()||busy)return false;
    if(state.step===1&&state.coat<3){
      return state.burn>78||state.scratch>45||gritKind()!=='fit';
    }
    if(state.step===3)return state.dry<100&&!climateGood();
    return false;
  }

  /* 画布下方提示条的文案：按"错得有多要紧"排优先级，先说最要紧的 */
  function canvasHintState(){
    const base=steps[state.step].hint;
    if(readonly())return {text:'这一道已完成，可回看或开始新作品',alert:false};
    if(busy)return {text:'进行中，请稍候…',alert:false};
    /* 刚刚被拦下的那次点击，原因优先——否则刷新一次就把它冲没了 */
    if(blockedMsg)return {text:blockedMsg,alert:true};
    if(state.step===1&&state.coat<3){
      const coat=currentCoat(),kind=gritKind();
      if(state.burn>78)return {text:'快磨穿了，换地方或换细目',alert:true};
      if(state.scratch>45)return {text:'划痕太重，换 '+coat.grit[1]+' 目以上修掉',alert:true};
      if(kind==='coarse')return {text:state.grit+' 目偏粗，会留深划痕',alert:true};
      if(kind==='fine')return {text:state.grit+' 目偏细，磨不动',alert:true};
      if(coatReady())return {text:'这一道完成，可刮下一道灰',alert:false};
    }
    if(state.step===2&&coverage('paint')>=100)
      return {text:'漆色已匀，可以入荫了',alert:false};
    if(state.step===3){
      if(state.dry>=100)return {text:'漆已成膜，去装饰',alert:false};
      if(!climateGood())return {text:'先调好温湿度再入荫',alert:true};
    }
    if(state.step===4&&state.decor.length>=3)
      return {text:'点缀够了，可继续或再画几笔',alert:false};
    if(state.step===5&&state.sealed&&state.pushStage<3&&coverage('polish')>=100)
      return {text:'这一段完成，换下一种介质',alert:false};
    return {text:base,alert:false};
  }

  /* 点了被拦下：把原因打到按钮正上方那行，并让它闪一下。
     目的只有一个——让"点了没反应"变成"点了有回应"。 */
  function blocked(message){
    blockedMsg=message||null;
    const el=$('#step-feedback');
    if(el&&blockedMsg)el.textContent=blockedMsg;
    /* 原因同时写到画布正下方那条：它最贴近操作，也不会被别的刷新冲掉 */
    const hintEl=$('#canvas-hint');
    if(hintEl&&blockedMsg){
      const span=hintEl.querySelector('span');
      if(span)span.textContent=blockedMsg;
      hintEl.classList.add('alert');
      flash(hintEl);
    }
    flash(el);
    /* 说完就收，几秒后交还给常规进展提示 —— 不然"还差 90%"会一直挂着，
       人已经磨掉一半了，那行字还停在旧数字上 */
    clearTimeout(blockTimer);
    blockTimer=setTimeout(()=>{blockedMsg=null;updateProgress();},3000);
  }
  function flash(el){
    if(!el)return;
    el.classList.remove('flash');
    void el.offsetWidth;            /* 强制重排，让动画能重复触发 */
    el.classList.add('flash');
    setTimeout(()=>el.classList.remove('flash'),1300);
  }
  function nextPush(){
    endStroke();
    const finished=PUSH[state.pushStage];
    state.pushed[state.pushStage]=100;
    state.pushStage++;
    state.polish=[];
    const next=PUSH[state.pushStage];
    notify(next?`${finished.name}完成，换${next.name}。`:'三遍走完，大功告成。');
    render();save();
    if(state.pushStage>=3)maybeRevealFlaw();
  }

  /* ===== 留瑕 =====
     三遍推光走完，才可能"显出"一处瑕疵——它一直在，只是磨到最后才看见。
     概率不高，一件器最多问一次：补一道（重做推光三段，耗时）或留之（记进落款）。 */
  let pendingFlaw = null;
  /* 调试用：在地址后加 ?flaw=1 可让下一件必然出现瑕疵，方便看清这一环 */
  const FORCE_FLAW = /[?&]flaw=/.test(location.search);
  function maybeRevealFlaw(){
    if(state.flaw||state.flawAsked||state.finished)return;
    if(!FORCE_FLAW&&Math.random()>0.38)return;
    state.flawAsked=true;save();
    const keys=Object.keys(FLAWS);
    pendingFlaw=keys[Math.floor(Math.random()*keys.length)];
    const flaw=FLAWS[pendingFlaw];
    $('#flaw-title').textContent=`磨到最后，${flaw.where}现出一处${flaw.name}。`;
    $('#flaw-desc').textContent=flaw.desc;
    setTimeout(()=>{if(!$('#flaw-dialog').open)$('#flaw-dialog').showModal();},260);
  }
  function markPath(key, points, radius){
    const marked=new Set(state[key]);
    for(const point of points)for(const cell of cellsAt(point.x,point.y,radius))marked.add(cell.id);
    if(marked.size!==state[key].length)state[key]=[...marked];
  }
  /* 一次落笔：返回落点里"已经磨过"的比例，用来判断是不是在同一个地方反复磨 */
  function grindStamp(x,y,radius,have){
    const cells=cellsAt(x,y,radius);
    if(!cells.length)return 0;
    let repeats=0;
    for(const cell of cells){if(have.has(cell.id))repeats++;else have.add(cell.id);}
    return repeats/cells.length;
  }
  function grindPath(p,prev){
    if(state.coat>=3)return;
    const cfg=GRIND[gritKind()];
    const points=[];
    if(prev){
      const distance=Math.hypot(p.x-prev.x,p.y-prev.y),count=Math.max(1,Math.min(40,Math.ceil(distance/.07)));
      for(let i=1;i<=count;i++)points.push({x:prev.x+(p.x-prev.x)*i/count,y:prev.y+(p.y-prev.y)*i/count});
    }else points.push(p);

    let overlap=0;
    const marked=new Set(state.grind);
    for(const pt of points)overlap=Math.max(overlap,grindStamp(pt.x,pt.y,cfg.radius,marked));
    if(marked.size!==state.grind.length)state.grind=[...marked];
    const stepFactor=prev?Math.min(1,Math.hypot(p.x-prev.x,p.y-prev.y)/.28):.25;

    state.scratch=Math.max(0,Math.min(100,state.scratch+cfg.scratch*stepFactor));
    /* 磨穿只发生在"已经磨薄的区域被反复磨"——前段怎么磨都还安全 */
    state.dwell=state.dwell*.82+overlap*.18;
    if(coverage('grind')>55)state.burn=Math.min(110,state.burn+cfg.burn*(.25+state.dwell*3.2)*stepFactor);
    else state.burn=Math.max(0,state.burn-.08);
    if(state.burn>=100)burnThrough();
  }
  function burnThrough(){
    state.burn=42;state.grind=[];state.dwell=0;state.scratch=Math.max(0,state.scratch*.4);
    notify('磨穿了，这一道重磨。');
    render();save();
  }
  function addDecoration(x,y,from){if(state.decor.length>=180){notify('纹样够多了，继续下一步吧。');return;}state.decor.push({x,y,type:state.material,seed:Math.floor(Math.random()*1e8),...(from?{fromX:from.x,fromY:from.y}:{})});}
  function assist(){
    if(readonly()||busy)return;
    if(state.step===4){const rng=rand(913+state.decor.length*712),a=rng()*Math.PI*2,rr=.2+rng()*.5;addDecoration(Math.cos(a)*rr,Math.sin(a)*rr);}
    else if(state.step===1){
      if(state.coat>=3)return;
      const kind=gritKind(),cfg=GRIND[kind];
      const unseen=grid.filter(cell=>!state.grind.includes(cell.id));
      const count=Math.ceil(grid.length*(kind==='coarse'?.26:kind==='fine'?.18:.22));
      state.grind.push(...unseen.slice(0,count).map(cell=>cell.id));
      state.scratch=Math.max(0,Math.min(100,state.scratch+cfg.scratch*6));
      if(coverage('grind')>55)state.burn=Math.min(110,state.burn+cfg.burn*22);
      if(state.burn>=100)burnThrough();
    }
    else{const key={2:'paint',5:'polish'}[state.step];if(!key||state.step===5&&(!state.sealed||state.pushStage>=3))return;const unseen=grid.filter(cell=>!state[key].includes(cell.id)),count=Math.ceil(grid.length*(state.step===5?.26:.22));state[key].push(...unseen.slice(0,count).map(cell=>cell.id));}
    soundBrush();updateProgress();draw();save();
  }
  /* 画布矩形缓存：pointermove 每帧读 getBoundingClientRect() 会强制重排。
     落笔时量一次，滚动/缩放时作废即可。 */
  let canvasBounds = null;
  const measureCanvas = () => { canvasBounds = canvas.getBoundingClientRect(); };
  addEventListener('resize', () => { canvasBounds = null; }, {passive:true});
  addEventListener('scroll', () => { canvasBounds = null; }, {passive:true});
  function point(event){const bounds=canvasBounds||(canvasBounds=canvas.getBoundingClientRect()),scale=Math.min(bounds.width/1000,bounds.height/780),offsetX=(bounds.width-1000*scale)/2,offsetY=(bounds.height-780*scale)/2;let x=(event.clientX-bounds.left-offsetX)/scale-500,y=(event.clientY-bounds.top-offsetY)/scale-375;const angle=state.shape==='square'?-.05:0,xx=x*Math.cos(-angle)-y*Math.sin(-angle),yy=x*Math.sin(-angle)+y*Math.cos(-angle);const [sx,sy]=shapeScale(state.shape);return{x:xx/(262*sx),y:yy/(262*sy)};}
  function inVessel(p){return state.shape==='square'?Math.abs(p.x)<.91&&Math.abs(p.y)<.91:p.x*p.x+p.y*p.y<.91;}
  let progressFrame=0, inputFrame=0, pendingPoint=null;
  function flushInput(){
    if(inputFrame){cancelAnimationFrame(inputFrame);inputFrame=0;}
    const p=pendingPoint;pendingPoint=null;
    if(p&&pointer!==null&&!busy&&!readonly())applyPoint(p,previousPoint);
  }
  function endStroke(){
    if(inputFrame){cancelAnimationFrame(inputFrame);inputFrame=0;}
    pendingPoint=null;
    const active=pointer;pointer=null;previousPoint=null;surfaceLight.active=false;
    if(active!==null&&canvas.hasPointerCapture(active))canvas.releasePointerCapture(active);
  }
  function scheduleProgress(){if(progressFrame)return;progressFrame=requestAnimationFrame(()=>{progressFrame=0;updateProgress();});}
  function applyPoint(p,previous){
    if(!inVessel(p))return;
    if(state.step===1){
      if(state.coat<3){grindPath(p,previous);previousPoint=p;scheduleProgress();scheduleDraw();save();soundBrush();}
      return;
    }
    const key={2:'paint',5:'polish'}[state.step];
    if(key){
      const radius=state.step===2?state.brush/80:PUSH[Math.min(state.pushStage,2)].radius;
      if(previous){const distance=Math.hypot(p.x-previous.x,p.y-previous.y),count=Math.max(1,Math.min(40,Math.ceil(distance/.07))),points=[];for(let i=1;i<=count;i++)points.push({x:previous.x+(p.x-previous.x)*i/count,y:previous.y+(p.y-previous.y)*i/count});markPath(key,points,radius);}else markPath(key,[p],radius);
    }
    else if(state.step===4){if(previous&&state.material!=='line'&&Math.hypot(p.x-previous.x,p.y-previous.y)<.11)return;addDecoration(p.x,p.y,previous&&state.material==='line'?previous:null);}
    previousPoint=p;scheduleProgress();scheduleDraw();save();soundBrush();
  }
  canvas.addEventListener('pointerdown',event=>{
    if(pointer!==null||readonly()||busy||![1,2,4,5].includes(state.step))return;
    if(state.step===1&&state.coat>=3)return;
    if(state.step===5&&(!state.sealed||state.pushStage>=3))return;
    event.preventDefault();pointer=event.pointerId;previousPoint=null;measureCanvas();canvas.setPointerCapture(pointer);const p=point(event);surfaceLight.active=true;surfaceLight.x=p.x;surfaceLight.y=p.y;applyPoint(p,null);
  });
  canvas.addEventListener('pointermove',event=>{
    if (pointer !== null && pointer !== event.pointerId) return;
    if (pointer === null && event.pointerType === 'touch') return;
    const p = point(event);
    surfaceLight.active = inVessel(p);
    surfaceLight.x = p.x;
    surfaceLight.y = p.y;
    if (pointer === null) { scheduleDraw(); return; }
    event.preventDefault();pendingPoint=p;
    if(!inputFrame)inputFrame=requestAnimationFrame(flushInput);
  });
  function stopPointer(event){if(pointer===null||event&&event.pointerId!==undefined&&event.pointerId!==pointer)return;flushInput();endStroke();if(progressFrame){cancelAnimationFrame(progressFrame);progressFrame=0;}updateProgress();scheduleDraw();save();}
  canvas.addEventListener('pointerup',stopPointer);canvas.addEventListener('pointercancel',stopPointer);canvas.addEventListener('lostpointercapture',stopPointer);
  addEventListener('blur',()=>stopPointer());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPointer();});
  canvas.addEventListener('pointerleave',()=>{if(pointer===null){surfaceLight.active=false;scheduleDraw();}});
  function runTimer(type,duration){
    busy=true;renderNav();$$('button,input',$('#step-controls')).forEach(el=>el.disabled=true);updateProgress();
    if(type==='dry'){initDryParticles();dryFx.active=true;dryFx.startTime=performance.now();dryFx.justCured=0;}
    if(type==='dry')syncDryLegend();
    const started=performance.now();
    const tick=()=>{
      const percent=Math.min(100,Math.round((performance.now()-started)/duration*100));
      if(type==='dry'){state.dry=percent;$('#progress-value').textContent=percent+'%';$('#dry-button').textContent='荫房中 · '+percent+'%';}
      else $('#seal-progress').textContent=percent+'%';
      $('.progress-track>span').style.width=percent+'%';
      $('.progress-track').setAttribute('aria-valuenow',percent);
      if(type==='dry')scheduleDraw();
      if(percent===100){
        busy=false;timer=null;
        if(type==='seal')state.sealed=true;
        if(type==='dry'){
          dryFx.active=false;
          dryFx.justCured=performance.now();
          const flashEnd=dryFx.justCured+1900;
          const flashTick=()=>{scheduleDraw();if(performance.now()<flashEnd)requestAnimationFrame(flashTick);};
          requestAnimationFrame(flashTick);
        }
        render();save();
        notify(type==='seal'?'罩护完成，开始推光。':'阴干完成，漆已成膜。');
      }else timer=requestAnimationFrame(tick);
    };
    timer=requestAnimationFrame(tick);
  }
  function advanceCoat(){
    remember(`磨平第${state.coat+1}道灰`);
    state.coat++;
    state.grind=[];
    state.scratch=0;
    state.burn=0;
    state.dwell=0;
    if(state.coat>=3){
      notify('三道灰已成，开始髹漆。');
      state.step=2;
      state.unlocked=Math.max(state.unlocked,2);
    }else{
      const coat=COATS[state.coat];
      state.grit=coat.grit[0];
      notify(`刮上${coat.name}。`);
    }
    render();save();
  }
  $('#next-button').onclick=()=>{
    if(busy){blocked('进行中，请稍候…');return;}
    if(state.step===1&&state.coat<3){
      if(!coatReady()){
        const coat=currentCoat(),cov=coverage('grind');
        blocked(cov<coat.target
          ? `这道${coat.name}还差 ${Math.round(coat.target-cov)}%`
          : `划痕还剩 ${Math.round(state.scratch)}%，用细目磨掉`);
        return;
      }
      advanceCoat();return;
    }
    if(!finishedStep(state.step)){
      blocked(state.step===4
        ? `还需 ${Math.max(0,3-state.decor.length)} 笔点缀`
        : '这一道还没走完');
      return;
    }
    if(state.step===5){if(state.finished){openFinish();return;}finale();return;}
    state.step++;state.unlocked=Math.max(state.unlocked,state.step);render();save();$('#next-button').focus({preventScroll:true});
  };
  function start(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#workshop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
  $$('[data-start]').forEach(b=>b.onclick=start);
  $$('.guide-trigger').forEach(b=>b.onclick=()=>$('#guide-dialog').showModal());
  $$('.dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $$('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}));
  $('#reset-button').onclick=()=>$('#reset-dialog').showModal();
  /* 工艺注记默认收起，点"了解这道工艺"才展开 */
  $('#craft-note-toggle').onclick=()=>{
    const p=$('#craft-note'),open=p.hidden;
    p.hidden=!open;
    $('#craft-note-toggle').setAttribute('aria-expanded',String(open));
    $('#craft-note-toggle').classList.toggle('open',open);
  };
  $('#confirm-reset').onclick=()=>{if(timer)cancelAnimationFrame(timer);timer=null;busy=false;dryFx.active=false;dryFx.justCured=0;state=fresh();$('#reset-dialog').close();render();save();notify('新的一件，开始吧。');};
  /* ===== 收尾仪式 =====
     最后一步不该是一个弹窗。让这束光当着你的面沉下去：
     一道高光从左上斜扫过器面 → 末尾一团柔光收住 → 才请出落款框。 */
  function finishChime(){
    try{
      if(!audio.on || !audio.ctx || audio.ctx.state !== 'running')return;
      const a=audio.ctx,t0=a.currentTime;
      [523.25,659.25,783.99].forEach((f,i)=>{
        const o=a.createOscillator(),g=a.createGain(),at=t0+i*0.075;
        o.type='sine';o.frequency.value=f;
        g.gain.setValueAtTime(0,at);
        g.gain.linearRampToValueAtTime(0.05/(i+1),at+0.02);
        g.gain.exponentialRampToValueAtTime(0.0001,at+1.9);
        o.connect(g);g.connect(a.destination);
        o.start(at);o.stop(at+2);
      });
    }catch{}
  }
  function finale(){
    if(busy)return;
    const settle=()=>{state.finished=true;busy=false;save();render();openFinish();};
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){settle();return;}
    busy=true;render();finishChime();
    const start=performance.now(),DUR=1500;
    const [fsx,fsy]=shapeScale(state.shape);
    const rx=262*fsx*1.02,ry=262*fsy*1.02;
    const tick=now=>{
      try{
        draw();
        const t=Math.min(1,(now-start)/DUR);
        const sweep=-0.4+t*1.9;
        ctx.save();
        ctx.beginPath();ctx.ellipse(500,375,rx,ry,0,0,Math.PI*2);ctx.clip();
        const g=ctx.createLinearGradient(0,0,1000,780);
        const lo=Math.max(0,Math.min(1,sweep-0.22));
        const mid=Math.max(0,Math.min(1,sweep));
        const hi=Math.max(0,Math.min(1,sweep+0.22));
        g.addColorStop(lo,'rgba(255,247,224,0)');
        g.addColorStop(mid,`rgba(255,249,230,${0.52*Math.sin(Math.PI*t)})`);
        g.addColorStop(hi,'rgba(255,247,224,0)');
        ctx.globalCompositeOperation='lighter';
        ctx.fillStyle=g;ctx.fillRect(0,0,1000,780);
        if(t>0.72){
          const k=(t-0.72)/0.28;
          const rg=ctx.createRadialGradient(500,375,30,500,375,rx*1.2);
          rg.addColorStop(0,`rgba(255,244,214,${0.26*(1-k)})`);
          rg.addColorStop(1,'rgba(255,244,214,0)');
          ctx.fillStyle=rg;ctx.fillRect(0,0,1000,780);
        }
        ctx.restore();
        if(t<1){requestAnimationFrame(tick);return;}
      }catch{/* 动画出错也要收尾，不能把界面卡在 busy */}
      settle();
    };
    requestAnimationFrame(tick);
  }
  /* 落款评语：只依据真实发生过的事，不编造"遍数"这类假数字 */
  function composeVerse(data=state){
    const decor=(data.decor||[]).length;
    const main=decor>=28?'你在这件器物上，落笔很舍得。':decor<=3?'三处点缀，点到为止。':'不密不疏，是恰好的分寸。';
    return (data.flaw&&has(FLAWS,data.flaw.type)?FLAWS[data.flaw.type].verse:'')+main;
  }
  function makingTrail(data) {
    const events = Array.isArray(data.trail) ? data.trail : [];
    const decor = {gold:'金箔',shell:'螺钿',line:'金线'};
    const materials = [...new Set((data.decor||[]).map(mark => decor[mark.type]).filter(Boolean))];
    const summary = [`${shapes[data.shape][0]}作胎`, `${colors[data.color].name}髹面`];
    if (materials.length) summary.push(`${materials.join('、')}点缀 ${(data.decor||[]).length} 笔`);
    if (data.flaw && has(FLAWS,data.flaw.type)) summary.push(`留下一处${FLAWS[data.flaw.type].name}`);
    return [...events, ...summary.filter(text => !events.some(event => event.includes(text.slice(0,2))))].slice(0,10);
  }
  function trailList(items) {
    const list = document.createElement('ol');
    for (const text of items) { const li=document.createElement('li');li.textContent=text;list.append(li); }
    return list;
  }
  function renderFinishExtras(){
    const decor=state.decor.length;
    $('#finish-verse').textContent=composeVerse(state);
    const chips=[`${colors[state.color].name} · ${shapes[state.shape][0]}`,`装饰 ${decor} 笔`];
    if(state.flaw&&has(FLAWS,state.flaw.type))chips.push(`留瑕 · ${FLAWS[state.flaw.type].name}`);
    $('#finish-badges').innerHTML=chips.map(t=>`<span>${t}</span>`).join('');
    $('#finish-trail').replaceChildren(...trailList(makingTrail(state)).children);
  }
  $('#flaw-keep').onclick=()=>{
    if(!pendingFlaw)return;
    const flaw=FLAWS[pendingFlaw];
    state.flaw={type:pendingFlaw};remember(`保留${FLAWS[pendingFlaw].name}`);pendingFlaw=null;
    $('#flaw-dialog').close();render();save();
    notify(`这处${flaw.name}留了下来，写进落款。`);
  };
  $('#flaw-fix').onclick=()=>{
    if(!pendingFlaw)return;
    const flaw=FLAWS[pendingFlaw];pendingFlaw=null;
    remember(`补过${flaw.name}`);state.flaw=null;state.pushStage=0;state.pushed=[0,0,0];state.polish=[];
    $('#flaw-dialog').close();render();save();
    notify(`补一道：重做推光三段，磨掉${flaw.name}。`);
  };
  function openFinish(){const c=$('#finish-canvas');c.getContext('2d').clearRect(0,0,c.width,c.height);drawVessel(c.getContext('2d'),state,{cx:340,cy:317,r:230});$('#artwork-name').value=state.name;$('#save-result').textContent=state.artworkId?'这件作品已经在你的藏品中了。':'';$('#save-artwork').textContent=state.artworkId?'更新作品落款':'收藏这件作品';renderFinishExtras();$('#finish-dialog').showModal();}
  function artworkName(){const name=$('#artwork-name').value.trim();if(!name){$('#artwork-name').setCustomValidity('为作品取一个名字吧。');$('#artwork-name').reportValidity();return null;}$('#artwork-name').setCustomValidity('');return name.slice(0,16);}
  $('#artwork-name').addEventListener('input',()=>$('#artwork-name').setCustomValidity(''));
  $('#save-artwork').onclick=()=>{
    const name=artworkName();if(!name)return;state.name=name;const id=state.artworkId||'qiyu-'+Date.now();const snapshot=structuredClone(state);snapshot.artworkId=id;const entry={id,name,date:new Date().toLocaleDateString('zh-CN'),state:snapshot};const updated=collection.filter(a=>a.id!==id);if(updated.length>=12){$('#save-result').textContent='藏品已达 12 件。请到“我的藏品”导出或删除旧作品。';return;}updated.unshift(entry);
    try{persist({...state,artworkId:id},updated);collection=updated;state.artworkId=id;save();$('#collection-count').textContent=collection.length;$('#save-result').textContent='已收藏。';$('#save-artwork').textContent='更新作品落款';}catch{$('#save-result').textContent='浏览器无法保存，请导出作品卡片留存。';}
  };
  function exportArtwork(data,name){
    const output=document.createElement('canvas');output.width=1400;output.height=1600;const c=output.getContext('2d');c.fillStyle='#f3eee2';c.fillRect(0,0,1400,1600);const rng=rand(722);for(let i=0;i<14000;i++){c.fillStyle=`rgba(90,74,42,${rng()*.04})`;c.fillRect(rng()*1400,rng()*1600,1,1);}
    c.fillStyle='#913629';c.fillRect(93,87,48,52);c.fillStyle='#f8f0dc';c.font='36px SimSun, serif';c.textAlign='center';c.fillText('漆',117,126);c.fillStyle='#33382c';c.textAlign='left';c.font='25px SimSun, serif';c.fillText('漆 遇  /  LACQUER ATELIER',160,121);c.strokeStyle='#c8bfa9';c.beginPath();c.moveTo(90,175);c.lineTo(1310,175);c.stroke();drawVessel(c,data,{cx:700,cy:710,r:455});
    c.fillStyle='#303528';c.font=`${name.length>10?43:62}px SimSun, serif`;c.textAlign='center';c.fillText(name,700,1280);c.fillStyle='#726750';c.font='21px Microsoft YaHei, sans-serif';c.fillText(`${colors[data.color].name} · ${shapes[data.shape][0]}   /   数字手作`,700,1341);c.fillStyle='#8a7a58';c.font='20px SimSun, serif';c.fillText(composeVerse(data),700,1378);c.font='18px Microsoft YaHei, sans-serif';c.fillText('把时光，髹成一件器。',700,1444);c.font='15px Georgia, serif';c.fillText('HANDCRAFTED BY YOU · '+new Date().toLocaleDateString('zh-CN'),700,1480);
    const filename=`漆遇-${name.replace(/[<>:"/\\|?*]/g,'')||'作品'}.png`;
    /* 手机端没有"下载目录"这个概念，改由 mobile.js 提供保存方式：
       新窗口打开图片 → 长按存进相册。桌面端仍走直接下载。 */
    if(window.QiYuSaveImage){window.QiYuSaveImage(output,filename);}
    else{const link=document.createElement('a');link.download=filename;link.href=output.toDataURL('image/png');link.click();notify('作品卡片已导出。');}
  }
  $('#export-artwork').onclick=()=>{const name=artworkName();if(name){state.name=name;save();exportArtwork(state,name);}};
  let pendingDelete=null;
  function renderGallery(){
    const gridElement=$('#gallery-grid');gridElement.replaceChildren();
    if(!collection.length){gridElement.innerHTML='<div class="gallery-empty"><h3>第一件作品，还在等你。</h3><p>完成六道工序，再为自己的漆器落款收藏。</p><button class="button primary" id="empty-start">去做第一件作品</button></div>';$('#empty-start').onclick=start;}
    else for(const item of collection){const article=document.createElement('article');article.className='gallery-item';const preview=document.createElement('canvas');preview.width=500;preview.height=420;preview.setAttribute('role','img');preview.setAttribute('aria-label',item.name+'漆器预览');drawVessel(preview.getContext('2d'),item.state,{cx:250,cy:198,r:165});const title=document.createElement('h3');title.textContent=item.name;const detail=document.createElement('p');detail.textContent=`${colors[item.state.color].name} · ${shapes[item.state.shape][0]} / ${item.date}`;const history=document.createElement('details');history.className='gallery-trail';const summary=document.createElement('summary');summary.textContent='这件作品的来路';history.append(summary,trailList(makingTrail(item.state)));const actions=document.createElement('div');actions.className='gallery-actions';const button=document.createElement('button');button.className='text-button';button.innerHTML=icon('download')+'导出作品';button.onclick=()=>exportArtwork(item.state,item.name);const remove=document.createElement('button');remove.className='icon-button';remove.setAttribute('aria-label','删除藏品：'+item.name);remove.title='删除藏品';remove.innerHTML=icon('trash');remove.onclick=()=>{pendingDelete=item.id;$('#delete-description').textContent=`删除“${item.name}”后无法从浏览器恢复，建议先导出作品卡片。`;$('#delete-result').textContent='';$('#gallery-dialog').close();$('#delete-dialog').showModal();};actions.append(button,remove);article.append(preview,title,detail,history,actions);gridElement.append(article);}
  }
  $('#gallery-button').onclick=()=>{renderGallery();$('#gallery-dialog').showModal();};
  $('#delete-dialog').addEventListener('close',()=>{if(!pendingDelete)return;pendingDelete=null;renderGallery();$('#gallery-dialog').showModal();});
  $('#confirm-delete').onclick=()=>{
    if(!pendingDelete)return;
    const updated=collection.filter(item=>item.id!==pendingDelete);
    try{const nextState={...state,artworkId:state.artworkId===pendingDelete?null:state.artworkId};persist(nextState,updated);collection=updated;state=nextState;$('#collection-count').textContent=collection.length;pendingDelete=null;$('#delete-dialog').close();renderGallery();$('#gallery-dialog').showModal();notify('藏品已删除。');}
    catch{$('#delete-result').textContent='浏览器无法更新藏品，请稍后再试。';}
  };
  const BACKUP_VERSION = 1;
  const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
  let pendingRestore = null;
  function backupMessage(selector,message,error=false) {
    const element=$(selector);element.textContent=message;element.dataset.error=String(error);
  }
  function validateBackupState(raw) {
    const invalid=()=>{throw new Error('存档中的制作数据不完整或已损坏。');};
    if(!isRecord(raw)||raw.version!==1)throw new Error('这份存档的制作数据版本暂不支持。');
    if(!has(shapes,raw.shape)||!has(colors,raw.color)||typeof raw.name!=='string'||raw.name.length>16)invalid();
    if(!Number.isInteger(raw.step)||raw.step<0||raw.step>5||!Number.isInteger(raw.unlocked)||raw.unlocked<raw.step||raw.unlocked>5)invalid();
    for(const key of ['grind','paint','polish']){
      if(!Array.isArray(raw[key])||raw[key].length>400||raw[key].some(n=>!Number.isInteger(n)||n<0||n>=400))invalid();
    }
    if(!Array.isArray(raw.decor)||raw.decor.length>180||raw.decor.some(d=>!isRecord(d)||!['gold','shell','line'].includes(d.type)||!Number.isFinite(d.x)||!Number.isFinite(d.y)||Math.abs(d.x)>1.5||Math.abs(d.y)>1.5))invalid();
    for(const key of ['humidity','temperature','brush','dry','coat','grit','scratch','burn','dwell','pushStage'])if(has(raw,key)&&!Number.isFinite(raw[key]))invalid();
    for(const key of ['sealed','finished'])if(has(raw,key)&&typeof raw[key]!=='boolean')invalid();
    if(has(raw,'pushed')&&(!Array.isArray(raw.pushed)||raw.pushed.length!==3||raw.pushed.some(n=>!Number.isFinite(n)||n<0||n>100)))invalid();
    if(raw.artworkId!=null&&(typeof raw.artworkId!=='string'||raw.artworkId.length>128))invalid();
    return clean(raw);
  }
  function readBackup(text) {
    let raw;
    try{raw=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw new Error('文件无法读取，请选择漆遇导出的 JSON 存档。');}
    if(!isRecord(raw)||raw.format!=='qiyu-backup')throw new Error('这不是漆遇完整存档，请选择“导出完整存档”生成的文件。');
    if(raw.version!==BACKUP_VERSION)throw new Error('暂不支持这份存档的版本，请使用对应版本的漆遇恢复。');
    if(typeof raw.createdAt!=='string'||!Number.isFinite(Date.parse(raw.createdAt)))throw new Error('存档的备份时间无效。');
    if(!Array.isArray(raw.collection)||raw.collection.length>12)throw new Error('存档中的藏品列表无效，最多支持 12 件。');
    const restoredState=validateBackupState(raw.state),ids=new Set();
    const restoredCollection=raw.collection.map(item=>{
      if(!isRecord(item)||typeof item.id!=='string'||!item.id||item.id.length>128||ids.has(item.id)||typeof item.name!=='string'||!item.name.trim()||item.name.length>16||typeof item.date!=='string'||item.date.length>40)throw new Error('存档中的藏品信息无效或存在重复作品。');
      ids.add(item.id);
      return {id:item.id,name:item.name,date:item.date,state:{...validateBackupState(item.state),artworkId:item.id,name:item.name}};
    });
    if(!ids.has(restoredState.artworkId))restoredState.artworkId=null;
    return {createdAt:raw.createdAt,state:restoredState,collection:restoredCollection};
  }
  $('#export-backup').onclick=()=>{
    let url;
    try{
      const now=new Date();
      const backup={format:'qiyu-backup',version:BACKUP_VERSION,createdAt:now.toISOString(),state:clean(state),collection};
      const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json;charset=utf-8'});
      url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download=`漆遇-完整存档-${now.getTime()}.json`;document.body.append(link);link.click();link.remove();
      backupMessage('#backup-result','已发起下载，存档包含当前制作进度与 '+collection.length+' 件藏品。请保留下载的 JSON 文件。');
    }catch{backupMessage('#backup-result','存档导出失败，请使用支持文件下载的浏览器重试。',true);}
    finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),60000);}
  };
  $('#import-backup').onclick=()=>{
    if(busy){backupMessage('#backup-result','请等待当前工序结束，再恢复存档。',true);return;}
    $('#backup-file').value='';$('#backup-file').click();
  };
  $('#backup-file').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    pendingRestore=null;
    if(file.size>MAX_BACKUP_BYTES){backupMessage('#backup-result','文件超过 2 MB，请选择漆遇导出的完整存档。',true);event.target.value='';return;}
    $('#import-backup').disabled=true;backupMessage('#backup-result','正在读取存档…');
    try{
      const text=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reader.onabort=()=>reject(new Error('无法读取文件，请重新选择。'));reader.readAsText(file,'utf-8');});
      const candidate=readBackup(text);
      if(!$('#gallery-dialog').open)return;
      if(busy)throw new Error('请等待当前工序结束，再恢复存档。');
      pendingRestore=candidate;
      $('#restore-filename').textContent=file.name;
      $('#restore-date').textContent=new Date(candidate.createdAt).toLocaleString('zh-CN');
      $('#restore-step').textContent=candidate.state.name+' · '+(candidate.state.finished?'已完成':`第 ${candidate.state.step+1} 道 · ${steps[candidate.state.step].name}`);
      $('#restore-count').textContent=candidate.collection.length+' 件（将替换当前 '+collection.length+' 件）';
      backupMessage('#restore-result','');backupMessage('#backup-result','');
      $('#gallery-dialog').close();$('#restore-dialog').showModal();
    }catch(error){backupMessage('#backup-result',error.message||'存档读取失败，请重新选择。',true);}
    finally{$('#import-backup').disabled=false;event.target.value='';}
  });
  $('#restore-dialog').addEventListener('close',()=>{
    if(!pendingRestore)return;
    pendingRestore=null;renderGallery();$('#gallery-dialog').showModal();$('#import-backup').focus();
  });
  $('#confirm-restore').onclick=()=>{
    if(!pendingRestore)return;
    if(busy){backupMessage('#restore-result','请等待当前工序结束后再恢复。',true);return;}
    try{persist(pendingRestore.state,pendingRestore.collection);}
    catch{backupMessage('#restore-result','浏览器未能保存存档，当前进度和藏品均未替换。请释放浏览器存储空间或换用其他浏览器后重试。',true);return;}
    clearTimeout(saveTimer);
    if(timer)cancelAnimationFrame(timer);
    timer=null;busy=false;dryFx.active=false;dryFx.justCured=0;stopPointer();
    state=pendingRestore.state;collection=pendingRestore.collection;pendingRestore=null;storageOK=true;
    $('#collection-count').textContent=collection.length;
    $('#save-status').textContent='存档已恢复';
    render();renderGallery();$('#restore-dialog').close();$('#gallery-dialog').showModal();
    backupMessage('#backup-result','存档已恢复，制作进度和 '+collection.length+' 件藏品已保存。');
    $('#import-backup').focus();notify('存档已恢复。');
  };
  /* ===== 声景：荫房里的风 + 髹刷的沙沙声 =====
     旧配方是白噪声 280Hz 低通、增益 0.035：白噪声能量散在全频段，
     滤到 280Hz 后只剩一点点低频，而笔记本与手机扬声器在 300Hz 以下几乎没有响应，
     于是"点了开、等于没开"。这里换成分量更足的粉红噪声，通带落在人耳与喇叭
     都还原得了的中低频；笔触声也从 .008 的死寂电平提到能听见的一记"沙"。
     开关状态不再乐观置位：必须等 AudioContext 真在 running、且分析器读到非零信号，才显示"开"。 */
  const audio = { ctx:null, ambient:null, analyser:null, brushBuffer:null, on:false, busy:false };
  const AMBIENT_LEVEL = 0.3;

  /* 噪声缓冲：pink=true 按 1/f 整形（低频更足）；首尾等功率交叉，循环时不会"咔"一声 */
  function noiseBuffer(ctx, seconds, pink){
    const sr = ctx.sampleRate;
    const body = Math.floor(sr * seconds);
    const fade = Math.floor(sr * 0.05);
    const tmp = new Float32Array(body + fade);
    const rng = rand(pink ? 5417 : 9161);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for (let i=0;i<tmp.length;i++){
      const w = rng()*2-1;
      if(!pink){ tmp[i]=w; continue; }
      /* Paul Kellet 的粉噪近似 */
      b0 = 0.99886*b0 + w*0.0555179;
      b1 = 0.99332*b1 + w*0.0750759;
      b2 = 0.96900*b2 + w*0.1538520;
      b3 = 0.86650*b3 + w*0.3104856;
      b4 = 0.55000*b4 + w*0.5329522;
      b5 = -0.7616*b5 - w*0.0168980;
      tmp[i] = (b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.12;
      b6 = w*0.5362;
    }
    /* 归一化到峰值 0.85，之后只用增益控制响度，换采样率也不会忽大忽小 */
    let peak = 0;
    for (let i=0;i<tmp.length;i++){ const v = tmp[i]<0?-tmp[i]:tmp[i]; if(v>peak)peak=v; }
    const norm = peak > 0 ? 0.85/peak : 1;
    for (let i=0;i<tmp.length;i++) tmp[i] *= norm;
    const buffer = ctx.createBuffer(1, body, sr);
    const out = buffer.getChannelData(0);
    for (let i=0;i<body;i++) out[i] = tmp[i];
    for (let i=0;i<fade;i++){
      const t = (i/fade) * Math.PI/2;
      out[i] = tmp[i]*Math.sin(t) + tmp[body+i]*Math.cos(t);
    }
    return buffer;
  }

  function buildAmbient(ctx){
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx, 3, true);
    source.loop = true;

    const high = ctx.createBiquadFilter();
    high.type='highpass'; high.frequency.value=68; high.Q.value=0.6;

    /* 两级低通（24dB/oct）把底噪收成一层"闷"的风：留 900Hz 以下，
       高频让位给髹刷声，否则底噪的沙沙会把笔触整片盖掉 */
    const low = ctx.createBiquadFilter();
    low.type='lowpass'; low.frequency.value=900; low.Q.value=0.55;
    const low2 = ctx.createBiquadFilter();
    low2.type='lowpass'; low2.frequency.value=900; low2.Q.value=0.55;

    /* 300Hz 附近抬一点，像空旷屋子里的空气声，而不是电流声 */
    const room = ctx.createBiquadFilter();
    room.type='peaking'; room.frequency.value=300; room.Q.value=0.9; room.gain.value=4;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.2;

    source.connect(high); high.connect(low); low.connect(low2); low2.connect(room);
    room.connect(gain); gain.connect(analyser); analyser.connect(ctx.destination);
    source.start();

    /* 0.07Hz 的极慢起伏（约十四秒一轮），像风漏进荫房，避免"一条死噪声" */
    const lfo = ctx.createOscillator();
    lfo.type='sine'; lfo.frequency.value=0.07;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0;
    lfo.connect(lfoDepth); lfoDepth.connect(gain.gain);
    lfo.start();

    return { source, gain, analyser, lfo, lfoDepth };
  }

  function soundLabel(mode){
    const btn = $('#sound-button');
    const text = btn.querySelector('span');
    btn.setAttribute('aria-pressed', mode === 'on' ? 'true' : 'false');
    btn.setAttribute('aria-busy', mode === 'pending' ? 'true' : 'false');
    btn.disabled = mode === 'pending';
    text.textContent = mode === 'on' ? '工坊声景 · 开' : mode === 'pending' ? '正在开启声景…' : '工坊声景 · 关';
  }

  function silenceAmbient(){
    if(!audio.ambient || !audio.ctx) return;
    const t = audio.ctx.currentTime;
    const g = audio.ambient.gain.gain;
    try{
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(0, t, 0.15);
      audio.ambient.lfoDepth.gain.cancelScheduledValues(t);
      audio.ambient.lfoDepth.gain.setTargetAtTime(0, t, 0.15);
    }catch{}
  }

  /* 真正的"浏览器确认"：既要求 context 在跑，也要求分析器读到非零信号 */
  async function audibleNow(){
    if(!audio.ctx || audio.ctx.state !== 'running' || !audio.analyser) return false;
    const buf = new Float32Array(audio.analyser.fftSize);
    for(let i=0;i<10;i++){
      await new Promise(resolve => setTimeout(resolve, 40));
      audio.analyser.getFloatTimeDomainData(buf);
      let peak = 0;
      for(let j=0;j<buf.length;j++){ const v = buf[j]<0?-buf[j]:buf[j]; if(v>peak)peak=v; }
      if(peak > 0.004) return true;
    }
    return false;
  }

  /* 开启后给一记很轻的双音，让你立刻知道它真的在响 */
  function confirmSwell(){
    if(!audio.on || !audio.ctx) return;
    const ctx = audio.ctx, t0 = ctx.currentTime;
    [392, 587.33].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = t0 + i*0.09;
      o.type='sine'; o.frequency.value=f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.06/(i+1), at+0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at+0.9);
      o.connect(g); g.connect(ctx.destination);
      o.start(at); o.stop(at+1);
    });
  }

  let lastBrushSound = 0;
  /* 髹刷声：一小段带通白噪声。旧版 .008 的电平在喇叭上等于没响，这里给到 0.16 峰值的短促"沙" */
  function soundBrush(){
    if(!audio.on || !audio.ctx || audio.ctx.state !== 'running' || !audio.brushBuffer) return;
    if(performance.now() - lastBrushSound < 100) return;
    lastBrushSound = performance.now();
    const ctx = audio.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = audio.brushBuffer;
    src.playbackRate.value = 0.92 + Math.random()*0.22;
    const band = ctx.createBiquadFilter();
    band.type='bandpass';
    band.frequency.value = 2100 + Math.random()*600;  /* 每一下略有不同，免得像机器复读 */
    band.Q.value = 1.3;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.42, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(band); band.connect(gain); gain.connect(ctx.destination);
    src.start(t); src.stop(t + 0.16);
  }

  $('#sound-button').onclick = async () => {
    if(audio.busy) return;
    if(audio.on){
      audio.on = false;
      soundLabel('off');
      silenceAmbient();
      try{ await audio.ctx.suspend(); }catch{}
      return;
    }
    audio.busy = true;
    soundLabel('pending');
    try{
      if(!audio.ctx){
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        if(!AudioClass) throw new Error('unsupported');
        const ctx = new AudioClass();
        audio.ctx = ctx;
        audio.ambient = buildAmbient(ctx);
        audio.analyser = audio.ambient.analyser;
        audio.brushBuffer = noiseBuffer(ctx, 0.4, false);
      }
      const ctx = audio.ctx;
      if(ctx.state !== 'running') await ctx.resume();
      /* 关键一步：resume 的 promise 会 resolve，但 state 可能仍是 suspended。
         只认 state，不认 promise —— 没放行就保持"关"。 */
      if(ctx.state !== 'running') throw new Error('blocked');
      const t = ctx.currentTime;
      const g = audio.ambient.gain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(AMBIENT_LEVEL, t, 0.55);
      audio.ambient.lfoDepth.gain.cancelScheduledValues(t);
      audio.ambient.lfoDepth.gain.setTargetAtTime(AMBIENT_LEVEL*0.14, t, 0.55);
      if(!await audibleNow()) throw new Error('silent');
      audio.on = true;
      soundLabel('on');
      confirmSwell();
      notify('声景已开启。');
    }catch(error){
      silenceAmbient();
      audio.on = false;
      soundLabel('off');
      notify(error.message === 'unsupported'
        ? '当前浏览器不支持声景。'
        : '未检测到声音，请检查是否静音后再试。');
    }finally{
      audio.busy = false;
    }
  };
  document.addEventListener('visibilitychange',()=>{
    if(!audio.ctx || !audio.on) return;
    if(document.hidden){ audio.on = false; soundLabel('off'); silenceAmbient(); try{ audio.ctx.suspend(); }catch{} }
  });
  window.addEventListener('pagehide',()=>{try{persist();}catch{}});
  $('#collection-count').textContent=collection.length;
  setupHiDPI();renderHero();render();save();

  /* ===== 导航滚动高亮（scroll-spy）：随滚动标记当前所在板块 ===== */
  (function navSpy(){
    const links=[...document.querySelectorAll('.site-header nav > a')];
    if(!links.length)return;
    const entries=links.map(a=>({a,id:(a.getAttribute('href')||'').replace('#','')})).filter(x=>x.id&&document.getElementById(x.id));
    if(!entries.length)return;
    const header=document.querySelector('.site-header');
    let frame=0;
    const apply=()=>{
      frame=0;
      const offset=(header?header.offsetHeight:0)+Math.round(innerHeight*.28);
      let current='';
      for(const item of entries){const el=document.getElementById(item.id);if(el&&el.getBoundingClientRect().top<=offset)current=item.id;}
      entries.forEach(item=>item.a.classList.toggle('nav-active',item.id===current));
    };
    const request=()=>{if(!frame)frame=requestAnimationFrame(apply);};
    addEventListener('scroll',request,{passive:true});
    addEventListener('resize',request,{passive:true});
    apply();
  })();

  /* ===== 滚动轮动：元素进入视口时逐段浮现 =====
     · 只认 [data-reveal]；[data-reveal-stagger] 容器的子项依次错开
     · 动画结束后加 rv-done 交还 transform，卡片悬停位移才不被覆盖 */
  (function motionReveal(){
    document.documentElement.setAttribute('data-motion','on');
    const nodes=[...document.querySelectorAll('[data-reveal]')];
    if(!nodes.length)return;
    const enabled=document.documentElement.classList.contains('motion-ready');
    if(!enabled||!('IntersectionObserver' in window)){
      nodes.forEach(el=>el.classList.add('rv-in','rv-done'));
      return;
    }
    nodes.forEach(el=>{
      const group=el.closest('[data-reveal-stagger]');
      if(el.dataset.revealDelay){
        el.style.setProperty('--rv-delay',el.dataset.revealDelay+'ms');
      }else if(group){
        const sibs=[...group.querySelectorAll('[data-reveal]')];
        const i=sibs.indexOf(el);
        const gap=parseInt(group.dataset.revealStagger,10)||90;
        if(i>0)el.style.setProperty('--rv-delay',i*gap+'ms');
      }
    });
    const io=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(!entry.isIntersecting)return;
        const el=entry.target;
        el.classList.add('rv-in');
        el.addEventListener('animationend',()=>el.classList.add('rv-done'),{once:true});
        io.unobserve(el);
      });
    },{threshold:0,rootMargin:'0px 0px -10% 0px'});
    nodes.forEach(el=>io.observe(el));
  })();
})();
