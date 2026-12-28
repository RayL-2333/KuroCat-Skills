// 奶油云岛飞行棋 · 只管理本地显示，和棋局消息分开。
function flightWindow(sdk, onMemo) {
  const $=id=>document.getElementById(id);
  const root=document.documentElement.style;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const items=Array.from($('tasks').querySelectorAll('input'));
  const board={w:688,h:536}, paper={w:370,h:328};
  let area=null, layout=null, home=null, gesture=null, pending=null, reserved=null;
  let frame=0, sending=false, closed=false, memo=false, topGap=0;
  let dateKey='', clock, saveTimer, releaseTimer;

  function updateDay() {
    const d=new Date();
    const day=[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
    if (day!==dateKey) {
      dateKey=day;
      $('today').textContent=(d.getMonth()+1)+' 月 '+d.getDate()+' 日　星期'+'日一二三四五六'[d.getDay()];
      items.forEach(i=>i.checked=false);
    }
    $('checked').textContent=items.filter(i=>i.checked).length+' / '+items.length;
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer=0;
    if (!sdk || closed) return;
    const pref={day:dateKey, checks:items.map(i=>i.checked)};
    if (area) pref.board={...layout};
    sdk.storage.set('desk',pref).catch(()=>{});
  }
  $('tasks').onchange=()=>{updateDay();save();};
  updateDay();

  // 坐标采用逻辑像素。桌面宿主会根据目标显示器的 DPI 转换。
  const viewport=()=>area||{x:0,y:0,w:innerWidth,h:innerHeight};
  function limit(s) {
    const a=viewport();
    const max=Math.min(1.55,a.w/board.w,(a.h-topGap)/board.h);
    return clamp(s,Math.min(.68,max),Math.max(.01,max));
  }
  function bounds() {
    const a=viewport(), dim=memo?paper:board;
    const zoom=memo?Math.min(1,a.w/paper.w,(a.h-topGap)/paper.h):limit(layout.scale);
    const width=Math.round(dim.w*zoom), height=Math.round(dim.h*zoom)+topGap;
    const x=clamp(Math.round(layout.x),a.x,a.x+a.w-width);
    const y=clamp(Math.round(layout.y),a.y,a.y+a.h-height);
    return {x,y,width,height};
  }
  function paint() {
    if (closed || !layout) return;
    const b=bounds(), dim=memo?paper:board;
    // 以 WebView 已收到的尺寸为准。异步扩大和收回画布时，棋盘不跟着闪大闪小。
    const surface=reserved && Math.abs(innerWidth-reserved.w)<2 &&
      Math.abs(innerHeight-reserved.h)<2?reserved.box:null;
    const sx=surface?innerWidth/surface.width:1, sy=surface?innerHeight/surface.height:1;
    const w=surface?b.width*sx:area?innerWidth:b.width, h=surface?b.height*sy:area?innerHeight:b.height;
    const zoom=Math.max(.01,Math.min(w/dim.w,(h-topGap)/dim.h,memo?1:1.55));
    root.setProperty('--zoom',zoom);
    const left=surface?(b.x-surface.x)*sx:area?0:b.x;
    const top=surface?(b.y-surface.y)*sy:area?0:b.y;
    root.setProperty('--cx',(left+w/2)+'px');
    root.setProperty('--cy',(top+(h+topGap)/2)+'px');
    $('size').textContent=Math.round(100*limit(layout.scale))+'%';
    $('smaller').disabled=limit(layout.scale)<=limit(.68)+.001;
    $('larger').disabled=limit(layout.scale)>=limit(1.55)-.001;
  }

  // 单个在途请求，拖动期间只保留最新位置，松手后仍会送达最后一帧。
  async function flush() {
    frame=0;
    if (sending || !pending || closed) return;
    const target=pending;
    pending=null;
    sending=true;
    try {
      const result=await sdk.stage.setOverlayBounds(target);
      if (result?.ok===false) throw Error();
    } catch {
      // 即使宿主拒绝移动，也保留当前窗口内的缩放和便签。
      if (!closed) {
        area=reserved=null;
        pending=null;
        reset();
      }
    } finally {
      sending=false;
      if (pending && !closed && !frame) frame=requestAnimationFrame(flush);
    }
  }
  function apply() {
    if (closed) return;
    const b=bounds();
    if (!memo) {
      layout.x=b.x;
      layout.y=b.y;
      layout.scale=limit(layout.scale);
    }
    paint();
    if (area && !gesture?.surface) {
      pending=b;
      if (!sending && !frame) frame=requestAnimationFrame(flush);
    }
  }
  function reset() {
    const s=limit(1);
    const x=area?home.x:(innerWidth-board.w*s)/2;
    const y=area?home.y:(innerHeight-board.h*s-topGap)/2;
    layout={x,y,scale:s};
    apply();
  }
  function scale(value,anchor) {
    const s=limit(value);
    layout={x:anchor.x,y:anchor.y,scale:s};
    apply();
  }
  function step(by) {
    scale(Math.round((layout.scale+by)*100)/100,layout);
    clearTimeout(saveTimer);
    saveTimer=setTimeout(save,180);
  }
  $('smaller').onclick=()=>step(-.1);
  $('larger').onclick=()=>step(.1);
  $('size').onclick=()=>{reset();save();};

  function end(e) {
    if (!gesture || (e && gesture.id!==e.pointerId)) return;
    const {node,id,surface}=gesture;
    clearTimeout(releaseTimer);
    gesture=null;
    if (node.hasPointerCapture(id)) node.releasePointerCapture(id);
    if (surface) {
      const current=bounds();
      if (current.width===surface.width && current.height===surface.height) reserved=null;
      apply();
    }
    save();
  }
  function guardDrag() {
    clearTimeout(releaseTimer);
    // 部分 WebView 在鼠标移到外部再松手时不会派发 pointerup。
    releaseTimer=setTimeout(()=>end(),3500);
  }
  function cancelDrag() {end();}
  const borderless=()=>area && Math.abs(outerWidth-innerWidth)<4 && Math.abs(outerHeight-innerHeight)<4;
  function pointer(e) {
    if (borderless()) return {x:e.screenX,y:e.screenY};
    if (!area) return {x:e.clientX,y:e.clientY};
    // 内嵌舞台的窗口原点会跟着画布移动。用同一个事件中的两组坐标计算
    // 位移，避免把异步窗口调用的完成时刻当成画面实际移动的时刻。
    const ratio=window.devicePixelRatio||1;
    return {x:e.clientX+(e.screenX-e.clientX)*ratio,y:e.clientY+(e.screenY-e.clientY)*ratio};
  }
  function move(e) {
    if (!gesture || gesture.id!==e.pointerId) return;
    if (e.type==='pointermove' && !e.buttons) return end(e);
    guardDrag();
    const g=gesture, pt=pointer(e), dx=pt.x-g.start.x, dy=pt.y-g.start.y;
    if (g.resize) {
      const delta=(dx*board.w+dy*board.h)/(board.w**2+board.h**2);
      scale(g.from.scale+delta,g.from);
    } else {
      layout.x=g.from.x+dx;
      layout.y=g.from.y+dy;
      apply();
    }
  }
  for (const node of document.querySelectorAll('.grip,.sizer')) {
    node.onpointerdown=e=>{
      if (closed || gesture || e.button!==0 || !e.isPrimary || e.target.closest('button')) return;
      e.preventDefault();
      node.setPointerCapture(e.pointerId);
      const from={...layout};
      if (memo) Object.assign(from,{x:bounds().x,y:bounds().y});
      // 宿主胶囊也可能移动过整个窗口。原生无边框窗口按当前鼠标位置重算原点。
      if (borderless()) {
        from.x=e.screenX-e.clientX;
        from.y=e.screenY-e.clientY;
      }
      gesture={node,id:e.pointerId,start:pointer(e),from,resize:node.classList.contains('sizer')};
      guardDrag();
      if (area && gesture.resize) {
        // 快速向外拖动会先离开旧窗口，部分 WebView 即使捕获指针也会丢事件。
        // 仅在这次拖拽中为最大棋盘预留画布，松手后立即收回透明余量。
        const max=limit(1.55);
        const width=Math.round(board.w*max),height=Math.round(board.h*max)+topGap;
        const x=clamp(from.x,area.x,area.x+area.w-width);
        const y=clamp(from.y,area.y,area.y+area.h-height);
        const before=bounds();
        pending=gesture.surface={x,y,width,height};
        reserved={box:pending,w:innerWidth*width/before.width,h:innerHeight*height/before.height};
        cancelAnimationFrame(frame);
        flush();
      }
    };
    node.onpointermove=move;
    node.onpointerup=e=>{move(e);end(e);};
    node.onpointercancel=node.onlostpointercapture=end;
  }
  function toggle(next) {
    if (closed || memo===next) return;
    end();
    memo=next;
    $('card').hidden=memo;
    $('memo').hidden=!memo;
    document.title=memo?'今日便签':'奶油云岛飞行棋 · 书香';
    clearInterval(clock);
    if (memo) {
      updateDay();
      clock=setInterval(updateDay,30000);
    }
    apply();
    onMemo(memo);
    const focus=memo?$('unfold'):$('sheet').hidden?$('toMemo'):$('options').firstChild;
    focus?.focus({preventScroll:true});
  }
  $('toMemo').onclick=()=>toggle(true);
  $('fold').onclick=$('unfold').onclick=()=>toggle(false);
  function resize() {
    if (!gesture && reserved && (Math.abs(innerWidth-reserved.w)>=2 || Math.abs(innerHeight-reserved.h)>=2))
      reserved=null;
    if (area) paint();
    else if (layout) apply();
  }
  window.addEventListener('resize',resize);
  window.addEventListener('blur',cancelDrag);
  reset();
  return {
    restore(pref) {
      if (closed || !pref || pref.day!==dateKey || !Array.isArray(pref.checks)) return;
      items.forEach((item,i)=>item.checked=pref.checks[i]===true);
      updateDay();
    },
    attach(screen,pref) {
      if (closed) return;
      topGap=44; // 预留原生的 Esc 退出胶囊，缩小时也不遮挡操作。
      if (!screen) return reset();
      // 5.2.7 返回显示器和宠物的物理像素，setOverlayBounds 接受逻辑像素。
      // 网页模拟器的 scaleFactor 为 1，兼容已经返回逻辑工作区的宿主。
      const sf=Number.isFinite(screen.scaleFactor) && screen.scaleFactor>0
        && Math.abs(window.screen.availWidth-(screen.monitorRight-screen.monitorLeft))>1?screen.scaleFactor:1;
      const [x,y,r,b,winX,winY,winW,winH]=[screen.monitorLeft,screen.monitorTop,screen.monitorRight,
        screen.monitorBottom,screen.winX,screen.winY,screen.winW,screen.winH].map(v=>Math.round(v/sf));
      if (![x,y,r,b,winX,winY,winW,winH].every(Number.isFinite) || r-x<220 || b-y<160) return reset();
      area={x,y,w:r-x,h:b-y};
      const s=limit(1);
      home={x:winX-x>r-winX-winW?winX-board.w*s-6:winX+winW+6,y:winY+winH-board.h*s-topGap};
      if (pref && [pref.x,pref.y,pref.scale].every(Number.isFinite)) {
        layout={x:pref.x,y:pref.y,scale:pref.scale};
        apply();
      } else reset();
    },
    close() {
      if (saveTimer || gesture) save();
      closed=true;
      pending=gesture=null;
      clearInterval(clock);
      clearTimeout(releaseTimer);
      cancelAnimationFrame(frame);
      window.removeEventListener('resize',resize);
      window.removeEventListener('blur',cancelDrag);
    }
  };
}
