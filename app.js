(function () {
  'use strict';
  const C = globalThis.PinCore, D = globalThis.PinDiagrams;
  const $ = (id) => document.getElementById(id);
  const presets = { A: [3, 5, 1, 4, 3], B: [3, 5, 2, 4, 3], C: [3, 5, 3, 4, 3] };
  const read = (key, allowed, fallback) => {
    try { const value = localStorage.getItem('pin-tumbler-' + key); return allowed.includes(value) ? value : fallback; }
    catch (_) { return fallback; }
  };
  const state = {
    lang: ['ja', 'en'].includes(new URLSearchParams(location.search).get('lang')) ? new URLSearchParams(location.search).get('lang') : read('lang', ['ja', 'en'], 'ja'),
    theme: read('theme', ['light', 'dark'], matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    speed: read('speed', ['normal', 'slow'], 'normal'), tab: 'key',
    key: [...presets.B], preset: 'B', insertion: 0, angle: 0, selected: 2,
    phase: 'insert', keyPhase: 'insert', playing: false, comparison: [...presets.A], compareSelected: 2,
    toolInserted: 0, toolSelected: 2, toolLift: 0, toolPhase: 'toolInsert',
    toolMechanism: C.createToolState(), toolAngle: 0, toolFit: false,
    view: 'side', frontSeen: false, tried: { A: false, B: false, C: false }, open: { edit: false, slow: false }
  };
  let raf = 0, last = null, toolDrag = null, keyDrag = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // From this width the side and front views sit next to each other.
  const wide = matchMedia('(min-width: 1024px)');
  const U = (ja, en) => state.lang === 'ja' ? ja : en;
  const save = (name) => { try { localStorage.setItem('pin-tumbler-' + name, state[name]); } catch (_) {} };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const on = (id, event, fn) => $(id).addEventListener(event, fn);
  const button = (id, ja, en, cls = '') => `<button type="button" id="${id}" class="${cls}">${U(ja, en)}</button>`;
  const pinButtons = (prefix, chosen) => `<div class="pin-buttons" aria-label="${U('ピン番号', 'Pin number')}">${[0,1,2,3,4].map(i => `<button type="button" id="${prefix}-${i}" aria-pressed="${chosen === i}" aria-label="${U('ピン', 'Pin')} ${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const svg = (id, cls = '') => `<svg id="${id}" class="${cls}" role="img"></svg>`;
  const setText = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  const pinNames = (indexes) => {
    const numbers = indexes.map(i => i + 1);
    if (state.lang === 'ja') return numbers.map(v => v + '番').join(numbers.length > 2 ? '、' : 'と');
    if (numbers.length === 1) return 'pin ' + numbers[0];
    if (numbers.length === 2) return 'pins ' + numbers.join(' and ');
    return 'pins ' + numbers.slice(0, -1).join(', ') + ', and ' + numbers[numbers.length - 1];
  };

  function shell() {
    document.documentElement.lang = state.lang;
    document.title = 'Pin Tumbler Explorer — ' + U('鍵とピンの動きでわかる錠前の仕組み', 'Explore how keys, pins and a lock work together');
    document.querySelector('meta[name="description"]').content = U('鍵の挿入・回転とピックの動きを操作し、ピンタンブラー錠のシアライン、鍵山、テンションの関係を断面図で学べます。', 'Explore key insertion, plug rotation, and pick movement to understand the shear line, key cuts, and tension in a pin tumbler lock.');
    document.documentElement.dataset.theme = state.theme;
    $('app').innerHTML = `
      <header><div class="header-inner"><div class="header-copy"><h1>Pin Tumbler Explorer</h1><p class="subtitle">${U('鍵とピンの動きで<wbr>わかる錠前の仕組み', 'Explore how keys, pins and a lock work together')}</p></div><div class="header-actions">${button('language', state.lang === 'ja' ? 'EN' : 'JA', state.lang === 'ja' ? 'EN' : 'JA')}${button('theme', state.theme === 'dark' ? '☀' : '☾', state.theme === 'dark' ? '☀' : '☾', 'icon-button')}${button('help-open', '?', '?', 'icon-button')}</div></div></header>
      <main>
      <nav class="tabs" role="tablist" aria-label="${U('学習内容', 'Explore')}">${[['key','鍵挿入','Insert a key'],['tool','解錠ツール<wbr>挿入','Insert a tool'],['compare','鍵を<wbr>比べる','Compare keys'],['learn','座学','Learn']].map(([id,ja,en])=>`<button role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${state.tab===id}" tabindex="${state.tab===id?0:-1}">${U(ja,en)}</button>`).join('')}</nav>
      <section id="panel-key" class="panel" role="tabpanel" aria-labelledby="tab-key">
        <div class="card flow">
          <p class="guide">${U('合う鍵を入れると、なぜ錠前は開くのでしょうか。図の鍵を右へ動かして、ピンの動きを見てください。', 'Why does a lock open with the right key? Move the key in the diagram to the right and watch the pins.')}</p>
          <div class="key-grid" role="group" aria-label="${U('試す鍵', 'Key to try')}">${Object.keys(presets).map(name=>`<button type="button" id="key-${name}" class="key-choice" aria-pressed="${state.preset===name}"><span class="key-choice-top">${svg('key-shape-'+name)}<span>${U('鍵','Key ')}${name}</span></span><small id="key-result-${name}"></small></button>`).join('')}</div>
          <div id="stage" class="stage" data-view="${state.view}">
            <button type="button" id="view-toggle" class="view-toggle" role="switch" aria-checked="${state.view==='front'}" aria-label="${U('正面から見る', 'Front view')}"><span class="view-toggle-track"><span data-view="side">${U('横から', 'Side')}</span><span data-view="front">${U('正面から', 'Front')}</span></span></button>
            ${svg('side','stage-side')}${svg('front','stage-front')}
          </div>
          <div id="key-status" class="status status-fixed" role="status"><strong id="alignment"></strong><p id="reason"></p><p id="aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="aha-text"></span></p></div>
          <div class="actions">${button('key-action','鍵を入れる','Insert key')}${button('turn-action','内筒を回す','Turn the plug')}</div>
          <p id="key-why" class="why"></p>
          <details id="key-slow"${state.open.slow?' open':''}><summary>${U('ゆっくり動かす', 'Move it slowly')}</summary><div class="fold">
            <div class="progress-control"><label class="progress-label" for="insertion"><span>${U('鍵の位置','Key position')}</span><output id="insertion-value">0%</output></label><input id="insertion" type="range" min="0" max="1000" step="1" value="0"></div>
            <div class="speed-row"><label for="speed">${U('動きの速さ','Speed')}</label><select id="speed"><option value="normal">${U('ふつう（奥まで4秒）','Normal (4 seconds)')}</option><option value="slow">${U('ゆっくり（奥まで8秒）','Slow (8 seconds)')}</option></select>${button('reset','最初に戻す','Start over')}</div>
          </div></details>
          <details id="key-edit"${state.open.edit?' open':''}><summary>${U('自分で鍵を作る', 'Make your own key')}</summary><div class="fold">
            <p class="small">${U('数字が大きいほど、その鍵山は高くなります。番号は、鍵を入れる側から順に1番〜5番です。数字を変えると、鍵は錠前の外に戻ります。', 'A larger number makes that cut higher. The cuts are numbered 1 to 5 from the side where the key goes in. Changing a number moves the key back outside the lock.')}</p>
            <div class="edit-grid">${state.key.map((v,i)=>`<label>${U(`${i+1}番`,`Cut ${i+1}`)}<input id="cut-${i}" type="number" min="1" max="5" step="1" value="${v}" inputmode="numeric"></label>`).join('')}</div>
            <p class="small">${U('この模型の鍵は、5×5×5×5×5＝3125通りあります。この錠前に合うのは、そのうち1本だけです。', 'This model has 5×5×5×5×5 = 3,125 possible keys. Only one of them fits this lock.')}</p>
          </div></details>
          <div class="legend"><span class="upper">${U('青：上ピン','Blue: driver pin')}</span><span class="lower">${U('橙：下ピン','Orange: key pin')}</span><span class="key">${U('金：鍵','Gold: key')}</span><span class="shear">${U('紫の点線：シアライン','Purple dashes: shear line')}</span><span class="aligned-mark">${U('緑の丸：そろったピン','Green circle: lined-up pin')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めているピン','Red-brown ×: pin stopping the plug')}</span></div>
          <p class="small">${U('図の下の番号を押すと、そのピンを正面から見た図になります。ピンの長さは変わりません。上下に動くだけです。', 'Select a number under the diagram to see that pin from the front. The pins never change length. They only move up and down.')}</p>
        </div>
      </section>
      <section id="panel-tool" class="panel" role="tabpanel" aria-labelledby="tab-tool">
        <div class="card"><p class="guide">${U('鍵がなくても開けられるのは、なぜでしょうか。回す力をかけながら、細い棒（ピック）でピンを1本ずつ押し上げて確かめます。', 'Why can a lock be opened without its key? Apply turning force and push the pins up one at a time with a thin rod (a pick) to find out.')}</p><h2>${U('1. 回す力と穴のずれを比べる','1. Compare turning force and hole offsets')}</h2>
          <p>${U('ピックだけなら、下げるとピンは戻ります。テンションは内筒を回そうとする力です。かけると、穴の縁に先に当たったピンが回転を止めます。','With a pick alone, pins drop when the pick is lowered. Tension is a force that tries to turn the plug. A pin contacting a hole edge first blocks that movement.')}</p>
          <div class="tension-controls"><label class="tension-switch" for="tool-tension"><input type="checkbox" role="switch" id="tool-tension"><span class="switch-track" aria-hidden="true"></span><span>${U('回す力（テンション）をかける','Apply turning force (tension)')}</span></label>
            <div class="tool-settings"><label for="tool-direction">${U('入口から見た回す方向','Direction viewed from the entrance')}<select id="tool-direction"><option value="cw">${U('時計回り','Clockwise')}</option><option value="ccw">${U('反時計回り','Counterclockwise')}</option></select></label>
            <label for="tool-layout">${U('穴のずれ方','Hole offsets')}<select id="tool-layout"><option value="a">${U('配置A','Layout A')}</option><option value="b">${U('配置B','Layout B')}</option></select></label></div>
          </div>
          <p class="small">${U('方向・配置を変えると保持を解除し、ピックを下げます。','Changing direction or layout clears the held pins and lowers the pick.')}</p>
          <div class="card-head"><h3>${U('上から見る：穴とピンの位置','Top view: holes and pins')}</h3>${button('tool-fit','図を拡大','Enlarge diagrams')}</div>
          <div class="diagram-wrap" tabindex="0" aria-label="${U('上面図。拡大時は左右にスクロールできます','Top diagram. Scroll horizontally when enlarged')}">${svg('tool-top','top-svg')}</div>
          <p class="scroll-note">${U('図の中を左右へスクロールできます。「図全体を表示」で縮小できます。','Scroll inside the diagrams. Select Fit diagrams to see the whole view.')}</p>
          <p class="small">${U('シアライン付近を平面に展開した模式図です。穴の中心のずれと内筒の動きを拡大しています。実物では穴径・ピン径・摩擦なども順番に影響します。','A flattened model near the shear line. Hole offsets and plug movement are exaggerated. In real locks, hole and pin diameters and friction also affect the order.')}</p>
          <p id="tension-status" class="status" role="status"></p><ol id="tool-pin-summary" class="tool-pin-summary"></ol>
        </div>
        <div class="card"><h2>${U('2. ピックで押して、下げる','2. Raise and lower the pick')}</h2><p>${U('ピックを左右にドラッグして位置を合わせ、上へドラッグすると持ち上がります。番号を押して先端をそのピンの下へ合わせることもできます。','Drag the pick sideways to position it, then upward to lift. You can also select a number to place its tip beneath that pin.')}</p>
          <h3>${U('押すピンを選ぶ','Choose a pin to lift')}</h3>${pinButtons('tool-pin',state.toolSelected)}
          <div class="controls">${button('tool-play','ツールを挿入','Insert tool','primary')}${button('tool-withdraw','ツールを抜く','Withdraw tool')}${button('tool-reset','最初へ','Reset')}</div>
          <div class="progress-control"><label class="progress-label" for="tool-insertion"><span>${U('ツールの挿入量','Tool insertion')}</span><output id="tool-insertion-value">0%</output></label><input id="tool-insertion" type="range" min="0" max="1000" value="0"></div>
          <div class="diagram-wrap" tabindex="0" aria-label="${U('側面図。拡大時は左右にスクロールできます','Side diagram. Scroll horizontally when enlarged')}">${svg('tool-side','side-svg')}</div>
          <p id="tool-drag-hint" class="small">${U('横へ移すとピックはいったん下がり、近くのピンに先端が合います。ドラッグを離すとピックが下がります。左右の位置と、テンションで保持した上ピンはそのままです。','Moving sideways lowers the pick and snaps its tip near a pin. Releasing the drag lowers the pick. Its horizontal position and any driver pins held by tension stay in place.')}</p>
          <label class="progress-label" for="tool-lift"><span>${U('持ち上げる量','Lift amount')}</span><output id="tool-lift-value">0</output></label><input id="tool-lift" type="range" min="0" max="5" step="0.05" value="0">
          <div class="controls">${button('tool-release','ピックを下げる','Lower the pick')}</div><p id="tool-status" class="status" role="status"></p>
        </div>
        <div class="card"><h2>${U('3. 正面で保持と回転を見る','3. See holding and rotation from the front')}</h2>
          <div class="view-grid"><div class="front-wrap">${svg('tool-front','front-svg')}</div><div class="explanation"><p>${U('上ピンが保持されると、下ピンとの間に隙間ができます。上げすぎて下ピンが境界をまたぐと、回転を止める状態になります。','A gap can open between a held driver pin and its key pin. Lifting too far can trap the key pin across the shear line and block rotation.')}</p>
          <div class="controls">${button('tool-turn','内筒を回す','Turn the plug','primary')}${button('tool-return','回転を戻す','Return the plug')}</div>
          <p class="small">${U('5本の上ピンを保持すると回せます。回転操作ではピックを下げ、戻すとテンションを解除します。','The plug can turn once all five driver pins are held. Turning lowers the pick; returning releases tension.')}</p></div></div>
          <p class="small tool-warning">${U('中心ずれだけに要因を絞った教材です。力の強さ、実物の摩擦、特殊なピンは再現しません。','This teaching model isolates hole-center offsets. It does not reproduce force magnitude, real friction or security pins.')}</p>
        </div>
      </section>
      <section id="panel-compare" class="panel" role="tabpanel" aria-labelledby="tab-compare"><div class="card"><p class="guide">${U('鍵山を1か所だけ変えると、何が起こるでしょうか。合う鍵と並べて見比べます。', 'What happens if you change just one cut? Compare it side by side with the matching key.')}</p><h2>${U('1か所の違いを見比べる','Compare one changed cut')}</h2><p>${U('選んだ位置の接触面を高く・低くして、どちらのピンが回転を止めるか確認します。変更できる刻みは1か所です。','Raise or lower one cut to see which pin blocks rotation. Only one cut is changed at a time.')}</p>${pinButtons('compare-pin',state.compareSelected)}<div class="controls">${button('cut-lower','接触面を低くする','Lower the cut')}${button('cut-higher','接触面を高くする','Raise the cut')}${button('cut-correct','合う鍵に戻す','Restore matching key')}</div><p class="small" id="compare-shear-note">${U('シアラインは内筒と外筒の境界です。合う鍵では上下ピンの境目がこの線に揃い、違う鍵では境目がずれます。','The shear line is the boundary between the plug and housing. A matching key aligns the pin junction with this line; a wrong key leaves it above or below.')}</p><div class="compare-grid"><div><h3>${U('合う鍵','Matching key')}</h3><div class="front-wrap">${svg('compare-correct')}</div></div><div><h3>${U('変更した鍵','Edited key')}</h3><div class="front-wrap">${svg('compare-edited')}</div></div></div><p id="compare-status" class="status" role="status"></p>${button('transfer','この鍵を挿入する','Try inserting this key','primary')}<p class="small">${U('鍵挿入タブへ移り、鍵が外にある状態から始めます。','Opens Insert a key, with the key outside the lock.')}</p></div></section>
      <section id="panel-learn" class="panel" role="tabpanel" aria-labelledby="tab-learn"><h2>${U('図で学ぶ錠前の仕組み','Learn the mechanism through diagrams')}</h2>${globalThis.PinContent.learning(state.lang)}</section>
      <p class="small">${U('5組のピンを持つ架空の錠前です。寸法は実在の製品のものではありません。ピンの当たり方と内筒の回り方は、簡単にして描いています。','A fictional five-pin lock. Its dimensions do not come from any real product. How the pins touch and how the plug turns are drawn in a simplified way.')}</p>
      </main><footer><p>© 2026 IPUSIRON</p><div class="footer-links"><a href="https://hackinglab.online/" target="_blank" rel="noopener noreferrer">${U('ハッキング・ラボ・オンライン','Hacking Lab Online')}</a><span class="footer-separator" aria-hidden="true"></span><a href="https://github.com/ipusiron/pin-tumbler-explorer" target="_blank" rel="noopener noreferrer">GitHub</a></div></footer>
      <dialog id="help" aria-labelledby="help-title"><div class="dialog-head"><h2 id="help-title">${U('使い方','Help')}</h2><button id="help-close" type="button" class="icon-button" aria-label="${U('ヘルプを閉じる','Close help')}">×</button></div>${globalThis.PinContent.help(state.lang)}</dialog>`;
    $('theme').setAttribute('aria-label', U(state.theme==='dark'?'ライトモードに切り替える':'ダークモードに切り替える',state.theme==='dark'?'Switch to light mode':'Switch to dark mode'));
    $('help-open').setAttribute('aria-label', U('ヘルプを開く','Open help'));
    $('language').setAttribute('aria-label',state.lang==='ja'?'Switch to English':'日本語に切り替える');
    $('speed').value = state.speed;
    for (const name of Object.keys(presets)) D.renderKey($('key-shape-'+name),presets[name]);
    bind(); render();if(state.tab==='tool')focusToolDiagrams();
    document.querySelectorAll('.theory-svg').forEach(el=>D.renderLearning(el,el.dataset.example,state.lang));
  }

  function pause() { finishToolDrag(true);finishKeyDrag();cancelAnimationFrame(raf); raf=0; last=null; state.playing=false; }
  function start(phase) {
    pause(); state.phase=phase; state.playing=true;
    if (reducedMotion.matches) { advance(100000); render(); return; }
    render(); raf=requestAnimationFrame(tick);
  }
  function tick(time) {
    if (!state.playing) return;
    const dt=last===null?0:Math.min(time-last,80); last=time;
    advance(dt); render();
    if(state.playing) raf=requestAnimationFrame(tick); else last=null;
  }
  function advance(dt) {
    const duration=state.speed==='slow'?8000:4000, turnDuration=state.speed==='slow'?2200:1100;
    if(state.phase==='insert') {
      state.insertion=clamp(state.insertion+dt/duration,0,1);
      if(state.insertion===1) { pause();state.phase='inserted';markTried(); }
    } else if(state.phase==='withdraw') {
      state.insertion=clamp(state.insertion-dt/duration,0,1);
      if(state.insertion===0){pause();state.phase='insert';}
    } else if(state.phase==='rotate') {
      state.angle=clamp(state.angle+35*dt/turnDuration,0,35);
      if(state.angle===35) pause();
    } else if(state.phase==='return') {
      state.angle=clamp(state.angle-35*dt/turnDuration,0,35);
      if(state.angle===0){pause();state.phase='ready';state.view='side';}
    } else if(state.phase==='toolInsert'||state.phase==='toolWithdraw') {
      const inserting=state.phase==='toolInsert';
      state.toolInserted=clamp(state.toolInserted+(inserting?1:-1)*dt/2400,0,1);
      contactTool();
      if(state.toolInserted===(inserting?1:0)){pause();state.phase=inserting?'toolReady':'toolInsert';state.toolPhase=state.phase;}
    } else if(state.phase==='toolRotate') {
      state.toolAngle=clamp(state.toolAngle+35*dt/turnDuration,0,35);
      if(state.toolAngle===35)pause();
    } else if(state.phase==='toolReturn') {
      state.toolAngle=clamp(state.toolAngle-35*dt/turnDuration,0,35);
      if(state.toolAngle===0){pause();state.toolMechanism=C.updateTool(state.toolMechanism,{type:'configure',tension:false});state.phase='toolReady';state.toolPhase=state.phase;}
    }
    if(reducedMotion.matches&&state.playing) advance(dt);
  }
  function resetKey() { pause();state.insertion=0;state.angle=0;state.phase='insert';state.view='side'; }
  // A preset counts as tried once it has reached the back of the lock.
  function markTried() { if(state.insertion===1&&Object.hasOwn(state.tried,state.preset))state.tried[state.preset]=true; }
  function canMoveKey() {
    return state.angle===0&&!(state.playing&&['rotate','return'].includes(state.phase));
  }
  function finishKeyDrag() {
    if(!keyDrag)return;
    const drag=keyDrag;keyDrag=null;
    drag.svg.classList.remove('is-dragging');
    if(drag.svg.hasPointerCapture(drag.pointerId))drag.svg.releasePointerCapture(drag.pointerId);
  }
  function setKeyInsertion(value) {
    state.insertion=clamp(Math.round(value*1000)/1000,0,1);
    state.phase=state.insertion===1?'inserted':'insert';
    markTried();
  }
  function selectPin(index) {
    if(!Number.isInteger(index)||index<0||index>=C.POSITIONS.length)return;
    state.selected=index;
    if(!wide.matches){state.view='front';state.frontSeen=true;}
    render();
    if(state.view==='front'&&!wide.matches)$('view-toggle').focus({preventScroll:true});
  }
  function bindKeyDiagram() {
    const svg=$('side');
    svg.setAttribute('tabindex','-1');
    svg.addEventListener('click',event=>{
      const target=event.target.closest('[data-pin-select]');
      if(target)selectPin(Number(target.dataset.pinSelect));
    });
    svg.addEventListener('keydown',event=>{
      const pin=event.target.closest('[data-pin-select]');
      if(pin){
        if(event.key==='Enter'||event.key===' '){event.preventDefault();selectPin(Number(pin.dataset.pinSelect));}
        return;
      }
      if(!event.target.closest('[data-key-drag]')||!canMoveKey())return;
      // The key works as a slider: 5% per arrow key, Home and End for the ends.
      const twentieths=state.insertion*20;
      const value=event.key==='ArrowRight'?(Math.floor(twentieths+1e-7)+1)/20:
        event.key==='ArrowLeft'?(Math.ceil(twentieths-1e-7)-1)/20:
        event.key==='Home'?0:event.key==='End'?1:null;
      if(value===null)return;
      event.preventDefault();pause();setKeyInsertion(value);render();
    });
    svg.addEventListener('touchstart',event=>{
      if(event.cancelable&&canMoveKey()&&event.target.closest('[data-key-drag]'))event.preventDefault();
    },{passive:false});
    svg.addEventListener('pointerdown',event=>{
      if(keyDrag||!canMoveKey()||event.button!==0||event.isPrimary===false||!event.target.closest('[data-key-drag]'))return;
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();pause();
      setKeyInsertion(state.insertion);
      keyDrag={svg,pointerId:event.pointerId,startX:point.x,startInsertion:state.insertion};
      svg.setPointerCapture(event.pointerId);svg.focus({preventScroll:true});render();
    });
    svg.addEventListener('pointermove',event=>{
      const drag=keyDrag;if(!drag||drag.pointerId!==event.pointerId)return;
      if(!canMoveKey()){finishKeyDrag();render();return;}
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();
      // The keyway constrains height: only the pointer's horizontal displacement
      // changes insertion. SVG coordinates also handle fit/zoom and scrolling.
      const travel=C.TIP*Number(svg.dataset.keyScaleX);
      if(!Number.isFinite(travel)||travel<=0)return;
      setKeyInsertion(drag.startInsertion+(point.x-drag.startX)/travel);
      render();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,event=>{
      if(keyDrag&&keyDrag.pointerId===event.pointerId){finishKeyDrag();render();}
    });
  }
  function contactTool() {
    state.toolMechanism=C.updateTool(state.toolMechanism,{type:'contact',selected:state.toolSelected,inserted:state.toolInserted,lift:state.toolLift});
  }
  function finishToolDrag(lower) {
    if(!toolDrag)return;
    const drag=toolDrag;toolDrag=null;
    drag.svg.classList.remove('is-dragging');
    // Clear the gesture before releasing capture so lostpointercapture cannot
    // process the same gesture a second time.
    if(drag.svg.hasPointerCapture(drag.pointerId))drag.svg.releasePointerCapture(drag.pointerId);
    if(lower){state.toolLift=0;contactTool();}
  }
  function toolPoint(svg,event) {
    const matrix=svg.getScreenCTM();
    return matrix?new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()):null;
  }
  function selectToolPin(index) {
    if(state.toolAngle>0||!Number.isInteger(index)||index<0||index>=C.POSITIONS.length)return;
    pause();state.toolLift=0;state.toolSelected=index;state.toolInserted=1;
    state.phase='toolReady';state.toolPhase=state.phase;contactTool();render();focusToolDiagrams();
  }
  function bindToolDiagram() {
    const svg=$('tool-side');
    svg.setAttribute('tabindex','-1');
    svg.setAttribute('aria-describedby','tool-drag-hint');
    // Some mobile browsers still pan over SVG hit paths with touch-action:none.
    // Reserve only a touch that starts on the pick; the diagram background scrolls.
    svg.addEventListener('touchstart',event=>{
      if(event.cancelable&&state.toolAngle===0&&event.target.closest('[data-tool-drag]'))event.preventDefault();
    },{passive:false});
    svg.addEventListener('click',event=>{
      const target=event.target.closest('[data-tool-pin]');
      if(target)selectToolPin(Number(target.dataset.toolPin));
    });
    svg.addEventListener('keydown',event=>{
      const target=event.target.closest('[data-tool-pin]');
      if(target&&(event.key==='Enter'||event.key===' ')){
        event.preventDefault();selectToolPin(Number(target.dataset.toolPin));
      }
    });
    svg.addEventListener('pointerdown',event=>{
      if(toolDrag||state.toolAngle>0||event.button!==0||event.isPrimary===false||!event.target.closest('[data-tool-drag]'))return;
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();pause();
      state.phase=state.toolInserted===1?'toolReady':'toolInsert';state.toolPhase=state.phase;
      toolDrag={svg,pointerId:event.pointerId,startPoint:point,
        startX:-12+(C.POSITIONS[state.toolSelected]+12)*state.toolInserted,
        snapped:state.toolInserted===1?state.toolSelected:null,
        liftY:point.y,liftStart:state.toolLift};
      svg.setPointerCapture(event.pointerId);svg.focus({preventScroll:true});renderTool();
    });
    svg.addEventListener('pointermove',event=>{
      const drag=toolDrag;if(!drag||drag.pointerId!==event.pointerId)return;
      if(state.toolAngle>0){finishToolDrag(true);renderTool();return;}
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();
      const sx=Number(svg.dataset.toolScaleX),sy=Number(svg.dataset.toolScaleY);
      const x=clamp(drag.startX+(point.x-drag.startPoint.x)/sx,-12,C.POSITIONS[C.POSITIONS.length-1]);
      let nearest=0;
      for(let i=1;i<C.POSITIONS.length;i++)if(Math.abs(C.POSITIONS[i]-x)<Math.abs(C.POSITIONS[nearest]-x))nearest=i;
      // A slightly wider release band prevents small sideways hand movements
      // from dropping a pin while the user is moving the pick upward.
      const snapped=drag.snapped!==null&&Math.abs(C.POSITIONS[drag.snapped]-x)<=6?drag.snapped:
        Math.abs(C.POSITIONS[nearest]-x)<=4?nearest:null;
      if(snapped!==drag.snapped){drag.liftY=point.y;drag.liftStart=0;}
      if(snapped===null){
        state.toolSelected=C.POSITIONS.findIndex(position=>position>=x);
        state.toolInserted=(x+12)/(C.POSITIONS[state.toolSelected]+12);state.toolLift=0;
      }else{
        state.toolSelected=snapped;state.toolInserted=1;
        const height=clamp(drag.liftStart+(drag.liftY-point.y)/sy,0,5),whole=Math.round(height);
        // All integer teaching heights get the same assistance; this does not
        // inspect the correct key or the current binding pin.
        state.toolLift=Math.abs(height-whole)<=.15?whole:Math.round(height*20)/20;
      }
      drag.snapped=snapped;
      state.phase=state.toolInserted===1?'toolReady':'toolInsert';state.toolPhase=state.phase;
      contactTool();renderTool();
    });
    svg.addEventListener('pointerup',event=>{
      if(toolDrag&&toolDrag.pointerId===event.pointerId){finishToolDrag(true);renderTool();}
    });
    for(const type of ['pointercancel','lostpointercapture'])svg.addEventListener(type,event=>{
      if(toolDrag&&toolDrag.pointerId===event.pointerId){finishToolDrag(true);renderTool();}
    });
  }
  function configureTool(settings) {
    if(state.toolAngle>0)return;
    pause();state.toolLift=0;contactTool();
    state.toolMechanism=C.updateTool(state.toolMechanism,{type:'configure',...settings});
    state.phase=state.toolInserted===1?'toolReady':'toolInsert';state.toolPhase=state.phase;render();
  }
  function focusToolDiagrams() {
    // Scroll only within enlarged diagrams; preserve the page position.
    if(state.toolFit)return;
    for(const id of ['tool-top','tool-side']) {
      const diagram=$(id),wrap=diagram.parentElement;
      if(id==='tool-side'&&state.toolInserted<1){
        const pick=diagram.querySelector('[data-part="tool-assembly"]');
        if(pick){
          const tip=new DOMPoint(0,0).matrixTransform(pick.getScreenCTM()),w=wrap.getBoundingClientRect();
          wrap.scrollLeft+=tip.x-w.left-wrap.clientWidth/2;
          continue;
        }
      }
      const pin=diagram.querySelector(`[data-pin="${state.toolSelected+1}"]`);
      if(!pin)continue;
      const p=pin.getBoundingClientRect(),w=wrap.getBoundingClientRect();
      wrap.scrollLeft+=p.left+p.width/2-w.left-wrap.clientWidth/2;
    }
  }
  function selectKey(name,key) { resetKey();state.key=[...key];state.preset=name;render(); }
  // After a tab change, start reading from the top of the new panel. The tab
  // row is sticky, so only a page scrolled past the header needs to move.
  function showPanelTop() {
    const top=document.querySelector('header').offsetHeight;
    if(window.scrollY>top)window.scrollTo(0,top);
  }
  function switchTab(tab,focus=false) {
    pause();
    if(state.tab==='key')state.keyPhase=state.phase;
    if(state.tab==='tool')state.toolPhase=state.phase;
    state.tab=tab;
    if(tab==='key')state.phase=state.keyPhase;
    if(tab==='tool')state.phase=state.toolPhase;
    render();showPanelTop();if(tab==='tool')focusToolDiagrams();if(focus)$('tab-'+tab).focus({preventScroll:true});
  }
  function fullInsertion() { if(!canMoveKey())return;pause();setKeyInsertion(state.insertion);render(); }
  function keyDirection() {
    // Which way the left button moves the key when it is not moving.
    return state.insertion===1||(state.phase==='withdraw'&&state.insertion>0)?'withdraw':'insert';
  }
  function moveKey() {
    if(!canMoveKey())return;
    if(state.playing){pause();render();return;}
    state.view='side';start(keyDirection());
  }
  function turnPlug() {
    if(state.playing){if(['rotate','return'].includes(state.phase)){pause();render();}return;}
    if(state.insertion!==1||!C.sample(state.key,state.insertion).canTurn)return;
    const back=state.angle===35||(state.angle>0&&state.phase==='return');
    // The rotation is only visible from the front.
    state.view='front';state.frontSeen=true;start(back?'return':'rotate');
  }
  function bind() {
    on('language','click',()=>{pause();state.lang=state.lang==='ja'?'en':'ja';save('lang');shell();$('language').focus();});
    on('theme','click',()=>{if(toolDrag){finishToolDrag(true);renderTool();}if(keyDrag){finishKeyDrag();render();}state.theme=state.theme==='light'?'dark':'light';save('theme');document.documentElement.dataset.theme=state.theme;$('theme').textContent=state.theme==='dark'?'☀':'☾';$('theme').setAttribute('aria-label',U(state.theme==='dark'?'ライトモードに切り替える':'ダークモードに切り替える',state.theme==='dark'?'Switch to light mode':'Switch to dark mode'));});
    on('help-open','click',()=>{pause();render();$('help').showModal();$('help-close').focus();});
    on('help-close','click',()=>$('help').close());on('help','close',()=>$('help-open').focus());
    const tabs=['key','tool','compare','learn'];
    tabs.forEach((tab,i)=>{on('tab-'+tab,'click',()=>switchTab(tab));on('tab-'+tab,'keydown',e=>{let target;if(e.key==='ArrowRight')target=tabs[(i+1)%tabs.length];if(e.key==='ArrowLeft')target=tabs[(i+tabs.length-1)%tabs.length];if(e.key==='Home')target=tabs[0];if(e.key==='End')target=tabs[tabs.length-1];if(target){e.preventDefault();switchTab(target,true);}});});
    Object.keys(presets).forEach(name=>on('key-'+name,'click',()=>selectKey(name,presets[name])));
    for(let i=0;i<5;i++){
      on('cut-'+i,'focus',()=>{if(state.playing){pause();render();}});
      on('cut-'+i,'change',e=>{const value=Number(e.target.value);if(!Number.isInteger(value)||value<1||value>5){e.target.value=state.key[i];return;}const key=[...state.key];key[i]=value;selectKey('custom',key);});
      on('compare-pin-'+i,'click',()=>{state.compareSelected=i;render();});
      on('tool-pin-'+i,'click',()=>selectToolPin(i));
    }
    on('key-action','click',moveKey);
    on('turn-action','click',turnPlug);
    on('view-toggle','click',e=>{const part=e.target.closest('#view-toggle [data-view]');state.view=part?part.dataset.view:state.view==='side'?'front':'side';if(state.view==='front')state.frontSeen=true;render();});
    on('insertion','input',e=>{if(!canMoveKey())return;pause();setKeyInsertion(Number(e.target.value)/1000);render();});
    on('insertion','change',fullInsertion);
    on('reset','click',()=>{resetKey();render();});
    on('speed','change',e=>{state.speed=e.target.value;save('speed');});
    on('key-edit','toggle',e=>{state.open.edit=e.target.open;});
    on('key-slow','toggle',e=>{state.open.slow=e.target.open;});
    on('tool-play','click',()=>{if(state.playing){pause();render();return;}if(state.phase==='toolRotate'){if(C.sampleTool(state.toolMechanism).canTurn)start('toolRotate');return;}if(state.phase==='toolReturn'){start('toolReturn');return;}if(state.phase==='toolWithdraw'&&state.toolInserted>0)start('toolWithdraw');else if(state.toolInserted<1)start('toolInsert');});
    on('tool-withdraw','click',()=>{if(state.toolAngle>0)return;state.toolLift=0;contactTool();start('toolWithdraw');});
    on('tool-reset','click',()=>{pause();state.toolInserted=0;state.toolLift=0;state.toolAngle=0;state.phase='toolInsert';state.toolPhase=state.phase;state.toolMechanism=C.createToolState();contactTool();render();});
    on('tool-insertion','input',e=>{if(state.toolAngle>0)return;pause();state.phase='toolInsert';state.toolPhase='toolInsert';state.toolLift=0;state.toolInserted=Number(e.target.value)/1000;contactTool();render();});
    on('tool-lift','input',e=>{if(state.toolInserted===1&&state.toolAngle===0){finishToolDrag(true);state.toolLift=Number(e.target.value);contactTool();render();}});
    on('tool-release','click',()=>{finishToolDrag(false);state.toolLift=0;contactTool();render();});
    on('tool-tension','change',e=>configureTool({tension:e.target.checked}));
    on('tool-direction','change',e=>configureTool({direction:e.target.value}));
    on('tool-layout','change',e=>configureTool({layout:e.target.value}));
    on('tool-fit','click',()=>{finishToolDrag(true);state.toolFit=!state.toolFit;render();focusToolDiagrams();});
    on('tool-turn','click',()=>{if(!C.sampleTool(state.toolMechanism).canTurn||state.toolAngle>0)return;state.toolLift=0;contactTool();start('toolRotate');});
    on('tool-return','click',()=>{if(state.toolAngle>0)start('toolReturn');});
    bindKeyDiagram();bindToolDiagram();
    const editComparison=delta=>{const i=state.compareSelected,value=clamp(state.comparison[i]+delta,1,5);state.comparison=[...C.CORRECT];state.comparison[i]=value;render();};
    on('cut-lower','click',()=>editComparison(-1));on('cut-higher','click',()=>editComparison(1));on('cut-correct','click',()=>{state.comparison=[...C.CORRECT];render();});
    on('transfer','click',()=>{selectKey('custom',state.comparison);state.keyPhase='insert';switchTab('key',true);});
    document.querySelectorAll('[data-quiz]').forEach(el=>el.addEventListener('click',()=>{
      const q=Number(el.dataset.quiz), question=el.closest('fieldset');
      $('quiz-feedback-'+q).textContent=(el.dataset.answer===question.dataset.correct?U('正解です。','Correct. '):U('もう一度確認しましょう。','Take another look. '))+question.dataset.explanation;
    }));
  }

  function describe(model,pin) {
    if(pin.aligned)return U('上下ピンの境目がシアラインに揃っています。','The pin junction aligns with the shear line.');
    return U(`${pin.index}番は${pin.blocker==='upper'?'持ち上げ不足で上ピン':'持ち上げすぎで下ピン'}が境界をまたいでいます。`,`Pin ${pin.index}: ${pin.blocker==='upper'?'too low; the driver pin':'too high; the key pin'} crosses the boundary.`);
  }
  function keyResult(key) {
    const pins=C.sample(key,1).pins.filter(pin=>!pin.aligned);
    const low=pins.filter(pin=>pin.blocker==='upper').map(pin=>pin.index-1),high=pins.filter(pin=>pin.blocker==='lower').map(pin=>pin.index-1);
    if(!pins.length)return U('合う鍵','Fits');
    if(!high.length)return U(`${pinNames(low)}が低い`,`Low at ${pinNames(low)}`);
    if(!low.length)return U(`${pinNames(high)}が高い`,`High at ${pinNames(high)}`);
    return U('合わない鍵','Does not fit');
  }
  // Title, up to three sentences, and an optional "aha" note for the key tab.
  function keyStatus(model) {
    const title=U(`そろったピン：${model.alignedCount}/5本`,`Lined-up pins: ${model.alignedCount}/5`);
    if(state.angle===35)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('内筒が回りました。上ピンとバネは外筒に残っています。実物では、内筒の奥の部品が動いて扉が開きます。','The plug has turned. The driver pins and springs stay in the housing. In a real lock, a part behind the plug moves and the door opens.'),
      aha:U('いまは鍵を抜けません。下ピンの真上が外筒の壁になり、ピンが上へ動けないからです。','The key cannot come out now. The housing wall is right above each key pin, so the pins cannot move up.')};
    if(state.angle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('鍵と下ピンは、内筒と一緒に回ります。','The key and the key pins turn together with the plug.'),aha:''};
    if(state.insertion===0)return {tone:'',title,
      body:U('鍵がないとき、青い上ピン5本が紫の線（シアライン）をまたいでいます。この5本がかんぬきになり、内側の筒（内筒）は回りません。','With no key, five blue driver pins sit across the purple line (the shear line). These five act as bolts, so the inner cylinder (the plug) cannot turn.'),
      aha:U('鍵は何かを押し開けるのではありません。5本のかんぬきを同時にどかす道具です。','A key does not push anything open. It is a tool that moves all five bolts out of the way at once.')};
    if(state.insertion<1)return {tone:'',title,
      body:U('鍵のギザギザ（鍵山）に沿って、ピンが上下しています。','The pins rise and fall along the teeth of the key (its cuts).'),
      aha:U('1番のピンは、鍵が奥に着くまでに5つの鍵山をすべて通ります。','Pin 1 passes over all five cuts before the key reaches the back.')};
    const sum=i=>`${state.key[i]}+${C.LENGTHS[i]}`;
    if(model.allAligned){
      if(state.phase==='ready'){
        const rest=['A','C'].filter(name=>!state.tried[name]);
        return {tone:'',title,body:U('元の位置に戻りました。鍵を抜けます。','The plug is back where it started. You can pull the key out.'),
          aha:!rest.length?U('3本とも試しました。「鍵を比べる」のタブでは、鍵山を1か所ずつ変えて確かめられます。','You have tried all three keys. In the Compare keys tab, you can change one cut at a time and check.'):
            U(`次は${rest.map(name=>'鍵'+name).join('と')}を試してください。どのピンが内筒を止めるでしょうか。`,`Try ${rest.map(name=>'key '+name).join(' and ')} next. Which pin will stop the plug?`)};
      }
      return {tone:'',title,
        body:U('5本とも、上ピンと下ピンの切れ目がシアラインにそろいました。かんぬきがなくなったので、内筒を回せます。','On all five, the gap between the driver pin and the key pin now lines up with the shear line. No bolt is left, so the plug can turn.'),
        aha:U(`鍵山の高さと下ピンの長さを足すと、5か所とも10です（1番から順に${state.key.map((v,i)=>sum(i)).join('、')}）。鍵山が高い所ほど、下ピンは短くなっています。`,`Add each cut height to its key-pin length and you get 10 every time (from pin 1: ${state.key.map((v,i)=>sum(i)).join(', ')}). Where the cut is higher, the key pin is shorter.`)};
    }
    const wrong=model.pins.filter(pin=>!pin.aligned);
    const low=wrong.filter(pin=>pin.blocker==='upper').map(pin=>pin.index-1),high=wrong.filter(pin=>pin.blocker==='lower').map(pin=>pin.index-1);
    const count=model.alignedCount,many=list=>list.length>1;
    const where=list=>list.length===5?U('5か所とも','all five pins'):U(pinNames(list)+'の',pinNames(list));
    const still=count>1?U(`ほかの${count}本がそろっていても、内筒は回りません。`,`The plug cannot turn, even with the other ${count} lined up.`):U('内筒は回りません。','The plug cannot turn.');
    const body=!high.length?U(`${where(low)}鍵山が低く、上ピンを押し上げきれません。青い上ピンがシアラインをまたいだままなので、${still}`,`The key is too low at ${where(low)}, so the blue driver ${many(low)?'pins stay':'pin stays'} across the shear line. ${still}`):
      !low.length?U(`${where(high)}鍵山が高く、下ピンを押し上げすぎています。橙の下ピンがシアラインをまたいでいるので、${still}`,`The key is too high at ${where(high)}, so the orange key ${many(high)?'pins are':'pin is'} pushed across the shear line. ${still}`):
      U(`${pinNames(low)}の鍵山が低く、上ピンがシアラインをまたいだままです。${pinNames(high)}の鍵山は高く、下ピンがシアラインをまたいでいます。`,`The key is too low at ${pinNames(low)}, so the driver ${many(low)?'pins stay':'pin stays'} across the shear line. It is too high at ${pinNames(high)}, so the key ${many(high)?'pins are':'pin is'} pushed across it.`);
    const total=i=>state.key[i]+C.LENGTHS[i],each=wrong.map(pin=>pin.index-1);
    const aha=each.length>2?U('鍵山の高さと下ピンの長さを足して、ぴったり10になる所だけがそろいます。','A pin lines up only where cut height plus key-pin length is exactly 10.'):
      U(`鍵山の高さと下ピンの長さの合計は、${each.map(i=>`${i+1}番が${sum(i)}＝${total(i)}`).join('、')}です。ぴったり10のときだけそろいます。`,`Cut height plus key-pin length: ${each.map(i=>`pin ${i+1} is ${sum(i)}=${total(i)}`).join(', ')}. Only a total of exactly 10 lines up.`);
    return {tone:'warn',title,body,aha};
  }
  function render() {
    const model=C.sample(state.key,state.insertion), turning=state.angle>0, keyMovable=canMoveKey();
    const draw={key:state.key,insertion:state.insertion,angle:state.angle,selected:state.selected,lang:state.lang,keyInteractive:keyMovable,
      crop:!wide.matches,large:true,markSelected:wide.matches||state.frontSeen,showBlockers:state.insertion===1,hint:state.insertion===0&&keyMovable&&!state.playing};
    const panel=$('panel-key');
    panel.dataset.insertion=state.insertion;panel.dataset.angle=state.angle;panel.dataset.phase=state.phase;panel.dataset.playing=state.playing;panel.dataset.aligned=model.alignedCount;
    ['key','tool','compare','learn'].forEach(tab=>{$('panel-'+tab).hidden=tab!==state.tab;$('tab-'+tab).setAttribute('aria-selected',state.tab===tab);$('tab-'+tab).tabIndex=state.tab===tab?0:-1;});
    for(const name of Object.keys(presets)){
      $('key-'+name).setAttribute('aria-pressed',state.preset===name);$('key-'+name).disabled=!keyMovable;
      setText('key-result-'+name,state.tried[name]?keyResult(presets[name]):U('まだ試して​いません','Not tried yet'));
      $('key-'+name).dataset.tried=state.tried[name];
    }
    state.key.forEach((v,i)=>{$('cut-'+i).value=v;$('cut-'+i).disabled=!keyMovable;$('compare-pin-'+i).setAttribute('aria-pressed',state.compareSelected===i);$('tool-pin-'+i).setAttribute('aria-pressed',state.toolSelected===i);});
    $('insertion').value=Math.round(state.insertion*1000);$('insertion').disabled=!keyMovable;
    $('insertion-value').textContent=Math.round(state.insertion*100)+'%';
    $('speed').value=state.speed;
    const status=keyStatus(model);
    setText('alignment',status.title);setText('reason',status.body);setText('aha-text',status.aha);$('aha').hidden=!status.aha;
    $('key-status').classList.toggle('warn',status.tone==='warn');$('key-status').classList.toggle('open',status.tone==='open');
    // Two buttons carry the whole sequence. While something moves, the button
    // that started it becomes "Stop"; the next step is the filled button.
    const moving=state.playing&&['insert','withdraw'].includes(state.phase),rotating=state.playing&&['rotate','return'].includes(state.phase);
    const turnBack=state.angle===35||(turning&&state.phase==='return');
    setText('key-action',moving?U('止める','Stop'):keyDirection()==='withdraw'?U('鍵を抜く','Pull key out'):U('鍵を入れる','Insert key'));
    $('key-action').disabled=!keyMovable;
    setText('turn-action',rotating?U('止める','Stop'):turnBack?U('元に戻す','Turn back'):U('内筒を回す','Turn the plug'));
    $('turn-action').disabled=!model.canTurn||moving;
    const turnNext=turning||rotating||(model.canTurn&&state.phase!=='ready');
    $('turn-action').classList.toggle('primary',turnNext);$('key-action').classList.toggle('primary',!turnNext);
    setText('key-why',!keyMovable?(turnBack||state.angle===0?U('元に戻すと、鍵を抜けます。','Turn the plug back to pull the key out.'):U('最後まで回してから元に戻すと、鍵を抜けます。','Finish turning, then turn back to pull the key out.')):state.insertion<1?U('鍵を奥まで入れると回せます。','Insert the key all the way to turn the plug.'):!model.canTurn?U('ピンがそろっていないので回せません。','The pins are not lined up, so the plug cannot turn.'):'');
    $('stage').dataset.view=state.view;$('view-toggle').setAttribute('aria-checked',state.view==='front');
    $('side').classList.toggle('is-dragging',!!keyDrag);$('side').dataset.keyInteractive=keyMovable;
    if(state.tab==='key'){
      // Number circles are rebuilt on each draw; keep keyboard focus on them.
      const active=document.activeElement,focusedPin=$('side').contains(active)?active.closest('[data-pin-select]'):null;
      D.renderSide($('side'),draw);D.renderFront($('front'),draw);
      if(focusedPin&&(wide.matches||state.view==='side'))$('side').querySelector(`[data-pin-select="${focusedPin.dataset.pinSelect}"]`).focus({preventScroll:true});
    }
    if(state.tab==='compare'){
      const edited=C.sample(state.comparison,1),chosen=edited.pins[state.compareSelected];
      D.renderFront($('compare-correct'),{key:C.CORRECT,insertion:1,angle:0,selected:state.compareSelected,lang:state.lang});
      D.renderFront($('compare-edited'),{key:state.comparison,insertion:1,angle:0,selected:state.compareSelected,lang:state.lang});
      $('compare-status').textContent=U('全体の一致：','Total aligned: ')+edited.alignedCount+'/5 · '+describe(edited,chosen);
      $('cut-lower').disabled=state.comparison[state.compareSelected]<=1;$('cut-higher').disabled=state.comparison[state.compareSelected]>=5;
    }
    if(state.tab==='tool')renderTool();
  }
  function renderTool() {
    const model=C.sampleTool(state.toolMechanism),pins=model.pins,turning=state.toolAngle>0;
    const active=document.activeElement,focusedPin=$('tool-side').contains(active)?active.closest('[data-tool-pin]'):null;
    const focusedIndex=focusedPin?focusedPin.dataset.toolPin:null;
    const draw={key:C.CORRECT,insertion:0,angle:state.toolAngle*(model.direction==='ccw'?-1:1),selected:state.toolSelected,lang:state.lang,mode:'tool',toolPosition:C.POSITIONS[state.toolSelected]/C.TIP,toolInserted:state.toolInserted,toolLift:state.toolLift,pins,toolModel:model,tension:model.tension,direction:model.direction};
    D.renderSide($('tool-side'),draw);D.renderFront($('tool-front'),draw);D.renderTop($('tool-top'),draw);
    $('tool-side').classList.toggle('is-dragging',!!toolDrag);
    if(focusedIndex!==null&&!turning)$('tool-side').querySelector(`[data-tool-pin="${focusedIndex}"]`).focus({preventScroll:true});
    const panel=$('panel-tool');panel.dataset.tension=model.tension;panel.dataset.binding=model.bindingIndex===null?'':model.bindingIndex+1;panel.dataset.setCount=model.setCount;panel.dataset.angle=state.toolAngle;panel.dataset.playing=state.playing;panel.dataset.phase=state.phase;
    $('tool-tension').checked=model.tension;$('tool-direction').value=model.direction;$('tool-layout').value=state.toolMechanism.layout;
    ['tool-tension','tool-direction','tool-layout','tool-insertion'].forEach(id=>$(id).disabled=turning);
    for(let i=0;i<5;i++){$('tool-pin-'+i).disabled=turning;$('tool-pin-'+i).setAttribute('aria-pressed',state.toolSelected===i);}
    $('tool-side').classList.toggle('fit',state.toolFit);$('tool-top').classList.toggle('fit',state.toolFit);
    $('tool-fit').setAttribute('aria-pressed',state.toolFit);$('tool-fit').textContent=state.toolFit?U('図を拡大','Enlarge diagrams'):U('図全体を表示','Fit diagrams');
    $('tool-insertion').value=Math.round(state.toolInserted*1000);$('tool-insertion-value').textContent=Math.round(state.toolInserted*100)+'%';
    $('tool-lift').value=state.toolLift;$('tool-lift-value').textContent=state.toolLift.toFixed(2);$('tool-lift').disabled=state.toolInserted<1||state.playing||turning;
    $('tool-release').disabled=state.toolLift===0||state.playing||turning;
    const pausedTurn=!state.playing&&((state.phase==='toolRotate'&&state.toolAngle<35&&model.canTurn)||(state.phase==='toolReturn'&&turning));
    $('tool-play').textContent=state.playing?U('一時停止','Pause'):pausedTurn?U('回転を再開','Resume turn'):state.toolAngle===35?U('回転完了','Turn complete'):state.phase==='toolWithdraw'&&state.toolInserted>0?U('抜去を続ける','Resume withdrawal'):state.toolInserted===1?U('挿入完了','Inserted'):state.toolInserted>0?U('挿入を続ける','Resume insertion'):U('ツールを挿入','Insert tool');
    $('tool-play').disabled=!state.playing&&!pausedTurn&&(turning||(state.toolInserted===1&&state.phase!=='toolWithdraw'));
    $('tool-withdraw').disabled=state.toolInserted===0||state.playing||turning;
    $('tool-turn').disabled=!model.canTurn||state.playing||turning;$('tool-return').disabled=!turning||state.playing;
    const held=U(`保持された上ピン：${model.setCount}/5。 `,`Held driver pins: ${model.setCount}/5. `);
    $('tension-status').textContent=turning?held+U('内筒と下ピンが回り、上ピンは外筒側に残っています。','The plug and key pins turn; the driver pins stay in the housing.'):!model.tension?U('テンションなし：ピックを下げると上下のピンが戻ります。','No tension: both pins return when the pick is lowered.'):model.canTurn?held+U('回転を止めるピンがなくなりました。「内筒を回す」で確認できます。','No pin blocks rotation. Select Turn the plug to see it.'):held+(model.bindingIndex!==null?U(`${model.bindingIndex+1}番が穴の縁に当たり、回転を止めています。`, `Pin ${model.bindingIndex+1} contacts the hole edge and blocks rotation.`):U('境界をまたぐピンがあり、まだ回せません。','A pin still crosses the boundary and blocks rotation.'));
    $('tool-pin-summary').innerHTML=pins.map(p=>{
      const kind=p.overset?'overset':p.set?'held':p.binding?'binding':'free';
      const label=kind==='overset'?U('上げすぎ','Overset'):kind==='held'?U('保持','Held'):kind==='binding'?U('拘束','Binding'):U('自由','Free');
      return `<li data-pin="${p.index}" data-state="${kind}"><b>${p.index}</b><span>${label}</span></li>`;
    }).join('');
    const chosen=pins[state.toolSelected];
    $('tool-status').textContent=turning?U('回転中はピックの操作を止めています。正面図で現在の角度を確認できます。','Pick controls are locked during rotation. The front view shows the current angle.'):chosen.retainedOverset?U('上げすぎ：下ピンが境界をまたいで拘束されています。ピックを下げても残るため、テンションを解除して戻します。','Overset: the key pin is trapped across the boundary. Lowering the pick leaves it trapped; release tension to reset it.'):chosen.set?U('上ピンを保持しました。ピックを下げる・抜く・別のピンへ移る操作をしても、テンション中は上ピンが残ります。','The driver pin is held. It stays while tension is applied, even if you lower or withdraw the pick or select another pin.'):state.toolInserted<1?U('選んだピンの下まで、ピックを挿入してください。','Insert the pick beneath the selected pin.'):describe(null,chosen)+(model.tension?(chosen.binding?U(' このピンが現在、回転を止めています。',' This pin currently blocks rotation.'):U(' このピンはまだ拘束されていないため、離すと戻ります。',' This pin is not binding, so it returns when released.')):U(' テンションがないため、ピックを下げると戻ります。',' Without tension, it returns when the pick is lowered.'));
    $('tool-status').classList.toggle('warn',!!chosen.overset);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();render();}});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(toolDrag){event.preventDefault();finishToolDrag(true);renderTool();}if(keyDrag){event.preventDefault();finishKeyDrag();render();}}});
  window.addEventListener('blur',()=>{if(toolDrag){finishToolDrag(true);renderTool();}if(keyDrag){finishKeyDrag();render();}});
  reducedMotion.addEventListener('change',()=>{if(state.playing){pause();render();}});
  wide.addEventListener('change',()=>{finishKeyDrag();render();});
  shell();
})();
