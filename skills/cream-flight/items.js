// 奶油云岛飞行棋 · 原创道具图形和本地气泡声
const FlightItems=(()=>{
  const entries=[
    ['空格','落在气泡格就能拾取道具。',''],
    ['泡泡盾','保护一架外圈飞机，挡一次撞击或逆风扇。','选择我方外圈还没有护盾的飞机。进入终点跑道后护盾消失。'],
    ['起飞券','指定停机坪的一架飞机，这次几点都能起飞。','选择我方尚未起飞的飞机。本次只能动这架，三连 6 仍返航。'],
    ['如意骰','自己选本次点数。选 6 也算连掷。','选择后立即掷出该点数，再按正常规则选机。连续第三个 6 会全队返航。'],
    ['顺风翼','指定一架在途飞机，这次多飞 2 格。','选择我方已起飞的飞机。路障、终点折返和撞击照常结算。'],
    ['穿云梭','越过途中叠机。正好落在叠机上仍同归。','选择我方外圈飞机。本次经过路障不折返，不能免除落点碰撞。'],
    ['刹车伞','距终点 1–5 格时，飞过头也停在终点。','选择我方距终点 1–5 格的飞机。点数不够时按实际点数前进。'],
    ['补给磁铁','本次成功落地就补一件，气泡格只拿一件。','选择我方在途飞机。被护盾弹回、同归或已获胜时不补给。'],
    ['逆风扇','把对方指定的外圈飞机吹退最多 3 格。','遇我方飞机提前停，不触发跳格或拾取。对方有盾时只破盾。吹完照常掷骰。'],
    ['接力棒','指定飞机成功落地后再掷一次，不与 6 叠加。','选择我方在途飞机。被弹回、同归、三连 6 或已获胜时没有额外机会。']
  ];
  const colors=['#f2e4d1','#c8edfd','#ffe7a0','#ffd6ce','#e0f2d2','#dfdcff','#ffd8e7','#ffdfb5','#bfece4','#ffe3a2'];
  const face=(x,y)=>'<g transform="translate('+x+' '+y+')" fill="#67432e" stroke="none">'+
    '<circle cx="-3.2" cy="0" r="1.1"/><circle cx="3.2" cy="0" r="1.1"/><path d="M-1.4 1.5Q0 3.4 1.4 1.5" fill="none" stroke="#67432e" stroke-width="1.2"/>'+
    '<path d="M-5 1.6h1M4 1.6h1" stroke="#ff907b" stroke-width="1.5"/></g>';
  const art=[
    '<path d="M6 14Q6 9 11 9H21Q26 9 26 14V22Q26 26 22 26H10Q6 26 6 22Z" fill="#fffbeb"/><path d="M12 9V7Q16 3 20 7V9M7 15H25M14 15V18H18V15"/>',
    '<path d="M16 3Q21 7 27 7V14Q27 24 16 29Q5 24 5 14V7Q11 7 16 3Z" fill="#7fd6f4"/><path d="M9 11Q13 10 16 8M21 22L23 19" stroke="#fff" stroke-width="2.6"/>'+face(16,16),
    '<g transform="rotate(-21 16 16)"><path d="M3 8H29V13Q24 16 29 19V24H3V19Q8 16 3 13Z" fill="#ffcd64"/><path d="M22 8V24" stroke-dasharray="2 3"/><path d="M8 15L13 14L16 10L18 11L16 14H19Q22 16 19 17L16 17L18 21L16 22L13 17H8Z" stroke-width="1.2" fill="#fff9e8"/></g>',
    '<g transform="rotate(12 16 16)"><rect x="5" y="5" width="22" height="23" rx="6" fill="#ff9385"/><rect x="5" y="4" width="22" height="20" rx="6" fill="#fff9eb"/><circle cx="10" cy="9" r="2.1" fill="#fe7e6b" stroke="none"/><circle cx="22" cy="19" r="2.1" fill="#fe7e6b" stroke="none"/>'+face(16,14)+'</g>',
    '<path d="M6 19Q4 12 12 11Q22 11 28 4Q31 11 24 15Q28 16 22 20Q25 23 17 25Q9 28 6 19Z" fill="#fffdf2"/><path d="M17 17L24 15M17 21L22 20M3 22H6M5 27H11" stroke="#6bb496"/><circle cx="11" cy="17" r="6.5" fill="#a9e8ce"/>'+face(11,16),
    '<path d="M8 18L4 18L7 12L13 11M15 24L15 29L21 25L21 18" fill="#fb976a"/><path d="M9 23L3 29L10 27L13 23" fill="#ffce64"/><path d="M7 18Q13 4 28 4Q29 18 14 25Z" fill="#b8abfa"/><path d="M19 6Q19 12 26 13" fill="#ffbaca"/><circle cx="16.7" cy="15.4" r="4" fill="#eaffff"/><path d="M15 14L16 13" stroke="white"/>',
    '<path d="M4 15L14 25M28 15L18 25M11 14L14 24M21 14L18 24" stroke-width="1.5"/><path d="M3 16A13 12 0 0 1 29 16Q25 12 21 16Q16 12 11 16Q7 12 3 16Z" fill="#ff8fac"/><path d="M11 16Q11 6 16 4Q21 6 21 16Q16 12 11 16Z" fill="#ffefcd"/><rect x="11" y="22" width="10" height="7" rx="3" fill="#ffc16a"/>',
    '<g transform="rotate(18 16 16)"><path d="M5 6H12V17A4 4 0 0 0 20 17V6H27V17A11 11 0 0 1 5 17Z" fill="#ff825e"/><path d="M5 5H12V11H5ZM20 5H27V11H20Z" fill="#fff8dd"/><path d="M9 20Q12 25 16 24" stroke="#ffccb5"/></g><path d="M16 2V6M2 6L4 9M30 8L27 10" stroke="#e49736"/>',
    '<path d="M16 16Q4 8 13 4Q23 1 18 14Q29 7 29 17Q28 25 18 18Q22 30 12 28Q5 25 14 18Q2 22 3 13Q6 7 16 16Z" fill="#84d9c7"/><circle cx="16" cy="16" r="6" fill="#fff4c0"/>'+face(16,15),
    '<path d="M4 27L17 10L23 15L10 30Z" fill="#f78d72"/><path d="M9 20L15 25M12 16L18 21" stroke="#fff7dc"/><path d="M21 2L24 7L30 8L26 13L27 19L21 16L15 19L16 13L12 8L18 7Z" fill="#ffdb54"/>'+face(21,10)
  ];
  function icon(id) {
    return '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#68472f" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'+art[id]+'</svg>';
  }
  function sound($,save) {
    let enabled=true,volume=55,previous=55,ctx,bus,quiet=false;
    const Audio=window.AudioContext||window.webkitAudioContext;
    function init(){
      if (!Audio || !enabled || quiet || document.body.hidden) return;
      try {
        if (!ctx) {
          ctx=new Audio();
          bus=ctx.createGain();
          bus.connect(ctx.destination);
          sync();
        }
        if (ctx.state==='suspended') ctx.resume().catch(()=>{});
      } catch {ctx=null;bus=null;}
    }
    function sync(){
      const playing=enabled && volume>0;
      $('fxOn').setAttribute('aria-pressed',String(playing));
      $('fxOn').textContent=playing?'已开启':'已关闭';
      $('sound').setAttribute('aria-label','音效设置，'+(playing?volume+'%':'已静音'));
      $('sound').classList.toggle('off',!playing);
      $('volume').value=volume;
      $('volumeText').textContent=volume+'%';
      $('volumeDown').disabled=!volume;
      $('volumeUp').disabled=volume===100;
      $('previewPop').disabled=!playing || !Audio;
      if (bus) bus.gain.value=playing && !quiet?volume/100:0;
    }
    function pop(){
      if (!enabled || !volume || quiet || !ctx || ctx.state!=='running' || document.hidden) return;
      // One short water-drop transient, entirely local. No music or samples.
      const t=ctx.currentTime, tone=ctx.createOscillator(), env=ctx.createGain();
      tone.frequency.setValueAtTime(425,t);
      tone.frequency.exponentialRampToValueAtTime(1270,t+.059);
      tone.frequency.exponentialRampToValueAtTime(880,t+.105);
      env.gain.setValueAtTime(.0001,t);
      env.gain.linearRampToValueAtTime(.34,t+.006);
      env.gain.exponentialRampToValueAtTime(.075,t+.045);
      env.gain.exponentialRampToValueAtTime(.0001,t+.13);
      tone.connect(env).connect(bus);
      tone.onended=()=>{tone.disconnect();env.disconnect();};
      tone.start(t);tone.stop(t+.135);
    }
    function set(n){
      volume=Math.min(100,Math.max(0,Math.round(n)));
      enabled=volume>0;
      if (enabled) previous=volume;
      sync();init();
    }
    function close(){
      $('soundMenu').hidden=true;
      $('sound').setAttribute('aria-expanded','false');
    }
    function pointer(e) {
      if (!ctx || ctx.state==='suspended') init();
      if(!e.target.closest('#sound,#soundMenu')) close();
    }
    document.addEventListener('pointerdown',pointer,true);
    $('sound').onclick=()=>{
      if (!$('soundMenu').hidden) return close();
      $('soundMenu').hidden=false;
      $('sound').setAttribute('aria-expanded','true');
      init();
    };
    $('audioDone').onclick=close;
    $('fxOn').onclick=()=>{
      if (enabled) {enabled=false;sync();} else set(previous);
      save();
    };
    $('volume').oninput=e=>set(Number(e.target.value));
    $('volume').onchange=()=>{save();pop();};
    $('volumeUp').onclick=()=>{set(volume+10);save();pop();};
    $('volumeDown').onclick=()=>{set(volume-10);save();pop();};
    $('previewPop').onclick=()=>{init();pop();};
    sync();
    return {pop,settings:()=>({enabled,volume,previous}),restore(pref){
      if (!pref) return;
      if (Number.isInteger(pref.volume) && pref.volume>=0 && pref.volume<=100) volume=pref.volume;
      previous=Number.isInteger(pref.previous) && pref.previous>0 && pref.previous<=100?pref.previous:volume||55;
      enabled=pref.enabled!==false && volume>0;
      sync();
    },mute(on){quiet=on;close();sync();},dispose(){
      document.removeEventListener('pointerdown',pointer,true);
      quiet=true;sync();
      if (ctx) ctx.close().catch(()=>{});
    }};
  }
  return {entries,colors,icon,sound};
})();
