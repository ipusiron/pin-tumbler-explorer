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
    fit: true
  };
  let raf = 0, last = null, toolDrag = null, keyDrag = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const U = (ja, en) => state.lang === 'ja' ? ja : en;
  const save = (name) => { try { localStorage.setItem('pin-tumbler-' + name, state[name]); } catch (_) {} };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const on = (id, event, fn) => $(id).addEventListener(event, fn);
  const button = (id, ja, en, cls = '') => `<button type="button" id="${id}" class="${cls}">${U(ja, en)}</button>`;
  const pinButtons = (prefix, chosen) => `<div class="pin-buttons" aria-label="${U('ピン番号', 'Pin number')}">${[0,1,2,3,4].map(i => `<button type="button" id="${prefix}-${i}" aria-pressed="${chosen === i}" aria-label="${U('ピン', 'Pin')} ${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const svg = (id, cls = '') => `<svg id="${id}" class="${cls}" role="img"></svg>`;

  function shell() {
    document.documentElement.lang = state.lang;
    document.title = 'Pin Tumbler Explorer — ' + U('鍵とピンの動きでわかる錠前の仕組み', 'Explore how keys, pins and a lock work together');
    document.querySelector('meta[name="description"]').content = U('鍵の挿入・回転とピックの動きを操作し、ピンタンブラー錠のシアライン、鍵山、テンションの関係を断面図で学べます。', 'Explore key insertion, plug rotation, and pick movement to understand the shear line, key cuts, and tension in a pin tumbler lock.');
    document.documentElement.dataset.theme = state.theme;
    $('app').innerHTML = `
      <header><div class="header-inner"><div class="header-copy"><h1>Pin Tumbler Explorer</h1><p class="subtitle">${U('鍵とピンの動きでわかる錠前の仕組み', 'Explore how keys, pins and a lock work together')}</p></div><div class="header-actions">${button('language', state.lang === 'ja' ? 'EN' : 'JA', state.lang === 'ja' ? 'EN' : 'JA')}${button('theme', state.theme === 'dark' ? '☀' : '☾', state.theme === 'dark' ? '☀' : '☾', 'icon-button')}${button('help-open', '?', '?', 'icon-button')}</div></div></header>
      <main><p class="intro">${U('鍵を差し込み、鍵山に沿ってピンが上下する様子を観察します。奥まで挿入して5組すべての境目がシアラインに揃ったら、「内筒を回す」で回転を確かめます。', 'Insert a key and watch the pins follow its profile. Once the key is fully inserted and all five pin junctions align, select Turn the plug to see it rotate.')}</p>
      <nav class="tabs" role="tablist" aria-label="${U('学習内容', 'Explore')}">${[['key','鍵挿入','Insert a key'],['tool','解錠ツール挿入','Insert a tool'],['compare','鍵を比べる','Compare keys'],['learn','座学','Learn']].map(([id,ja,en])=>`<button role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${state.tab===id}" tabindex="${state.tab===id?0:-1}">${U(ja,en)}</button>`).join('')}</nav>
      <section id="panel-key" class="panel" role="tabpanel" aria-labelledby="tab-key">
        <div class="card"><div class="card-head"><h2>${U('1. 鍵を選ぶ', '1. Choose a key')}</h2><span class="small">${U('この錠前に合うのは鍵Bです', 'Key B fits this lock')}</span></div>
          <div class="key-grid">${Object.keys(presets).map(name=>`<button type="button" id="key-${name}" class="key-choice" aria-pressed="${state.preset===name}">${svg('key-shape-'+name)}<span>${U('鍵','Key')} ${name}</span><small>${name==='B'?U('合う鍵','Matching key'):name==='A'?U('3番が低い','Lower at pin 3'):U('3番が高い','Higher at pin 3')}</small></button>`).join('')}</div>
          <details id="key-edit"><summary>${U('鍵山を変えて試す', 'Edit the key profile')}</summary><p class="small">${U('数字を小さくすると、その位置の残る高さが小さくなります。変更すると鍵を外へ戻します。入口から1〜5番です。', 'A smaller number makes the key surface lower at that position. Editing returns the key outside the lock. Pins are numbered 1–5 from the entrance.')}</p><div class="edit-grid">${state.key.map((v,i)=>`<label>${U('位置','Position')} ${i+1}<input id="cut-${i}" type="number" min="1" max="5" step="1" value="${v}" inputmode="numeric"></label>`).join('')}</div></details>
          <p id="key-feedback" class="feedback" aria-live="polite"></p>
        </div>
        <div class="card"><div class="card-head"><h2>${U('2. 真横から観察する', '2. Watch from the side')}</h2><span id="motion-label" class="small"></span></div>
          <div class="controls">${button('play','鍵を挿入','Insert key','primary')}${button('step','少し進める','Step forward')}${button('withdraw','鍵を抜く','Withdraw')}${button('reset','最初へ','Reset')}</div>
          <div class="progress-control"><label class="progress-label" for="insertion"><span>${U('挿入量','Insertion')}</span><output id="insertion-value">0%</output></label><input id="insertion" type="range" min="0" max="1000" step="1" value="0"></div>
          <div class="speed-row"><label for="speed">${U('再生速度','Playback speed')}</label><select id="speed"><option value="normal">${U('標準（挿入4秒）','Normal (4 sec)')}</option><option value="slow">${U('ゆっくり（挿入8秒）','Slow (8 sec)')}</option></select>${button('fit','図全体を表示','Fit diagram')}</div>
          <div id="side-wrap" class="diagram-wrap">${svg('side','side-svg')}</div>
          <p id="key-drag-hint" class="small">${U('図の鍵を左右にドラッグして挿入・抜去できます。キーウェイに沿うため上下には動かず、離した位置に留まります。回した後は、元の角度に戻してから抜きます。','Drag the key left or right to insert or withdraw it. The keyway keeps it at the same height, and it stays where you release it. Return the plug before withdrawing a turned key.')}</p>
          <p id="side-note" class="small"></p>
          <div class="legend"><span class="upper">${U('青：上ピン','Blue: driver pin')}</span><span class="lower">${U('橙：下ピン','Orange: key pin')}</span><span class="key">${U('金：鍵','Gold: key')}</span></div>
          <div class="result-with-front"><div id="key-status" class="status" role="status"><strong id="alignment"></strong><p id="reason"></p></div><div class="rotation-preview"><span class="small">${U('正面の回転','Front rotation')}</span><div class="front-wrap">${svg('front-preview')}</div></div></div>
          <ol id="pin-summary" class="pin-summary"></ol>
        </div>
        <div class="card"><div class="card-head"><h2>${U('3. 正面から回転を見る','3. See the rotation from the front')}</h2><span id="angle-label"></span></div><div class="view-grid"><div class="front-wrap">${svg('front','front-svg')}</div><div class="explanation"><p>${U('奥まで挿入して境目が揃っても、ボタンを押すまでは回りません。番号を選ぶと、その位置を入口側から見た断面に切り替わります。','The plug stays still after insertion until you press the turn button. Choose a number to view that pin chamber from the entrance.')}</p>${pinButtons('pin',state.selected)}<div class="controls">${button('turn','内筒を回す','Turn the plug','primary')}${button('return','回転を戻す','Return plug')}</div><p class="small">${U('内筒・鍵・下ピンが一緒に回ります。真横の図は回転前の位置を参考表示し、正面図は現在の角度を表示します。','The plug, key and key pins rotate together. The side view shows their positions before turning; the front view shows the current angle.')}</p></div></div></div>
      </section>
      <section id="panel-tool" class="panel" role="tabpanel" aria-labelledby="tab-tool">
        <div class="card"><h2>${U('1. 回す力と穴のずれを比べる','1. Compare turning force and hole offsets')}</h2>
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
      <section id="panel-compare" class="panel" role="tabpanel" aria-labelledby="tab-compare"><div class="card"><h2>${U('1か所の違いを見比べる','Compare one changed cut')}</h2><p>${U('選んだ位置の接触面を高く・低くして、どちらのピンが回転を止めるか確認します。変更できる刻みは1か所です。','Raise or lower one cut to see which pin blocks rotation. Only one cut is changed at a time.')}</p>${pinButtons('compare-pin',state.compareSelected)}<div class="controls">${button('cut-lower','接触面を低くする','Lower the cut')}${button('cut-higher','接触面を高くする','Raise the cut')}${button('cut-correct','合う鍵に戻す','Restore matching key')}</div><p class="small" id="compare-shear-note">${U('シアラインは内筒と外筒の境界です。合う鍵では上下ピンの境目がこの線に揃い、違う鍵では境目がずれます。','The shear line is the boundary between the plug and housing. A matching key aligns the pin junction with this line; a wrong key leaves it above or below.')}</p><div class="compare-grid"><div><h3>${U('合う鍵','Matching key')}</h3><div class="front-wrap">${svg('compare-correct')}</div></div><div><h3>${U('変更した鍵','Edited key')}</h3><div class="front-wrap">${svg('compare-edited')}</div></div></div><p id="compare-status" class="status" role="status"></p>${button('transfer','この鍵を挿入する','Try inserting this key','primary')}<p class="small">${U('鍵挿入タブへ移り、鍵が外にある状態から始めます。','Opens Insert a key, with the key outside the lock.')}</p></div></section>
      <section id="panel-learn" class="panel" role="tabpanel" aria-labelledby="tab-learn"><h2>${U('図で学ぶ錠前の仕組み','Learn the mechanism through diagrams')}</h2>${globalThis.PinContent.learning(state.lang)}</section>
      <p class="small">${U('5組のピンを持つ架空の錠前です。寸法は特定製品に対応せず、接触・回転を模式的に表示しています。','A fictional five-pin lock. Dimensions do not correspond to a specific product; contact and rotation are simplified.')}</p>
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
      if(state.insertion===1) { pause();state.phase='inserted'; }
    } else if(state.phase==='withdraw') {
      state.insertion=clamp(state.insertion-dt/duration,0,1);
      if(state.insertion===0){pause();state.phase='insert';}
    } else if(state.phase==='rotate') {
      state.angle=clamp(state.angle+35*dt/turnDuration,0,35);
      if(state.angle===35) pause();
    } else if(state.phase==='return') {
      state.angle=clamp(state.angle-35*dt/turnDuration,0,35);
      if(state.angle===0){pause();state.phase='ready';}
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
  function resetKey() { pause();state.insertion=0;state.angle=0;state.phase='insert'; }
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
  }
  function bindKeyDiagram() {
    const svg=$('side');
    svg.setAttribute('tabindex','-1');
    svg.setAttribute('aria-describedby','key-drag-hint');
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
  function selectKey(name,key) { resetKey();state.key=[...key];state.preset=name;render();$('key-feedback').textContent=U('鍵を外へ戻しました。鍵を右にドラッグするか、「鍵を挿入」で動きを確認できます。','Key returned outside. Drag it to the right or select Insert key.'); }
  function switchTab(tab,focus=false) {
    pause();
    if(state.tab==='key')state.keyPhase=state.phase;
    if(state.tab==='tool')state.toolPhase=state.phase;
    state.tab=tab;
    if(tab==='key')state.phase=state.keyPhase;
    if(tab==='tool')state.phase=state.toolPhase;
    render();if(tab==='tool')focusToolDiagrams();if(focus)$('tab-'+tab).focus();
  }
  function fullInsertion() { if(!canMoveKey())return;pause();setKeyInsertion(state.insertion);render(); }
  function play() {
    if(!canMoveKey())return;
    if(state.playing){pause();render();return;}
    if(state.phase==='withdraw'&&state.insertion>0){start('withdraw');return;}
    if(state.insertion<1)start('insert');
  }
  function turnKey() {
    if(state.playing){if(state.phase==='rotate'){pause();render();}return;}
    if(state.angle>=35||state.insertion!==1||!C.sample(state.key,state.insertion).canTurn)return;
    start('rotate');
  }
  function returnKey() {
    if(state.playing){if(state.phase==='return'){pause();render();}return;}
    if(state.angle>0)start('return');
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
      on('pin-'+i,'click',()=>{state.selected=i;render();});
      on('compare-pin-'+i,'click',()=>{state.compareSelected=i;render();});
      on('tool-pin-'+i,'click',()=>selectToolPin(i));
    }
    on('play','click',play);
    on('step','click',()=>{if(!canMoveKey())return;pause();const direction=state.phase==='withdraw'?-1:1;const value=clamp((direction>0?Math.floor(state.insertion*20+1e-7)+1:Math.ceil(state.insertion*20-1e-7)-1)/20,0,1);setKeyInsertion(value);if(direction<0)state.phase='withdraw';render();});
    on('insertion','input',e=>{if(!canMoveKey())return;pause();setKeyInsertion(Number(e.target.value)/1000);render();});
    on('insertion','change',fullInsertion);
    on('withdraw','click',()=>{if(canMoveKey())start('withdraw');});
    on('turn','click',turnKey);
    on('return','click',returnKey);
    on('reset','click',()=>{resetKey();render();});
    on('speed','change',e=>{state.speed=e.target.value;save('speed');});
    on('fit','click',()=>{finishKeyDrag();state.fit=!state.fit;render();});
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
    on('transfer','click',()=>{selectKey('custom',state.comparison);state.keyPhase='insert';switchTab('key',true);$('panel-key').scrollIntoView({block:'start'});});
    document.querySelectorAll('[data-quiz]').forEach(el=>el.addEventListener('click',()=>{
      const q=Number(el.dataset.quiz), question=el.closest('fieldset');
      $('quiz-feedback-'+q).textContent=(el.dataset.answer===question.dataset.correct?U('正解です。','Correct. '):U('もう一度確認しましょう。','Take another look. '))+question.dataset.explanation;
    }));
  }

  function describe(model,pin) {
    if(pin.aligned)return U('上下ピンの境目がシアラインに揃っています。','The pin junction aligns with the shear line.');
    return U(`${pin.index}番は${pin.blocker==='upper'?'持ち上げ不足で上ピン':'持ち上げすぎで下ピン'}が境界をまたいでいます。`,`Pin ${pin.index}: ${pin.blocker==='upper'?'too low; the driver pin':'too high; the key pin'} crosses the boundary.`);
  }
  function render() {
    if(state.insertion>0&&$('key-feedback').textContent)$('key-feedback').textContent='';
    const model=C.sample(state.key,state.insertion), turning=state.angle>0, keyMovable=canMoveKey();
    const draw={key:state.key,insertion:state.insertion,angle:state.angle,selected:state.selected,lang:state.lang,keyInteractive:keyMovable};
    $('panel-key').dataset.insertion=state.insertion;$('panel-key').dataset.angle=state.angle;$('panel-key').dataset.phase=state.phase;$('panel-key').dataset.playing=state.playing;
    ['key','tool','compare','learn'].forEach(tab=>{$('panel-'+tab).hidden=tab!==state.tab;$('tab-'+tab).setAttribute('aria-selected',state.tab===tab);$('tab-'+tab).tabIndex=state.tab===tab?0:-1;});
    for(const name of Object.keys(presets)){$('key-'+name).setAttribute('aria-pressed',state.preset===name);$('key-'+name).disabled=!keyMovable;}
    state.key.forEach((v,i)=>{$('cut-'+i).value=v;$('cut-'+i).disabled=!keyMovable;$('pin-'+i).setAttribute('aria-pressed',state.selected===i);$('compare-pin-'+i).setAttribute('aria-pressed',state.compareSelected===i);$('tool-pin-'+i).setAttribute('aria-pressed',state.toolSelected===i);});
    $('insertion').value=Math.round(state.insertion*1000);$('insertion').disabled=!keyMovable;
    $('insertion-value').textContent=Math.round(state.insertion*100)+'%';
    $('angle-label').textContent=U('回転 ','Rotation ')+state.angle.toFixed(0)+'°';
    $('speed').value=state.speed;
    const motionNames={insert:U('挿入','Inserting'),inserted:U('挿入完了','Inserted'),rotate:U('回転','Turning'),return:U('回転を戻す','Returning'),withdraw:U('抜去','Withdrawing'),ready:U('元の角度','Original angle')};
    $('motion-label').textContent=(motionNames[state.phase]||'')+(state.playing?U('中',''):U('・停止中',' · paused'));
    const inserting=state.playing&&['insert','withdraw'].includes(state.phase);
    $('play').textContent=inserting?U('一時停止','Pause'):state.phase==='withdraw'&&state.insertion>0?U('抜去を続ける','Resume withdrawal'):state.insertion===1?U('挿入完了','Inserted'):state.insertion===0?U('鍵を挿入','Insert key'):U('挿入を続ける','Resume insertion');
    $('play').disabled=!keyMovable||(!inserting&&state.insertion===1&&state.phase!=='withdraw');
    $('step').disabled=!keyMovable||state.insertion===1&&state.phase!=='withdraw';
    $('withdraw').disabled=state.insertion===0||!keyMovable||state.playing;
    $('turn').textContent=state.playing&&state.phase==='rotate'?U('回転を一時停止','Pause turning'):state.angle===35?U('回転完了','Turn complete'):state.angle>0?U('回転を続ける','Resume turning'):U('内筒を回す','Turn the plug');
    $('turn').disabled=!model.canTurn||state.angle===35||(state.playing&&state.phase!=='rotate');
    $('return').textContent=state.playing&&state.phase==='return'?U('戻す動きを一時停止','Pause returning'):state.phase==='return'&&state.angle>0?U('戻す動きを続ける','Resume returning'):U('回転を戻す','Return plug');
    $('return').disabled=!turning||(state.playing&&state.phase!=='return');
    $('alignment').textContent=U(turning?'回す前の一致：':'境目が一致：',turning?'Aligned before turning: ':'Aligned junctions: ')+model.alignedCount+'/5';
    let reason=state.insertion===0?U('鍵はまだ外にあります。鍵を右へドラッグするか「鍵を挿入」を押すと、先端から順にピンへ届きます。','The key is outside. Drag it right or select Insert key to reach each pin.'):state.insertion<1?U('鍵山の斜面をなぞるように下ピンが上下し、上ピンとバネが追従しています。','The key pins follow the sloping key surface; the driver pins and springs follow their motion.'):model.allAligned?U('5組の境目が揃い、回せる状態です。まだ回っていません。下の「内筒を回す」で回転させます。','All five junctions align, so the plug can turn. It has not turned yet. Select Turn the plug below.'):U('この鍵では回りません。','This key cannot turn the plug. ')+model.pins.filter(p=>!p.aligned).map(p=>describe(model,p)).join(' ');
    if(turning)reason=state.angle===35?U('内筒を回せました。青い上ピンとバネは外筒に残ります。「回転を戻す」のあと、鍵を抜けます。','The plug has turned. The blue driver pins and springs remain in the housing. Return the plug before withdrawing the key.'):U('内筒・鍵・下ピンが一緒に回転しています。下の正面図で動きを確認できます。','The plug, key and key pins are turning together. Watch the front view below.');
    if(state.phase==='ready'&&state.angle===0)reason=U('元の角度に戻りました。鍵を左へドラッグするか「鍵を抜く」で抜去できます。','The plug is back at its original angle. Drag the key left or select Withdraw.');
    $('reason').textContent=reason;$('key-status').classList.toggle('warn',state.insertion===1&&!model.allAligned);
    $('pin-summary').innerHTML=model.pins.map(p=>`<li class="${p.aligned?'aligned':''}"><b>${p.index}</b>${p.aligned?U('一致','Aligned'):p.blocker==='upper'?U('低い','Low'):U('高い','High')}</li>`).join('');
    $('side').classList.toggle('fit',state.fit);$('fit').setAttribute('aria-pressed',state.fit);$('fit').textContent=state.fit?U('図を拡大','Enlarge diagram'):U('図全体を表示','Fit diagram');
    $('side').classList.toggle('is-dragging',!!keyDrag);$('side').dataset.keyInteractive=keyMovable;
    $('side-note').textContent=turning?U('回転前のピン位置を参考表示しています。現在の回転は正面図に表示します。','Reference: pin positions before turning. The front view shows the current rotation.'):state.fit?U('図全体を表示中です。細部を見るときは「図を拡大」を押してください。','Showing the full diagram. Select Enlarge diagram for details.'):U('拡大表示中です。狭い画面では図の中を左右へスクロールできます。','Enlarged view. On narrow screens, scroll within the diagram.');
    if(state.tab==='key'){D.renderSide($('side'),draw);D.renderFront($('front'),draw);D.renderFront($('front-preview'),draw);}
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
  shell();
})();
