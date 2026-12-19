(function () {
  'use strict';
  const C = globalThis.PinCore, D = globalThis.PinDiagrams;
  const $ = (id) => document.getElementById(id);
  const presets = { A: [3, 5, 1, 4, 3], B: [3, 5, 2, 4, 3], C: [3, 5, 3, 4, 3] };
  // The tabs: id, name (Japanese, English), and the short name shown below
  // 360px wide (Japanese, English). The full name is always read aloud.
  const TABS = [['key','鍵で<wbr>開ける','Open with a&nbsp;key','鍵','Key'],['tool','道具で<wbr>開ける','Open with tools','道具','Tools'],['compare','鍵を<wbr>比べる','Compare keys','比べる','Compare'],['learn','座学','Learn','座学','Learn'],['quiz','確認問題','Quiz','問題','Quiz']];
  const read = (key, allowed, fallback) => {
    try { const value = localStorage.getItem('pin-tumbler-' + key); return allowed.includes(value) ? value : fallback; }
    catch (_) { return fallback; }
  };
  const state = {
    lang: ['ja', 'en'].includes(new URLSearchParams(location.search).get('lang')) ? new URLSearchParams(location.search).get('lang') : read('lang', ['ja', 'en'], 'ja'),
    theme: read('theme', ['light', 'dark'], matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    speed: read('speed', ['slow', 'normal', 'fast'], 'normal'), tab: 'key',
    key: [...presets.B], preset: 'B', insertion: 0, angle: 0, selected: 2,
    phase: 'insert', keyPhase: 'insert', playing: false, comparison: [...presets.B], compareSelected: 2,
    toolInserted: 0, toolSelected: 2, toolLift: 0, toolPhase: 'toolInsert',
    toolMechanism: C.createToolState(), toolAngle: 0, toolView: 'side',
    // What the pick tab last saw: the order in which driver pins stayed up,
    // the pin that stayed up most recently, and a one-off note for the status.
    toolOrder: [], toolLastSet: null, toolNote: '',
    // The tool tab uses either the pick or the pick gun. For the gun: the
    // strength, the last pull of the trigger and how far its movement has
    // got, and a one-off note for the status. None of this is saved.
    toolMode: 'pick', gunStrength: 'normal', gunShot: null, gunProgress: 1, gunNote: '',
    // The electric pick gun: whether the needle is shaking, and a one-off
    // note for the status. Its position uses toolInserted and toolLift.
    elecOn: false, elecNote: '',
    // The bump key: how far it is in (0 out, 1 resting in the lock, pushed
    // back a little by the springs), and a one-off note for the status.
    // bumpVariant: the key to compare (filed, thick ring, unfiled tip).
    bumpP: 0, bumpNote: '', bumpVariant: 'filed',
    // The pick only: the lock to pick (normal, or pin 2 with a spool or a
    // mushroom driver pin), the driver pins that dropped when the plug was
    // pushed back, and the pin that has just been caught at its waist.
    lockType: 'normal', toolDropped: [], toolLastCaught: null,
    // The pick only: whether the diagram and the status name the pin that
    // is pinched right now. Off at first; not saved.
    hint: false,
    view: 'side', frontSeen: false, tried: { A: false, B: false, C: false },
    open: { edit: false, slow: false, top: false, toolSlow: false, gunSlow: false, notes: false, legend: false, keyLegend: false, compareLegend: false },
    // Comparison tab: the cut that was put back when another number was chosen.
    compareNote: null,
    // Where the key that is not A, B, or C came from, and what was changed
    // in the comparison tab before it was brought to the key tab.
    customFrom: 'edit', keyNote: null,
    // Questions: wrong choices so far, whether it is solved, and whether the
    // first choice was right. Each step back leads to a question or a card.
    quiz: globalThis.PinContent.quiz('ja').map(() => ({ wrong: [], right: false, first: false })), reviewPath: []
  };
  let raf = 0, last = null, toolDrag = null, keyDrag = null;
  // A drag has just ended: the click that may follow must not choose a pin.
  let keyGesture = false, toolGesture = false;
  // The pick slider is being moved with a pointer, not with the keyboard.
  let sliderHeld = false;
  // The key drawn in the small picture next to the number boxes.
  let previewKey = '';
  // How far, in degrees, the front view turns the plug when a security pin
  // lets it turn its full extra amount (a false set). A teaching value.
  const FALSE_SET_DEGREES = 6;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // From this width the side and front views sit next to each other.
  const wide = matchMedia('(min-width: 1024px)');
  // Below this width the pick diagram gets a taller strip for the numbers.
  const narrow = matchMedia('(max-width: 389px)');
  // Below this width the key diagram gets the taller strip as well.
  const small = matchMedia('(max-width: 359px)');
  const U = (ja, en) => state.lang === 'ja' ? ja : en;
  const save = (name) => { try { localStorage.setItem('pin-tumbler-' + name, state[name]); } catch (_) {} };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const on = (id, event, fn) => $(id).addEventListener(event, fn);
  const button = (id, ja, en, cls = '') => `<button type="button" id="${id}" class="${cls}">${U(ja, en)}</button>`;
  // One choice in a group where only one can be chosen. The group is one
  // stop for the Tab key; the arrow keys move between its choices.
  const radio = (id, ja, en, name = '') => `<button type="button" role="radio" id="${id}" aria-checked="false" tabindex="-1"${name?` aria-label="${name}"`:''}>${U(ja, en)}</button>`;
  const svg = (id, cls = '') => `<svg id="${id}" class="${cls}" role="img"></svg>`;
  const setText = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  // A formula in a status text is wrapped with nw() and drawn in a span that
  // never breaks in the middle. Two formula parts that touch may break
  // between them.
  const NW = '', WN = '', nw = text => NW + text + WN;
  const setRich = (id, value) => {
    const node = $(id), plain = value.replace(/[]/g, '');
    if (node.textContent === plain) return;
    node.textContent = plain;
    if (plain === value) return;
    const parts = [];
    let joined = false;
    for (const piece of value.split(NW)) {
      const [formula, rest] = piece.includes(WN) ? piece.split(WN) : [null, piece];
      if (formula !== null) {
        if (joined) parts.push(document.createElement('wbr'));
        const span = document.createElement('span');
        span.className = 'nowrap'; span.textContent = formula; parts.push(span);
      }
      if (rest) parts.push(rest);
      joined = formula !== null && !rest;
    }
    node.replaceChildren(...parts);
  };
  const pinNames = (indexes) => {
    const numbers = indexes.map(i => i + 1);
    if (state.lang === 'ja') return numbers.map(v => v + '番').join(numbers.length > 2 ? '、' : 'と');
    if (numbers.length === 1) return 'pin ' + numbers[0];
    if (numbers.length === 2) return 'pins ' + numbers.join(' and ');
    return 'pins ' + numbers.slice(0, -1).join(', ') + ', and ' + numbers[numbers.length - 1];
  };

  function shell() {
    document.documentElement.lang = state.lang;
    document.title = 'Pin Tumbler Explorer — ' + U('錠前の仕組みと解錠を動かして学ぶシミュレーター', 'Simulate how a lock works and how it is opened');
    document.querySelector('meta[name="description"]').content = U('ピンタンブラー錠の仕組みと、ピッキング・ピックガン・バンピングによる解錠を、動く図で確かめるシミュレーターです。図の中の鍵とピックを自分で動かせます。', 'A simulator of how a pin tumbler lock works and how it is opened by picking, a pick gun, and bumping. Move the key and the pick in the diagrams yourself.');
    document.documentElement.dataset.theme = state.theme;
    // How to operate each tool. Shown in the fold of notes on the tool tab,
    // and copied into a hidden block that the diagram names with
    // aria-describedby: text inside a closed <details> is not read as a
    // description, but text in a hidden element is.
    const howTo={
      pick:U('番号の丸を押すと、ピックの先がそのピンの下に入ります。ピックは上下左右にドラッグでき、手を離すと下がります。番号の丸を選んでから上下の矢印キーを押しても、ピックを上げ下げできます。', 'Select a numbered circle and the tip of the pick goes under that pin. Drag the pick up, down, left, or right. It drops when you let go. You can also select a numbered circle and press the up and down arrow keys to raise and lower the pick.'),
      gun:U('強さを選んで「引き金を引く」を押すと、針が5本の下ピンを下から同時にたたきます。弱い・ふつう・強いで、上ピンが跳ねる高さが変わります。', 'Choose a strength and press “Pull the trigger.” The needle strikes all five key pins from below at the same time. Weak, Normal, and Strong change how high the driver pins jump.'),
      bump:U('図のバンプキーを右へドラッグするか「鍵を入れる」を押すと、鍵は奥まで入り、バネに押されて少しだけ戻ります。「鍵」の3つで、削った鍵と、ゴムの輪が厚い鍵、先を削っていない鍵を比べられます。強さを選んで「たたく」を押すか、図の鍵の頭かバンプハンマーを押すと、鍵の頭をたたきます。図の鍵を選んで、左右の矢印キーで出し入れ、Enterキーでたたけます。削った量とゴムの輪の厚さは、見やすくするため実際より大きく描いています。', 'Drag the bump key in the diagram to the right, or press “Insert key.” The key goes all the way in, and the springs push it back a little. Under Key, compare the filed key with a key with a thick ring and a key with an unfiled tip. Choose a strength and press “Strike,” or press the head of the key or the bump hammer in the diagram, to strike the head of the key. You can also select the key in the diagram and use the left and right arrow keys to move it in and out, and Enter to strike. The filing and the thickness of the rubber ring are drawn larger than they really are, so that they can be seen.'),
      electric:U('図の電動ピックガンを右へドラッグすると、先が鍵穴に入ります。入れたあとは上下にドラッグして、針の高さを変えます。赤いつまみか「スイッチを入れる」で、針が震え始めます。図の電動ピックガンを選んで、矢印キー（左右で出し入れ、上下で高さ）とEnterキー（スイッチ）でも動かせます。', 'Drag the electric pick gun in the diagram to the right to put its tip in the lock. Once it is in, drag up or down to change the height of the needle. The red knob or “Switch on” starts the needle shaking. You can also select the electric pick gun and use the arrow keys (left and right to move it in and out, up and down for the height) and Enter (the switch).')
    };
    $('app').innerHTML = `
      <header><div class="header-inner"><div class="header-copy"><h1>Pin Tumbler Explorer</h1><p class="subtitle">${U('錠前の仕組みと解錠を<wbr>動かして学ぶ<wbr>シミュレーター', 'Simulate how a lock works and how it is opened')}</p></div><div class="header-actions">${button('language', state.lang === 'ja' ? 'EN' : 'JA', state.lang === 'ja' ? 'EN' : 'JA')}${button('theme', state.theme === 'dark' ? '☀' : '☾', state.theme === 'dark' ? '☀' : '☾', 'icon-button')}${button('help-open', '?', '?', 'icon-button')}</div></div></header>
      <main>
      <nav class="tabs" role="tablist" aria-label="${U('学習内容', 'Explore')}">${TABS.map(([id,ja,en,shortJa,shortEn])=>`<button role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${state.tab===id}" tabindex="${state.tab===id?0:-1}" aria-label="${U(ja,en).replace(/<wbr>/g,'').replace(/&nbsp;/g,' ')}"><span class="tab-long" aria-hidden="true">${U(ja,en)}</span><span class="tab-short" aria-hidden="true">${U(shortJa,shortEn)}</span></button>`).join('')}</nav>
      <section id="panel-key" class="panel" role="tabpanel" aria-labelledby="tab-key">
        <div class="card flow">
          <p class="guide">${U('合う鍵を入れると、なぜ錠前は開くのでしょうか。図の鍵を右へ動かして、ピンの動きを見てください。', 'Why does a lock open with the right key? Move the key in the diagram to the right and watch the pins.')}</p>
          <div class="key-grid" role="group" aria-label="${U('試す鍵', 'Key to try')}">${Object.keys(presets).map(name=>`<button type="button" id="key-${name}" class="key-choice" aria-pressed="${state.preset===name}"><span class="key-choice-top">${svg('key-shape-'+name)}<span>${U('鍵','Key ')}${name}</span></span><small id="key-result-${name}"></small></button>`).join('')}</div>
          <div id="stage" class="stage" data-view="${state.view}">
            <button type="button" id="view-toggle" class="view-toggle" role="switch" aria-checked="${state.view==='front'}" aria-label="${U('正面から見る', 'Front view')}"><span class="view-toggle-track"><span data-view="side">${U('横から', 'Side')}</span><span data-view="front">${U('正面から', 'Front')}</span></span></button>
            ${svg('side','stage-side')}${svg('front','stage-front')}
          </div>
          <div id="key-status" class="status status-fixed" role="status"><div class="status-head"><strong id="alignment"></strong><span id="key-custom" class="custom-key" hidden><span id="key-custom-name"></span><span id="key-custom-cuts" class="custom-key-cuts"></span></span></div><p id="reason"></p><p id="aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="aha-text"></span></p></div>
          <div class="actions">${button('key-action','鍵を入れる','Insert key')}<button type="button" id="turn-action" aria-describedby="key-why">${U('内筒を回す','Turn the plug')}</button></div>
          <p id="key-why" class="why"></p>
          <details id="key-legend"${state.open.keyLegend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="upper">${U('青：上ピン','Blue: driver pin')}</span><span class="lower">${U('橙：下ピン','Orange: key pin')}</span><span class="key">${U('金：鍵','Gold: key')}</span><span class="shear">${U('紫の点線：シアライン','Purple dashes: shear line')}</span><span class="aligned-mark">${U('緑の丸：そろったピン','Green circle: lined-up pin')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めているピン','Red-brown ×: pin stopping the plug')}</span></div>
          </div></details>
          <details id="key-slow"${state.open.slow?' open':''}><summary>${U('鍵の位置と速さ', 'Key position and speed')}</summary><div class="fold">
            <div class="progress-control"><label class="progress-label" for="insertion"><span>${U('鍵の位置','Key position')}</span><output id="insertion-value">0%</output></label><input id="insertion" type="range" min="0" max="1000" step="1" value="0"></div>
            <div class="speed-row"><label for="speed">${U('動きの速さ','Speed')}</label><select id="speed"><option value="slow">${U('ゆっくり（奥まで4秒）','Slow (4 seconds)')}</option><option value="normal">${U('ふつう（奥まで1.5秒）','Normal (1.5 seconds)')}</option><option value="fast">${U('はやい（奥まで0.7秒）','Fast (0.7 seconds)')}</option></select>${button('reset','最初に戻す','Start over')}</div>
          </div></details>
          <details id="key-edit"${state.open.edit?' open':''}><summary>${U('自分で鍵を作る', 'Make your own key')}</summary><div class="fold">
            <p class="small">${U('数字は1〜5で、大きいほどその鍵山は高くなります。番号は、鍵を入れる側から順に1番〜5番です。数字を変えると、鍵は錠前の外に戻ります。', 'Each number is from 1 to 5, and a larger number makes that cut higher. The cuts are numbered 1 to 5 from the side where the key goes in. Changing a number moves the key back outside the lock.')}</p>
            <div class="edit-preview">${svg('key-edit-shape')}</div>
            <div class="edit-grid">${state.key.map((v,i)=>`<label>${U(`${i+1}番`,`Cut ${i+1}`)}<input id="cut-${i}" type="number" min="1" max="5" step="1" value="${v}" inputmode="numeric"></label>`).join('')}</div>
            <p class="small">${U('この模型の鍵は、5×5×5×5×5＝3125通りあります。この錠前に合うのは、そのうち1本だけです。', 'This model has 5×5×5×5×5 = 3,125 possible keys. Only one of them fits this lock.')}</p>
          </div></details>
          <p class="small">${U('図の中の番号の丸を押すと、そのピンを正面（鍵を入れる側）から見た図に替わります。「内筒を回す」を押したときは、最後に選んだ番号（最初は3番）のピンの図になります。ピンの長さは変わりません。上下に動くだけです。', 'Select a numbered circle in the diagram to switch to a view of that pin from the front (the side where the key goes in). When you press “Turn the plug,” the view shows the pin you chose last (pin 3 at first). The pins never change length. They only move up and down.')}</p>
        </div>
      </section>
      <section id="panel-tool" class="panel" role="tabpanel" aria-labelledby="tab-tool">
        <div class="card flow">
          <p id="tool-guide" class="guide">${U('鍵がなくても開くのは、なぜでしょうか。テンションレンチを使ってテンション（回す力）をかけながら、細い棒（ピック）でピンを1本ずつ押し上げます。', 'Why can a lock open with no key? Use a tension wrench to apply tension (a turning force) and lift each pin with a pick.')}</p>
          <div class="tool-head">
            <div class="mode-switch" role="radiogroup" aria-labelledby="tool-mode-label"><span id="tool-mode-label" class="mode-label">${U('道具','Tool')}</span>${radio('tool-mode-pick','ピック','Pick')}${radio('tool-mode-gun','ピックガン','Pick gun')}${radio('tool-mode-electric','電動<span class="mode-tail">ピックガン</span>','Electric',U('電動ピックガン','Electric pick gun'))}${radio('tool-mode-bump','バンプ<span class="mode-tail">キー</span>','Bump<span class="mode-tail"> key</span>',U('バンプキー','Bump key'))}</div>
            <span class="tool-head-rule" aria-hidden="true"></span>
            <label class="tension-switch" for="tool-tension"><input type="checkbox" role="switch" id="tool-tension"><span class="switch-track" aria-hidden="true"></span><span class="tension-label" data-tool-mode="pick gun electric">${U('レンチで回す力をかける','Apply tension').replace('で','で<wbr>').replace('力を','力を<wbr>')}</span><span class="tension-label" data-tool-mode="bump" hidden>${U('鍵を軽く回す','Turn the key lightly').replace('を','を<wbr>')}</span></label>
            <label class="tension-switch hint-switch" for="tool-hint" data-tool-mode="pick"><input type="checkbox" role="switch" id="tool-hint"><span class="switch-track" aria-hidden="true"></span><span class="tension-label">${U('ヒント','Hint')}</span></label>
          </div>
          <div id="lock-type" class="gun-strength lock-type" role="radiogroup" aria-labelledby="lock-type-label" data-tool-mode="pick"><span id="lock-type-label" class="gun-strength-label">${U('ピン','Pin')}</span>${radio('lock-normal','ふつう','Standard')}${radio('lock-spool','スプール','Spool')}${radio('lock-mushroom','マッシュルーム','Mushroom')}</div>
          <div id="tool-stage" class="stage stage-tool" data-view="${state.toolView}">
            <button type="button" id="tool-view-toggle" class="view-toggle" role="switch" aria-checked="${state.toolView==='front'}" aria-label="${U('正面から見る', 'Front view')}"><span class="view-toggle-track"><span data-view="side">${U('横から', 'Side')}</span><span data-view="front">${U('正面から', 'Front')}</span></span></button>
            ${svg('tool-side','stage-side')}${svg('tool-front','stage-front')}
          </div>
          <div id="tool-status" class="status status-fixed status-tool" role="status"><strong id="tool-title"></strong><p id="tool-body"></p><p id="tool-aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="tool-aha-text"></span></p></div>
          <div id="bump-variant" class="gun-strength bump-variant" role="radiogroup" aria-labelledby="bump-variant-label" data-tool-mode="bump"><span id="bump-variant-label" class="gun-strength-label">${U('鍵','Key')}</span>${radio('bump-filed','削った鍵','Filed key')}${radio('bump-thick','輪が厚い','Thick ring')}${radio('bump-tipless','先が元のまま','Unfiled tip')}</div>
          <div id="gun-strength" class="gun-strength" role="radiogroup" aria-labelledby="gun-strength-label" data-tool-mode="gun bump"><span id="gun-strength-label" class="gun-strength-label">${U('強さ','Strength')}</span>${radio('gun-weak','弱い','Weak')}${radio('gun-normal','ふつう','Normal')}${radio('gun-strong','強い','Strong')}</div>
          <div id="elec-row" class="actions" data-tool-mode="electric">${button('elec-insert','鍵穴に入れる','Put the needle in')}${button('elec-switch','スイッチを入れる','Switch on')}</div>
          <div id="bump-row" class="actions" data-tool-mode="bump">${button('bump-insert','鍵を入れる','Insert key')}${button('bump-strike','たたく','Strike')}</div>
          <div id="tool-actions" class="actions actions-one"><button type="button" id="gun-fire" data-tool-mode="gun">${U('引き金を引く','Pull the trigger')}</button><button type="button" id="tool-turn" aria-describedby="tool-why">${U('内筒を回す','Turn the plug')}</button></div>
          <p id="tool-why" class="why"></p>
          <details id="tool-legend"${state.open.legend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="upper">${U('青：上ピン','Blue: driver pin')}</span><span class="lower">${U('橙：下ピン','Orange: key pin')}</span><span class="pick" data-tool-mode="pick">${U('灰色の棒：ピック','Gray rod: pick')}</span><span class="pick" data-tool-mode="gun">${U('灰色：ピックガンと、その先の平たい棒（針）','Gray: pick gun and the flat rod at its tip (the needle)')}</span><span class="key" data-tool-mode="bump">${U('金：バンプキー（肩の黒っぽい輪はゴムの輪）。灰色：バンプハンマー','Gold: bump key (the dark ring on its shoulder is the rubber ring). Gray: bump hammer')}</span><span class="pick" data-tool-mode="electric">${U('濃い灰色：電動ピックガン（赤いつまみがスイッチ）と、その先の平たい棒（針）','Dark gray: electric pick gun (the red knob is its switch) and the flat rod at its tip (the needle)')}</span><span class="wrench" data-tool-mode="pick gun electric">${U('紫の棒：テンションレンチ','Purple bar: tension wrench')}</span><span class="shear">${U('紫の点線：シアライン','Purple dashes: shear line')}</span><span class="set-mark">${U('緑：上に残った上ピン（下にすきまができる）','Green: driver pin that stayed up (a gap opens below it)')}</span><span id="legend-binding" class="binding-mark" data-tool-mode="pick">${U('赤茶の矢印：いま挟まれているピン','Red-brown arrow: pin pinched right now')}</span><span class="blocked-mark" data-tool-mode="pick electric">${U('赤茶の×：上げすぎた下ピン','Red-brown ×: key pin lifted too far')}</span><span class="blocked-mark" data-tool-mode="gun bump">${U('赤茶の×：シアラインまで届かなかった上ピン','Red-brown ×: driver pin that fell short of the shear line')}</span></div>
          </div></details>
          <details id="gun-slow" data-tool-mode="gun electric bump"${state.open.gunSlow?' open':''}><summary>${U('速さと最初に戻す', 'Speed and start over')}</summary><div class="fold">
            <p class="small">${U('「ゆっくり」にすると、上ピンが跳ねる様子を見やすくなります。','“Slow” makes it easier to watch the driver pins jump.')}</p>
            <div class="speed-row"><label for="gun-speed">${U('動きの速さ','Speed')}</label><select id="gun-speed"><option value="slow">${U('ゆっくり','Slow')}</option><option value="normal">${U('ふつう','Normal')}</option><option value="fast">${U('はやい','Fast')}</option></select>${button('gun-reset','最初に戻す','Start over')}</div>
          </div></details>
          <details id="tool-slow" data-tool-mode="pick"${state.open.toolSlow?' open':''}><summary>${U('スライダーで動かす', 'Move it with a slider')}</summary><div class="fold">
            <div class="progress-control"><label class="progress-label" for="tool-lift"><span>${U('ピックの高さ','Pick height')}</span><output id="tool-lift-value">0</output></label><input id="tool-lift" type="range" min="0" max="5" step="0.05" value="0"></div>
            <p class="small">${U('スライダーで上げたピックは、手を離しても下がりません。', 'A pick raised with the slider stays up when you let go.')}</p>
            <div class="speed-row">${button('tool-release','ピックを下げる','Lower the pick')}${button('tool-reset','ピックを抜いて最初に戻す','Take the pick out and start over')}</div>
          </div></details>
          <details id="tool-top-fold" data-tool-mode="pick"${state.open.top?' open':''}><summary>${U('なぜ1本だけ挟まれるの？（上から見た図）', 'Why is only one pin pinched? (top view)')}</summary><div class="fold">
            <div class="top-frame">${svg('tool-top')}</div>
            <ul class="reading">
              <li>${U('実線の丸は外筒の穴、点線の丸は内筒の穴です。穴のずれは、実際より大きく描いています。', 'Solid circles are the holes in the housing. Dashed circles are the holes in the plug. The offsets are drawn larger than they really are.')}</li>
              <li>${U('回す力をかけると、内筒の穴が矢印のほうへ動きます。穴のふちが最初に当たった上ピン（赤茶の点）が挟まれます。', 'With a turning force, the plug holes move the way the arrow points. The first driver pin an edge touches (red-brown dot) gets pinched.')}</li>
              <li>${U('緑の点線の丸は、上に残った上ピンです。橙の丸は、上げすぎた下ピンです。', 'A green dashed circle is a driver pin that stayed up. An orange circle is a key pin lifted too far.')}</li>
            </ul>
            <div class="tool-settings"><label for="tool-direction">${U('回す向き（鍵を入れる側から見て）','Turning direction (seen from the key side)')}<select id="tool-direction"><option value="cw">${U('時計回り','Clockwise')}</option><option value="ccw">${U('反時計回り','Counterclockwise')}</option></select></label>
            <label for="tool-layout">${U('穴のずれ方','Hole offsets')}<select id="tool-layout"><option value="a">${U('ずれ方A','Pattern A')}</option><option value="b">${U('ずれ方B','Pattern B')}</option></select></label></div>
            <p class="small">${U('回す向きや穴のずれ方を変えると、挟まれる順番が変わります。順番は錠前1個ごとに違い、外からは見えません。変えたときは、上に残った上ピンがすべて元に戻ります。', 'Changing the turning direction or the hole offsets changes the order in which the pins get pinched. Every lock has its own order, and it cannot be seen from outside. When you change either one, every driver pin that stayed up drops back.')}</p>
          </div></details>
          <div id="tool-desc" hidden><p id="tool-drag-hint">${howTo.pick}</p><p id="gun-hint">${howTo.gun}</p><p id="bump-hint">${howTo.bump}</p><p id="elec-hint">${howTo.electric}</p></div>
          <details id="tool-notes"${state.open.notes?' open':''}><summary>${U('操作と、この模型で簡単にした所', 'How to operate, and what this model simplifies')}</summary><div class="fold">
            <p class="small" data-tool-mode="pick">${howTo.pick}</p>
            <p class="small" data-tool-mode="gun">${howTo.gun}</p>
            <p class="small" data-tool-mode="bump">${howTo.bump}</p>
            <p class="small tool-warning" data-tool-mode="bump">${U('この模型では、ピックガンと同じく、5本の上ピンが同じ高さだけ跳ねます。実物では、ピンの寸法やたたく力で跳ね方が変わり、いつも同じようには動きません。厚い輪と先を削っていない鍵の動きは、資料にある説明（ゴムの輪は1mmに満たない分しかつぶれないものを選ぶこと、肩と先の両方を削ること）をもとに、この模型の形から導いたものです。', 'In this model, as with the pick gun, all five driver pins jump by the same height. In a real lock, how far the pins jump depends on their sizes and on how hard the key is struck, so they do not always move the same way. How the keys with a thick ring and with an unfiled tip move is worked out from the shape of this model, following what the sources say: choose a ring that squeezes by less than 1 mm, and file both the shoulder and the tip.')}</p>
            <p class="small" data-tool-mode="electric">${howTo.electric}</p>
            <p class="small tool-warning" data-tool-mode="electric">${U('この模型では、震えの幅は決まっていて、針の高さだけで上ピンが上に残るかどうかが決まります。実物では、ピンの寸法や震え方で変わり、いつも同じようには動きません。', 'In this model, the needle always shakes by the same amount, and only the height of the needle decides whether a driver pin stays up. In a real lock, this depends on the pin sizes and on how the needle shakes, so the pins do not always move the same way.')}</p>
            <p id="lock-hint" class="small" data-tool-mode="pick">${U('「ピン」でスプールかマッシュルームを選ぶと、2番の上ピンが、腰のくびれたアンチピッキングピンになります。合う鍵では、ふつうのピンと同じく開きます。ピックで押し上げたときの違いを見てください。', 'Choose Spool or Mushroom under Pin, and driver pin 2 becomes an anti-picking pin with a narrow waist. With the matching key, the lock opens just as with standard pins. See what changes when you push it up with the pick.')}</p>
            <p class="small tool-warning" data-tool-mode="pick">${U('この模型では、穴のずれ方と回す向きだけで、挟まれる順番が決まります。力の強さや摩擦は再現していません。スプールとマッシュルームで内筒が回る量と戻る量は、資料の説明をもとに、この模型の形から導いたものです。', 'In this model, only the hole offsets and the turning direction decide the order in which pins get pinched. It does not reproduce how strong the force is or friction. How far the plug turns and goes back with the spool and the mushroom pins is worked out from the shapes in this model, following what the sources say.')}</p>
            <p class="small tool-warning" data-tool-mode="gun">${U('この模型では、5本の上ピンが同じ高さだけ跳ねます。実物では、ピンの寸法やたたく力で跳ね方が変わり、いつも同じようには動きません。', 'In this model, all five driver pins jump by the same height. In a real lock, how far the pins jump depends on their sizes and on how hard they are struck, so they do not always move the same way.')}</p>
          </div></details>
        </div>
      </section>
      <section id="panel-compare" class="panel" role="tabpanel" aria-labelledby="tab-compare">
        <div class="card flow">
          <p class="guide">${U('鍵山を1か所だけ変えると、何が起こるでしょうか。番号を選んで鍵山の高さを変え、合う鍵と見比べてください。', 'What happens if you change just one cut? Choose a number, change the height of that cut, and compare it with the matching key.')}</p>
          <div class="compare-pick" role="group" aria-label="${U('変える鍵山の番号', 'Number of the cut to change')}">${[0,1,2,3,4].map(i=>`<button type="button" id="compare-pin-${i}" aria-pressed="${state.compareSelected===i}">${U(`${i+1}番`,`Cut ${i+1}`)}</button>`).join('')}</div>
          <div class="actions">${button('cut-lower','鍵山を低くする','Lower the cut')}${button('cut-higher','鍵山を高くする','Raise the cut')}</div>
          <div class="compare-grid">
            <h3 class="compare-head"><span>${U('合う鍵','Matching key')}</span><span id="compare-value-correct" class="compare-value"></span></h3>
            <h3 class="compare-head"><span id="compare-edited-name"></span><span id="compare-value-edited" class="compare-value"></span></h3>
            <div class="front-wrap">${svg('compare-correct')}</div>
            <div class="front-wrap">${svg('compare-edited')}</div>
          </div>
          <div id="compare-status" class="status status-fixed status-compare" role="status"><strong id="compare-title"></strong><p id="compare-body"></p><p id="compare-aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="compare-aha-text"></span></p></div>
          <div class="actions">${button('transfer','この鍵を入れてみる','Try this key in the lock')}${button('cut-correct','合う鍵に戻す','Back to the matching key')}</div>
          <p class="why">${U('「この鍵を入れてみる」を押すと、「鍵で開ける」のタブに移ります。', '“Try this key in the lock” takes you to the “Open with a key” tab.')}</p>
          <details id="compare-legend"${state.open.compareLegend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="shear">${U('紫の点線：シアライン','Purple dashes: shear line')}</span><span class="aligned-line">${U('緑の線：シアラインにそろった切れ目','Green line: break lined up with the shear line')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めているピン','Red-brown ×: pin stopping the plug')}</span></div>
          </div></details>
          <p class="small">${U('2つの図は、選んだ番号のピンを正面から見た図です。変えられる鍵山は1か所だけです。', 'Both diagrams show the pin with the chosen number, seen from the front. Only one cut can be changed at a time.')}</p>
        </div>
      </section>
      <section id="panel-learn" class="panel" role="tabpanel" aria-labelledby="tab-learn">${globalThis.PinContent.learning(state.lang)}</section>
      <section id="panel-quiz" class="panel" role="tabpanel" aria-labelledby="tab-quiz">${globalThis.PinContent.quizPage(state.lang)}</section>
      </main><footer><p>© 2026 IPUSIRON</p><div class="footer-links"><a href="https://hackinglab.online/" target="_blank" rel="noopener noreferrer">${U('ハッキング・ラボ・オンライン','Hacking Lab Online')}</a><span class="footer-separator" aria-hidden="true"></span><a href="https://github.com/ipusiron/pin-tumbler-explorer" target="_blank" rel="noopener noreferrer">GitHub</a></div></footer>
      <dialog id="help" aria-labelledby="help-title"><div class="dialog-head"><h2 id="help-title">${U('使い方','Help')}</h2><button id="help-close" type="button" class="icon-button" aria-label="${U('ヘルプを閉じる','Close help')}">×</button></div>${globalThis.PinContent.help(state.lang)}</dialog>`;
    $('theme').setAttribute('aria-label', U(state.theme==='dark'?'ライトモードに切り替える':'ダークモードに切り替える',state.theme==='dark'?'Switch to light mode':'Switch to dark mode'));
    $('help-open').setAttribute('aria-label', U('ヘルプを開く','Open help'));
    $('language').setAttribute('aria-label',state.lang==='ja'?'Switch to English':'日本語に切り替える');
    $('speed').value = state.speed;previewKey = '';
    for (const name of Object.keys(presets)) {
      // The button already says which key it is; the small picture adds nothing to read aloud.
      D.renderKey($('key-shape-'+name),presets[name]);$('key-shape-'+name).setAttribute('aria-hidden','true');
    }
    bind(); render(); renderQuiz();
    document.querySelectorAll('.theory-svg').forEach(el=>D.renderLearning(el,el.dataset.example,state.lang));
  }

  function pause() {
    // A shot that is stopped partway ends where it would have ended.
    if(state.playing&&state.phase==='gunFire')finishGun();
    finishToolDrag(true);finishKeyDrag();cancelAnimationFrame(raf); raf=0; last=null; state.playing=false;
  }
  function finishGun() {
    state.gunProgress=1;
    if(state.gunShot)setToolMechanism(state.gunShot.state);
    state.phase='toolReady';state.toolPhase=state.phase;
  }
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
    const duration={slow:4000,normal:1500,fast:700}[state.speed], turnDuration={slow:1600,normal:800,fast:400}[state.speed];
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
    } else if(state.phase==='toolRotate') {
      state.toolAngle=clamp(state.toolAngle+35*dt/turnDuration,0,35);
      if(state.toolAngle===35)pause();
    } else if(state.phase==='toolReturn') {
      state.toolAngle=clamp(state.toolAngle-35*dt/turnDuration,0,35);
      if(state.toolAngle===0){pause();setToolMechanism(C.updateTool(state.toolMechanism,{type:'configure',tension:false}));state.phase='toolReady';state.toolPhase=state.phase;state.toolView='side';state.toolNote='returned';state.gunShot=null;}
    } else if(state.phase==='gunFire') {
      // One shot: the needle strikes, the driver pins jump, rest at the top
      // for a moment, and come down.
      state.gunProgress=clamp(state.gunProgress+dt/{slow:2600,normal:1300,fast:700}[state.speed],0,1);
      if(state.gunProgress===1)pause();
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
    // The click that ends this gesture arrives before the timer; later
    // clicks, such as one from assistive technology, are let through.
    setTimeout(()=>{keyGesture=false;},0);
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
    // A touch near the lower edge of the key can be reported on the number
    // below it. The position decides: above the strip of numbers, and within
    // the length of the key, it is the key.
    const onKey=(target,point)=>{
      if(target.closest('[data-key-drag]'))return true;
      if(!point||!target.closest('[data-pin-select]'))return false;
      const left=Number(svg.dataset.keyX),scale=Number(svg.dataset.keyScaleX);
      return point.y<Number(svg.dataset.keyBottom)&&point.x>=left-62*scale&&point.x<=left+C.TIP*scale+13;
    };
    svg.addEventListener('click',event=>{
      if(keyGesture){keyGesture=false;return;}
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
      if(event.cancelable&&canMoveKey()&&event.touches.length===1&&onKey(event.target,toolPoint(svg,event.touches[0])))event.preventDefault();
    },{passive:false});
    svg.addEventListener('pointerdown',event=>{
      keyGesture=false;
      if(keyDrag||!canMoveKey()||event.button!==0||event.isPrimary===false)return;
      const point=toolPoint(svg,event);if(!point||!onKey(event.target,point))return;
      event.preventDefault();pause();keyGesture=true;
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
  // Every change to the mechanism passes through here, so the status text can
  // name the pin that has just stayed up and list the order so far.
  function setToolMechanism(next) {
    const before=state.toolMechanism.set;
    state.toolMechanism=next;
    state.toolOrder=state.toolOrder.filter(i=>next.set[i]);
    next.set.forEach((held,i)=>{if(held&&!before[i]){state.toolOrder.push(i);state.toolLastSet=i;}});
    if(state.toolLastSet!==null&&!next.set[state.toolLastSet])state.toolLastSet=null;
  }
  function contactTool() {
    state.toolNote='';
    if(state.toolMode==='electric'){setToolMechanism(C.electricContact(state.toolMechanism,{inserted:state.toolInserted,lift:state.toolLift}));return;}
    if(state.toolLastSet!==state.toolSelected)state.toolLastSet=null;
    if(state.toolLastCaught!==state.toolSelected)state.toolLastCaught=null;
    const before=state.toolMechanism;
    setToolMechanism(C.updateTool(state.toolMechanism,{type:'contact',selected:state.toolSelected,inserted:state.toolInserted,lift:state.toolLift}));
    // A security pin caught at its waist, and the driver pins that dropped
    // when the plug was pushed back.
    const after=state.toolMechanism;
    if(after.caught&&!before.caught)state.toolLastCaught=C.SECURITY_PIN;
    if(!after.caught){state.toolLastCaught=null;state.toolDropped=[];}
    else before.set.forEach((held,i)=>{if(held&&!after.set[i]&&after.tension&&!state.toolDropped.includes(i))state.toolDropped.push(i);});
  }
  // The pick tab's lock: normal, or pin 2 with a spool or a mushroom pin.
  const lockSecurity=()=>state.toolMode==='pick'&&state.lockType!=='normal'?state.lockType:null;
  function clearSecurityNotes(){state.toolDropped=[];state.toolLastCaught=null;}
  // Choosing another lock takes the pick out and drops every pin back. The
  // turning force stays as it was.
  function setLockType(type){
    if(state.toolMode!=='pick'||state.toolAngle>0||state.playing||state.lockType===type||!['normal','spool','mushroom'].includes(type))return;
    finishToolDrag(false);
    state.lockType=type;state.toolInserted=0;state.toolLift=0;state.toolSelected=2;state.toolView='side';
    setToolMechanism(C.updateTool(C.updateTool(state.toolMechanism,{type:'reset'}),{type:'configure',security:lockSecurity()}));
    state.toolOrder=[];state.toolLastSet=null;state.toolNote='';clearSecurityNotes();
    state.phase='toolInsert';state.toolPhase=state.phase;render();
  }
  // The pins as the current tool holds them: the electric needle lies under
  // all five, the pick under one.
  const sampleMech=()=>C.sampleTool(state.toolMechanism,undefined,{all:state.toolMode==='electric'});

  // ---- Electric pick gun ----
  // Each shake of the switched-on needle is one step of the model. The
  // time per shake follows the speed setting.
  const SHAKE_MS={slow:700,normal:400,fast:220};
  let elecRaf=0,elecLast=null,elecAcc=0,elecTime=0,elecDrag=null,elecGesture=false;
  function elecLoop(time){
    if(!state.elecOn){elecRaf=0;elecLast=null;return;}
    const dt=elecLast===null?0:Math.min(time-elecLast,80);elecLast=time;elecTime+=dt;elecAcc+=dt;
    const each=SHAKE_MS[state.speed];
    while(elecAcc>=each){
      elecAcc-=each;
      const shake=C.electricShake(state.toolMechanism);
      if(shake.setIndexes.length){state.elecNote='';setToolMechanism(shake.state);}
    }
    if(state.tab==='tool')renderTool();
    elecRaf=requestAnimationFrame(elecLoop);
  }
  function setElecOn(on){
    if(state.toolMode!=='electric'||state.toolAngle>0||state.playing||state.elecOn===on)return;
    state.elecOn=on;state.elecNote='';state.toolNote='';
    if(on){elecLast=null;elecAcc=0;if(!elecRaf)elecRaf=requestAnimationFrame(elecLoop);}
    else{cancelAnimationFrame(elecRaf);elecRaf=0;elecLast=null;}
    render();
  }
  function stopElec(){if(state.elecOn){state.elecOn=false;cancelAnimationFrame(elecRaf);elecRaf=0;elecLast=null;}}
  // Move the needle: in and out (0 to 1), and up and down (0 to 5) once it
  // is all the way in. A shaking tip that is still outside cannot go in.
  function moveElec(inserted,lift){
    if(state.toolMode!=='electric'||state.toolAngle>0||state.playing)return;
    inserted=clamp(Math.round(inserted*100)/100,0,1);
    if(inserted>.97)inserted=1;
    const move=C.electricInsertion(state.toolInserted,inserted,state.elecOn);
    inserted=move.inserted;state.elecNote=move.blocked?'noinsert':'';
    state.toolInserted=inserted;
    state.toolLift=inserted===1?clamp(Math.round(lift*20)/20,0,5):0;
    contactTool();
  }
  function toggleElecInsert(){
    if(state.toolMode!=='electric'||state.toolAngle>0||state.playing)return;
    if(state.toolInserted===1)moveElec(0,0);
    else moveElec(1,0);
    render();
  }
  function lowerPick() {
    const lifted=state.toolInserted===1&&state.toolLift>0;
    state.toolLift=0;contactTool();
    // Without a turning force the pin has just dropped back; say so.
    if(lifted&&!state.toolMechanism.tension)state.toolNote='dropped';
  }
  function finishToolDrag(lower) {
    if(!toolDrag)return;
    const drag=toolDrag;toolDrag=null;
    setTimeout(()=>{toolGesture=false;},0);
    drag.svg.classList.remove('is-dragging');
    // Clear the gesture before releasing capture so lostpointercapture cannot
    // process the same gesture a second time.
    if(drag.svg.hasPointerCapture(drag.pointerId))drag.svg.releasePointerCapture(drag.pointerId);
    if(lower)lowerPick();
  }
  function toolPoint(svg,event) {
    const matrix=svg.getScreenCTM();
    return matrix?new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()):null;
  }
  function selectToolPin(index) {
    if(state.toolMode!=='pick'||state.toolAngle>0||!Number.isInteger(index)||index<0||index>=C.POSITIONS.length)return;
    pause();state.toolLift=0;state.toolSelected=index;state.toolInserted=1;
    state.phase='toolReady';state.toolPhase=state.phase;state.toolView='side';contactTool();render();
  }
  // Arrow keys on a numbered circle: the pick goes under that pin and moves
  // half a step. Unlike a drag, it keeps its height until it is moved again.
  function stepToolPin(index,step) {
    if(state.toolMode!=='pick'||state.toolAngle>0||state.playing||!Number.isInteger(index)||index<0||index>=C.POSITIONS.length)return;
    if(state.toolInserted<1||state.toolSelected!==index){selectToolPin(index);if(step<0)return;}
    const lift=clamp(Math.round((state.toolLift+step)*2)/2,0,5);
    if(lift===0){lowerPick();render();return;}
    state.toolLift=lift;contactTool();render();
  }
  // While the pick rests at the height where a driver pin has just stayed
  // up, the pointer can travel on this far before the pin is lifted too far:
  // at least this many lift steps, and at least a finger's width on screen.
  const CATCH=1.5,CATCH_PX=28;
  // The height where the driver pin of this pin stays up, if it can right now.
  function catchHeight(index) {
    const model=C.sampleTool(state.toolMechanism),pin=model.pins[index];
    if(!model.tension||pin.retainedOverset||!(pin.set||pin.binding))return null;
    // Once all five have stayed up, nothing more is lifted too far.
    return {stop:C.H-C.LENGTHS[index],last:model.pins.every(other=>other.set)};
  }
  // The pick can be taken hold of anywhere in a band around its shaft. A
  // touch there can be reported on a number below it, so the position decides.
  function onPick(svg,target,point) {
    // With the pick gun, the pick is put away and cannot be taken hold of.
    if(state.toolMode!=='pick')return false;
    if(target.closest('[data-tool-drag]'))return true;
    const tool=svg.querySelector('[data-part="tool-assembly"]'),band=svg.querySelector('[data-part="tool-hit-band"]');
    if(!point||!tool||!band)return false;
    const x=point.x-Number(tool.dataset.tipX)-Number(band.getAttribute('x')),y=point.y-Number(tool.dataset.tipY)-Number(band.getAttribute('y'));
    return x>=0&&x<=Number(band.getAttribute('width'))&&y>=0&&y<=Number(band.getAttribute('height'));
  }
  // How far, in the units of the diagram, the needle travels from outside
  // the lock to all the way in (must match diagrams.js).
  const ELEC_TRAVEL=412;
  const onElec=target=>state.toolMode==='electric'&&Boolean(target.closest('[data-elec-drag]'));
  const onBump=target=>state.toolMode==='bump'&&Boolean(target.closest('[data-bump-drag]'));
  function bindToolDiagram() {
    const svg=$('tool-side');
    svg.setAttribute('tabindex','-1');
    svg.setAttribute('aria-describedby','tool-drag-hint');
    // Some mobile browsers still pan over SVG hit paths with touch-action:none.
    // Reserve only a touch that starts on the pick; the diagram background scrolls.
    svg.addEventListener('touchstart',event=>{
      if(event.cancelable&&state.toolAngle===0&&event.touches.length===1&&(onPick(svg,event.target,toolPoint(svg,event.touches[0]))||onElec(event.target)||onBump(event.target)))event.preventDefault();
    },{passive:false});
    svg.addEventListener('click',event=>{
      if(elecGesture){elecGesture=false;return;}
      if(bumpGesture){bumpGesture=false;return;}
      // The hammer and the head of the bump key in the diagram strike, like the button.
      if(state.toolMode==='bump'&&event.target.closest('[data-bump-strike]')){strikeBump();return;}
      // The red knob on the electric pick gun is its switch.
      if(state.toolMode==='electric'&&event.target.closest('[data-elec-switch]')){setElecOn(!state.elecOn);return;}
      if(toolGesture){toolGesture=false;return;}
      // The pick gun in the diagram works like the "Pull the trigger" button.
      if(event.target.closest('[data-gun-trigger]')){fireGun();return;}
      const target=event.target.closest('[data-tool-pin]');
      if(target)selectToolPin(Number(target.dataset.toolPin));
    });
    svg.addEventListener('keydown',event=>{
      if(state.toolMode==='bump'&&event.target.closest('[data-bump-body]')){
        // Left and right move the key out and in by one stop; Enter and Space strike.
        const k=event.key;
        if(k==='Enter'||k===' '){event.preventDefault();strikeBump();return;}
        const step=k==='ArrowRight'||k==='End'?1:k==='ArrowLeft'||k==='Home'?-1:0;
        if(!step)return;
        event.preventDefault();
        if(k==='End'||k==='Home')setBumpP(k==='End'?1:0);else stepBump(step);
        renderTool();return;
      }
      if(state.toolMode==='electric'&&event.target.closest('[data-elec-body]')){
        // Left and right move the needle out and in, up and down change its
        // height, Enter and Space work the switch.
        const k=event.key;
        if(k==='Enter'||k===' '){event.preventDefault();setElecOn(!state.elecOn);return;}
        const di=k==='ArrowRight'?.25:k==='ArrowLeft'?-.25:k==='End'?1:k==='Home'?-1:0,dl=k==='ArrowUp'?.25:k==='ArrowDown'?-.25:0;
        if(!di&&!dl)return;
        event.preventDefault();
        moveElec(state.toolInserted+di,state.toolLift+dl);renderTool();
        return;
      }
      const target=event.target.closest('[data-tool-pin]');
      if(!target)return;
      const step=event.key==='ArrowUp'?.5:event.key==='ArrowDown'?-.5:0;
      if(event.key==='Enter'||event.key===' '){
        event.preventDefault();selectToolPin(Number(target.dataset.toolPin));
      }else if(step){
        event.preventDefault();stepToolPin(Number(target.dataset.toolPin),step);
      }
    });
    // The bump key: drag it right and left. While dragging it follows the
    // pointer; let go, and it settles at the nearest place it can rest.
    svg.addEventListener('pointerdown',event=>{
      if(state.toolMode!=='bump'||bumpDrag||state.toolAngle>0||state.playing||event.button!==0||event.isPrimary===false||!onBump(event.target))return;
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();bumpGesture=false;
      bumpDrag={pointerId:event.pointerId,start:point,p:state.bumpP,strike:Boolean(event.target.closest('[data-bump-strike]'))};
      svg.setPointerCapture(event.pointerId);event.target.closest('[data-bump-body]')?.focus({preventScroll:true});
      state.toolView='side';renderTool();
    });
    svg.addEventListener('pointermove',event=>{
      if(!bumpDrag||bumpDrag.pointerId!==event.pointerId)return;
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();
      const dx=point.x-bumpDrag.start.x;
      if(Math.abs(dx)>4)bumpGesture=true;
      if(!bumpGesture)return;
      state.bumpP=clamp(bumpDrag.p+dx/(C.BUMP_TRAVEL*3),0,1);state.bumpNote='';renderTool();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,event=>{
      if(!bumpDrag||bumpDrag.pointerId!==event.pointerId)return;
      const drag=bumpDrag;bumpDrag=null;
      if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);
      // A press on the hammer or the head that did not move strikes. Pointer
      // capture sends the click to the diagram, so it is handled here.
      if(type==='pointerup'&&drag.strike&&!bumpGesture){bumpGesture=true;setTimeout(()=>{bumpGesture=false;},0);strikeBump();return;}
      const moved=state.bumpP;state.bumpP=drag.p;setBumpP(moved);
      if(type!=='pointerup')bumpGesture=false;
      setTimeout(()=>{bumpGesture=false;},0);
      renderTool();
    });
    // The electric pick gun: drag it right and left to put the needle in and
    // take it out, and up and down to change the height of the needle. The
    // needle moves half as far as the pointer, so small heights can be set.
    svg.addEventListener('pointerdown',event=>{
      if(state.toolMode!=='electric'||elecDrag||state.toolAngle>0||state.playing||event.button!==0||event.isPrimary===false||!onElec(event.target))return;
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();elecGesture=false;
      elecDrag={pointerId:event.pointerId,start:point,inserted:state.toolInserted,lift:state.toolLift,knob:Boolean(event.target.closest('[data-elec-switch]'))};
      svg.setPointerCapture(event.pointerId);event.target.closest('[data-elec-body]')?.focus({preventScroll:true});
      state.toolView='side';renderTool();
    });
    svg.addEventListener('pointermove',event=>{
      if(!elecDrag||elecDrag.pointerId!==event.pointerId)return;
      const point=toolPoint(svg,event);if(!point)return;
      event.preventDefault();
      const dx=point.x-elecDrag.start.x,dy=elecDrag.start.y-point.y;
      if(Math.abs(dx)+Math.abs(dy)>4)elecGesture=true;
      moveElec(elecDrag.inserted+dx/ELEC_TRAVEL,elecDrag.lift+dy/16);renderTool();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,event=>{
      if(!elecDrag||elecDrag.pointerId!==event.pointerId)return;
      const drag=elecDrag;elecDrag=null;
      if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);
      // A press on the red knob that did not move works the switch. Pointer
      // capture sends the click that follows to the diagram, not the knob,
      // so the switch is worked here and that click is ignored.
      if(type==='pointerup'&&drag.knob&&!elecGesture){elecGesture=true;setTimeout(()=>{elecGesture=false;},0);setElecOn(!state.elecOn);return;}
      if(type!=='pointerup')elecGesture=false;
      setTimeout(()=>{elecGesture=false;},0);
      renderTool();
    });
    svg.addEventListener('pointerdown',event=>{
      toolGesture=false;
      if(state.toolMode==='electric')return;
      if(toolDrag||state.toolAngle>0||event.button!==0||event.isPrimary===false)return;
      const point=toolPoint(svg,event);if(!point||!onPick(svg,event.target,point))return;
      event.preventDefault();pause();toolGesture=true;
      state.phase=state.toolInserted===1?'toolReady':'toolInsert';state.toolPhase=state.phase;state.toolNote='';state.toolView='side';
      toolDrag={svg,pointerId:event.pointerId,startPoint:point,
        startX:-12+(C.POSITIONS[state.toolSelected]+12)*state.toolInserted,
        snapped:state.toolInserted===1?state.toolSelected:null,
        liftY:point.y,liftStart:state.toolLift,caught:false,passed:false};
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
      if(snapped!==drag.snapped){drag.liftY=point.y;drag.liftStart=0;drag.caught=false;drag.passed=false;}
      if(snapped===null){
        state.toolSelected=C.POSITIONS.findIndex(position=>position>=x);
        state.toolInserted=(x+12)/(C.POSITIONS[state.toolSelected]+12);state.toolLift=0;
      }else{
        state.toolSelected=snapped;state.toolInserted=1;
        let raw=drag.liftStart+(drag.liftY-point.y)/sy;
        // A driver pin that can stay up catches at the shear line. The pick
        // rests at that height until the pointer has clearly moved on, so a
        // finger does not lift the pin too far by a pixel or two. What stays
        // up is still decided by updateTool().
        const held=catchHeight(snapped);
        if(held&&!drag.passed){
          const stop=held.stop,matrix=svg.getScreenCTM();
          const reach=Math.max(CATCH,matrix?CATCH_PX/(sy*Math.abs(matrix.d)):CATCH);
          if(!drag.caught&&raw>=stop-.15){drag.caught=true;if(raw>stop){drag.liftStart-=raw-stop;raw=stop;}}
          if(drag.caught&&raw>stop-.15){
            if(held.last||raw<=stop+reach)raw=stop;else{drag.passed=true;drag.liftStart-=reach;raw-=reach;}
          }
        }
        const height=clamp(raw,0,5),whole=Math.round(height);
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
  // With the bump key, the turning force is the key itself turned lightly:
  // there is none while the key is out of the lock.
  const bumpKeyOut=()=>state.toolMode==='bump'&&state.bumpP===0;
  function configureTool(settings) {
    if(state.toolAngle>0)return;
    if(settings.tension===true&&bumpKeyOut()){renderTool();return;}
    pause();state.toolLift=0;contactTool();
    const before=sampleMech();
    setToolMechanism(C.updateTool(state.toolMechanism,{type:'configure',...settings}));
    clearSecurityNotes();
    // Switching the turning force off drops every pin back; say so once.
    if(settings.tension===false&&before.tension&&before.pins.some(pin=>pin.set||pin.retainedOverset))state.toolNote='released';
    state.gunShot=null;state.gunNote='';state.bumpNote='';
    state.phase=state.toolInserted===1?'toolReady':'toolInsert';state.toolPhase=state.phase;render();
  }
  // Switching between the pick and the pick gun takes the pick out and drops
  // every driver pin back. The turning force stays as it was, except with the
  // bump key, which starts out of the lock and so cannot be turned.
  function setToolMode(mode) {
    if(state.toolAngle>0||state.toolMode===mode||!['pick','gun','electric','bump'].includes(mode))return;
    pause();stopElec();
    state.toolMode=mode;state.toolInserted=0;state.toolLift=0;state.toolSelected=2;state.toolView='side';
    // The anti-picking pin belongs to the pick only; the other tools pick a
    // lock with standard pins.
    setToolMechanism(C.updateTool(C.updateTool(state.toolMechanism,{type:'reset'}),{type:'configure',security:lockSecurity(),...(mode==='bump'?{tension:false}:{})}));
    state.toolOrder=[];state.toolLastSet=null;state.toolNote='';clearSecurityNotes();state.gunShot=null;state.gunNote='';state.elecNote='';state.bumpP=0;state.bumpNote='';
    state.phase=mode==='gun'||mode==='bump'?'toolReady':'toolInsert';state.toolPhase=state.phase;render();
    // The pick gun adds a row of strengths. When the buttons have moved
    // below the screen, scroll just far enough to show them, keeping the
    // top of the diagram below the tab row.
    // The tab row stays at the top of the screen once the header has gone.
    const tabs=document.querySelector('.tabs').getBoundingClientRect();
    const stage=$('tool-stage').getBoundingClientRect(),actions=$('tool-actions').getBoundingClientRect();
    const below=actions.bottom+8-window.innerHeight;
    if(below>0)window.scrollBy(0,Math.min(below,stage.top-(tabs.bottom-tabs.top)-4));
  }
  function setGunStrength(strength) {
    if(state.toolAngle>0||state.playing||state.gunStrength===strength)return;
    const held=C.sampleTool(state.toolMechanism).setCount>0;
    state.gunStrength=strength;state.gunShot=null;state.toolNote='';
    // Driver pins that stayed up go back down, and the status says so once.
    if(held)setToolMechanism(C.updateTool(state.toolMechanism,{type:'reset'}));
    state.gunNote=held?'strength':'';
    render();
  }
  function fireGun() {
    if(state.toolMode!=='gun'||state.toolAngle>0||state.playing)return;
    state.toolNote='';state.gunNote='';
    state.gunShot=C.pickGun(state.toolMechanism,state.gunStrength);state.gunProgress=0;
    // The jump is seen from the side.
    state.toolView='side';start('gunFire');
  }
  // ---- Bump key ----
  // Where the key may rest: out of the lock, or in it (all the way in,
  // pushed back a little by the springs).
  const bumpStops=()=>[0,1];
  const nearestStop=value=>bumpStops().reduce((a,b)=>Math.abs(b-value)<Math.abs(a-value)?b:a);
  let bumpDrag=null,bumpGesture=false;
  // Move the key to a stop. Taking it out of the lock also takes away the
  // turning force, which is applied through the key: every pin drops back.
  function setBumpP(value){
    if(state.toolMode!=='bump'||state.toolAngle>0||state.playing)return;
    const next=nearestStop(clamp(value,0,1));
    state.bumpNote='';state.gunShot=null;state.gunNote='';state.toolNote='';
    if(next===0&&state.bumpP>0&&state.toolMechanism.tension){
      const held=sampleMech().setCount>0;
      setToolMechanism(C.updateTool(state.toolMechanism,{type:'configure',tension:false}));
      if(held)state.toolNote='released';
    }
    state.bumpP=next;
  }
  function stepBump(direction){
    const stops=bumpStops(),i=stops.indexOf(nearestStop(state.bumpP));
    setBumpP(stops[clamp(i+direction,0,stops.length-1)]);
  }
  function toggleBumpInsert(){
    if(state.toolMode!=='bump'||state.toolAngle>0||state.playing)return;
    setBumpP(state.bumpP>0?0:1);render();
  }
  // Strike the head of the key. It works only on a key resting in the lock;
  // otherwise the status says why nothing happened.
  // Choose the key to compare. The key is taken out of the lock.
  function setBumpVariant(variant){
    if(state.toolMode!=='bump'||state.toolAngle>0||state.playing||state.bumpVariant===variant)return;
    setBumpP(0);state.bumpVariant=variant;render();
  }
  function strikeBump(){
    if(state.toolMode!=='bump'||state.toolAngle>0||state.playing)return;
    state.toolNote='';state.gunNote='';state.bumpNote='';
    const shot=C.bumpStrike(state.toolMechanism,state.gunStrength,state.bumpP,state.bumpVariant);
    if(shot.result==='notin'){state.gunShot=null;state.bumpNote=shot.result;render();return;}
    state.gunShot=shot;state.gunProgress=0;
    state.toolView='side';start('gunFire');
  }
  // How far the ring is squeezed during a strike (0 to 1 of BUMP_CRUSH): the
  // hammer squeezes it and the key moves in a little; then the ring pushes
  // the key back.
  function bumpSqueezeNow(){
    if(!(state.playing&&state.phase==='gunFire'&&state.gunShot&&state.bumpP===1))return 0;
    const T=C.GUN_TIMING,q=state.gunProgress,smooth=x=>x*x*(3-2*x);
    return q<=T.strike?smooth(q/T.strike):q<=T.hold?1:1-smooth((q-T.hold)/(1-T.hold));
  }
  // The pins with the bump key: the key pins rest on the key, and while a
  // strike moves, the driver pins jump as with the pick gun.
  function bumpPins(model){
    const p=state.bumpP,squeeze=bumpSqueezeNow(),keyPins=C.bumpSample(p,squeeze,state.bumpVariant).pins,shot=state.gunShot;
    const flying=shot&&state.playing&&state.phase==='gunFire'&&shot.result!=='kept';
    const pose=flying?C.gunPose(shot,state.gunProgress):null;
    const pins=model.pins.map((pin,i)=>{
      const lift=keyPins[i].lift,boundary=C.LENGTHS[i]+lift,set=!flying&&pin.set;
      const upperBottom=set?C.H:flying?Math.max(pose.bottoms[i],boundary):boundary,upperTop=upperBottom+C.TOP_LENGTH;
      return {...pin,lift,boundary,set,binding:false,overset:false,retainedOverset:false,aligned:Math.abs(boundary-C.H)<1e-9,
        upperBottom,upperTop,springLength:C.CEILING-upperTop,gap:set?Math.max(0,C.H-boundary):0};
    });
    // The hammer: how far it is from the head of the key (0 = touching).
    const q=flying||(shot&&state.playing&&state.phase==='gunFire')?state.gunProgress:1,T=C.GUN_TIMING;
    const hammer=q<=T.strike?1-q/T.strike:q<=2*T.strike?(q-T.strike)/T.strike:1;
    return {pins,needle:0,top:Boolean(pose&&pose.top),bumpP:p,squeeze,hammer};
  }
  function bumpValueText(model){
    const where=state.bumpP===0?U('鍵穴の外','outside the lock'):state.bumpP===1?U('鍵穴の中（バネに押されて少しだけ戻っている）','in the lock, pushed back a little by the springs'):U(`鍵穴に${Math.round(state.bumpP*100)}%入っている`,`${Math.round(state.bumpP*100)}% of the way in`);
    return where+U(`、上に残った上ピン${model.setCount}本`,`, ${model.setCount} driver ${model.setCount===1?'pin':'pins'} staying up`);
  }
  function resetGun() {
    // Like the pick's own start-over button: the turning force goes off too.
    pause();stopElec();state.toolAngle=0;state.toolView='side';state.gunShot=null;state.gunNote='';state.toolNote='';state.elecNote='';state.gunStrength='normal';
    state.bumpP=0;state.bumpNote='';state.bumpVariant='filed';
    state.toolInserted=0;state.toolLift=0;
    setToolMechanism(C.createToolState());state.toolOrder=[];
    state.phase='toolReady';state.toolPhase=state.phase;render();
  }
  function turnTool() {
    if(state.playing){if(['toolRotate','toolReturn'].includes(state.phase)){pause();render();}return;}
    if(state.toolAngle===0&&!sampleMech().canTurn)return;
    const back=state.toolAngle===35||(state.toolAngle>0&&state.phase==='toolReturn');
    // The pick (or the needle) is lowered before the plug starts to turn, and
    // the electric needle stops shaking.
    if(state.toolAngle===0){stopElec();state.elecNote='';state.toolLift=0;contactTool();}
    // The rotation is only visible from the front.
    state.toolView='front';start(back?'toolReturn':'toolRotate');
  }
  // A group of radio buttons: a click chooses one; the arrow keys move to the
  // next or previous choice and choose it, as in other radio groups.
  function radioGroup(values,idOf,choose) {
    values.forEach((value,i)=>{
      on(idOf(value),'click',()=>choose(value));
      on(idOf(value),'keydown',e=>{
        const step=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;
        const target=e.key==='Home'?0:e.key==='End'?values.length-1:step?(i+step+values.length)%values.length:null;
        if(target===null)return;
        e.preventDefault();
        if($(idOf(values[target])).disabled)return;
        choose(values[target]);$(idOf(values[target])).focus();
      });
    });
  }
  function selectKey(name,key,from='edit') { resetKey();state.key=[...key];state.preset=name;state.customFrom=from;state.keyNote=null;render(); }
  // After a tab change, start reading from the top of the new panel. The tab
  // row is sticky, so only a page scrolled past the header needs to move.
  function showPanelTop() {
    const top=document.querySelector('header').offsetHeight;
    if(window.scrollY>top)window.scrollTo(0,top);
  }
  function switchTab(tab,focus=false) {
    pause();if(tab!=='tool')stopElec();
    if(state.tab==='key')state.keyPhase=state.phase;
    if(state.tab==='tool')state.toolPhase=state.phase;
    state.tab=tab;
    if(tab==='key')state.phase=state.keyPhase;
    if(tab==='tool')state.phase=state.toolPhase;
    render();showPanelTop();if(focus)$('tab-'+tab).focus({preventScroll:true});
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
    on('help-open','click',()=>{pause();stopElec();render();$('help').showModal();$('help-close').focus();});
    on('help-close','click',()=>$('help').close());on('help','close',()=>$('help-open').focus());
    // A press on the dimmed page around the help closes it as well.
    on('help','click',e=>{const box=$('help').getBoundingClientRect();if(e.target===$('help')&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))$('help').close();});
    const tabs=TABS.map(tab=>tab[0]);
    tabs.forEach((tab,i)=>{on('tab-'+tab,'click',()=>switchTab(tab));on('tab-'+tab,'keydown',e=>{let target;if(e.key==='ArrowRight')target=tabs[(i+1)%tabs.length];if(e.key==='ArrowLeft')target=tabs[(i+tabs.length-1)%tabs.length];if(e.key==='Home')target=tabs[0];if(e.key==='End')target=tabs[tabs.length-1];if(target){e.preventDefault();switchTab(target,true);}});});
    Object.keys(presets).forEach(name=>on('key-'+name,'click',()=>selectKey(name,presets[name])));
    for(let i=0;i<5;i++){
      on('cut-'+i,'focus',()=>{if(state.playing){pause();render();}});
      on('cut-'+i,'change',e=>{const value=Number(e.target.value);if(!Number.isInteger(value)||value<1||value>5){e.target.value=state.key[i];return;}const key=[...state.key];key[i]=value;selectKey('custom',key);});
      on('compare-pin-'+i,'click',()=>{
        if(i===state.compareSelected)return;
        // Only one cut differs at a time: the earlier change goes back, and
        // the status says so.
        state.compareNote=state.comparison[state.compareSelected]===C.CORRECT[state.compareSelected]?null:state.compareSelected;
        state.comparison=[...C.CORRECT];state.compareSelected=i;render();
      });
    }
    on('key-action','click',moveKey);
    on('turn-action','click',turnPlug);
    on('view-toggle','click',e=>{const part=e.target.closest('#view-toggle [data-view]');state.view=part?part.dataset.view:state.view==='side'?'front':'side';if(state.view==='front')state.frontSeen=true;render();});
    on('tool-view-toggle','click',e=>{const part=e.target.closest('#tool-view-toggle [data-view]');state.toolView=part?part.dataset.view:state.toolView==='side'?'front':'side';render();});
    on('insertion','input',e=>{if(!canMoveKey())return;pause();setKeyInsertion(Number(e.target.value)/1000);render();});
    on('insertion','change',fullInsertion);
    on('reset','click',()=>{resetKey();render();});
    on('speed','change',e=>{state.speed=e.target.value;save('speed');});
    on('key-edit','toggle',e=>{state.open.edit=e.target.open;});
    on('key-slow','toggle',e=>{state.open.slow=e.target.open;});
    on('tool-reset','click',()=>{pause();state.toolInserted=0;state.toolLift=0;state.toolAngle=0;state.toolSelected=2;state.toolView='side';state.phase='toolInsert';state.toolPhase=state.phase;setToolMechanism(C.createToolState({security:lockSecurity()}));clearSecurityNotes();contactTool();render();
      // The button sits below the diagram. The page moves only when most of
      // the diagram is off screen, and only far enough to show it.
      const stage=$('tool-stage').getBoundingClientRect(),bar=document.querySelector('.tabs').getBoundingClientRect().bottom;
      if(Math.min(stage.bottom,window.innerHeight)-Math.max(stage.top,bar)<stage.height/2)window.scrollBy(0,stage.top-bar-4);});
    // The slider puts the pick under the current pin first, so it always works.
    on('tool-lift','input',e=>{
      if(state.toolMode!=='pick'||state.toolAngle>0||state.playing)return;finishToolDrag(true);
      if(state.toolInserted<1){state.toolInserted=1;state.phase='toolReady';state.toolPhase=state.phase;}
      let value=Number(e.target.value);
      // Under a finger the slider rests at the height where the driver pin
      // stays up, the same way the dragged pick does. Arrow keys move freely.
      const held=sliderHeld?catchHeight(state.toolSelected):null;
      if(held&&value>=held.stop-.15&&(held.last||value<=held.stop+.6))value=held.stop;
      state.toolLift=value;contactTool();render();
    });
    on('tool-lift','pointerdown',()=>{sliderHeld=true;});
    for(const type of ['pointerup','pointercancel','change','blur'])on('tool-lift',type,()=>{sliderHeld=false;});
    on('tool-release','click',()=>{finishToolDrag(false);lowerPick();render();});
    on('tool-tension','change',e=>configureTool({tension:e.target.checked}));
    // The hint changes only what is shown, never the pins or the plug.
    on('tool-hint','change',e=>{state.hint=e.target.checked;renderTool();});
    on('tool-direction','change',e=>configureTool({direction:e.target.value}));
    on('tool-layout','change',e=>configureTool({layout:e.target.value}));
    on('tool-turn','click',turnTool);
    radioGroup(['pick','gun','electric','bump'],value=>'tool-mode-'+value,setToolMode);
    on('bump-insert','click',toggleBumpInsert);
    on('bump-strike','click',strikeBump);
    radioGroup(['weak','normal','strong'],value=>'gun-'+value,setGunStrength);
    radioGroup(['filed','thick','tipless'],value=>'bump-'+value,setBumpVariant);
    radioGroup(['normal','spool','mushroom'],value=>'lock-'+value,setLockType);
    on('elec-insert','click',toggleElecInsert);
    on('elec-switch','click',()=>setElecOn(!state.elecOn));
    on('gun-fire','click',fireGun);
    on('gun-reset','click',resetGun);
    on('gun-speed','change',e=>{state.speed=e.target.value;save('speed');});
    on('gun-slow','toggle',e=>{state.open.gunSlow=e.target.open;});
    on('tool-top-fold','toggle',e=>{state.open.top=e.target.open;});
    on('tool-slow','toggle',e=>{state.open.toolSlow=e.target.open;});
    on('tool-notes','toggle',e=>{state.open.notes=e.target.open;});
    on('tool-legend','toggle',e=>{state.open.legend=e.target.open;});
    on('key-legend','toggle',e=>{state.open.keyLegend=e.target.open;});
    on('compare-legend','toggle',e=>{state.open.compareLegend=e.target.open;});
    bindKeyDiagram();bindToolDiagram();
    const editComparison=delta=>{const i=state.compareSelected,value=clamp(state.comparison[i]+delta,1,5);state.comparison=[...C.CORRECT];state.comparison[i]=value;state.compareNote=null;render();};
    on('cut-lower','click',()=>editComparison(-1));on('cut-higher','click',()=>editComparison(1));on('cut-correct','click',()=>{state.comparison=[...C.CORRECT];state.compareNote=null;render();});
    on('transfer','click',()=>{
      // An unchanged key is key B. Anything else arrives as a key the user made.
      const same=state.comparison.every((value,i)=>value===C.CORRECT[i]);
      const i=state.compareSelected,difference=state.comparison[i]-C.CORRECT[i];
      selectKey(same?'B':'custom',state.comparison,'compare');state.selected=i;state.keyPhase='insert';
      // The key tab says which key this is and what to do with it.
      state.keyNote=same?null:{pin:i,steps:Math.abs(difference),low:difference<0};
      switchTab('key',true);
      // Arrive with the diagram and both buttons on screen. When they fit
      // from the very top of the page, start there.
      if($('turn-action').getBoundingClientRect().bottom+window.scrollY<=window.innerHeight)window.scrollTo(0,0);
    });
    bindQuiz();
  }
  function showCard(number) {
    const card=$('theory-'+number);
    card.scrollIntoView({block:'start'});card.focus({preventScroll:true});
  }
  function bindQuiz() {
    globalThis.PinContent.quiz(state.lang).forEach((answer,q)=>{
      for(let j=0;j<3;j++)on(`quiz-opt-${q}-${j}`,'click',()=>{
        const record=state.quiz[q];
        if(record.right||record.wrong.includes(j))return;
        if(j===answer.correct){record.right=true;record.first=record.wrong.length===0;}
        else record.wrong.push(j);
        renderQuiz();
        // The visible message is switched with CSS; this one is read aloud.
        $('quiz-feedback-'+q).textContent=$('quiz-q-'+q).querySelector(record.right?'.quiz-right':'.quiz-wrong span').textContent;
      });
      on('quiz-review-'+q,'click',event=>{event.preventDefault();state.reviewPath=[{card:answer.card,q}];switchTab('learn');renderQuiz();showCard(answer.card);});
    });
    on('quiz-reset','click',()=>{
      state.quiz.forEach((record,q)=>{
        record.wrong=[];record.right=false;record.first=false;
        $('quiz-feedback-'+q).textContent='';
      });
      state.reviewPath=[];renderQuiz();
      $('quiz-title').scrollIntoView({block:'start'});$('quiz-title').focus({preventScroll:true});
    });
    // Links from one card to another, and the way back from a card to the
    // question it was opened from.
    on('panel-learn','click',event=>{
      const link=event.target.closest('a[href^="#"]');
      if(!link||link.classList.contains('quiz-review'))return;
      if(link.classList.contains('quiz-back')){
        event.preventDefault();
        const back=state.reviewPath.pop();
        if(!back)return;
        renderQuiz();
        if(back.from)showCard(back.from);
        else{switchTab('quiz');const item=$('quiz-q-'+back.q);item.scrollIntoView({block:'start'});item.focus({preventScroll:true});}
      }else if(link.getAttribute('href')==='#panel-quiz'){
        event.preventDefault();
        switchTab('quiz');$('quiz-title').focus({preventScroll:true});
      }else if(/^#theory-\d\d$/.test(link.getAttribute('href'))){
        event.preventDefault();
        const number=link.getAttribute('href').slice(8),from=link.closest('.theory-card')?.id.slice(7);
        const path=state.reviewPath;
        // Following a link in an unrelated card starts a fresh path.
        if(!from||path[path.length-1]?.card!==from)path.length=0;
        if(from){
          // A link back to an earlier card closes a loop. Keep each card only once.
          const previous=path.findIndex(step=>step.from===number);
          if(previous<0)path.push({card:number,from});
          else path.length=previous;
        }
        renderQuiz();showCard(number);
      }
    });
  }
  function renderQuiz() {
    globalThis.PinContent.quiz(state.lang).forEach((answer,q)=>{
      const record=state.quiz[q];
      $('quiz-q-'+q).dataset.result=record.right?'right':record.wrong.length?'wrong':'none';
      for(let j=0;j<3;j++){
        const option=$(`quiz-opt-${q}-${j}`),right=record.right&&j===answer.correct,wrong=record.wrong.includes(j);
        option.setAttribute('aria-pressed',right);
        option.setAttribute('aria-disabled',wrong||record.right);
        option.dataset.mark=right?'right':wrong?'wrong':'none';
        // A mark as well as a color: a circle or check for right, a cross for wrong.
        setText(`quiz-mark-${q}-${j}`,right?U('○','✓'):wrong?'×':'');
        setText(`quiz-note-${q}-${j}`,right?U('（正解）',' (correct)'):wrong?U('（ちがう）',' (not this one)'):'');
      }
    });
    const total=state.quiz.length,solved=state.quiz.filter(record=>record.right).length,first=state.quiz.filter(record=>record.first).length;
    setText('quiz-score',solved<total?U(`正解した問題：${solved}/${total}問`,`Solved: ${solved} of ${total}`):
      U(`1回目の答えで正解：${total}問中${first}問`,`Right on the first try: ${first} of ${total}`)+(first===total?U('。全問正解です。','. A perfect score.'):''));
    const back=state.reviewPath[state.reviewPath.length-1];
    for(let n=1;n<=globalThis.PinContent.cardCount;n++){
      const number=String(n).padStart(2,'0'),show=back?.card===number;
      $('theory-back-'+number).hidden=!show;
      if(show)setText('theory-back-'+number,back.from?U(`カード${back.from}に戻る`,`Back to card ${back.from}`):U(`問${back.q+1}に戻る`,`Back to question ${back.q+1}`));
    }
  }

  // Title, up to three sentences, and an "aha" note for the comparison tab.
  function compareStatus() {
    const i=state.compareSelected,n=i+1,value=state.comparison[i],correct=C.CORRECT[i],length=C.LENGTHS[i],sum=value+length;
    const total=U(nw(`鍵山の高さ${value}`)+nw(`＋下ピンの長さ${length}`)+nw(`＝${sum}。`),nw(`Cut height ${value}`)+' '+nw(`+ key-pin length ${length}`)+' '+nw(`= ${sum}.`)+' ');
    if(value===correct){
      const back=state.compareNote===null?'':U(`${state.compareNote+1}番の鍵山は元に戻しました。変えられるのは1か所だけです。`,`Cut ${state.compareNote+1} is back to its original height. Only one cut can be changed at a time. `);
      const next=value===5?U(`${n}番の鍵山は、いちばん高い5です。低くするほうだけ試せます。`,`Cut ${n} is already 5, the highest. You can only lower it.`):
        value===1?U(`${n}番の鍵山は、いちばん低い1です。高くするほうだけ試せます。`,`Cut ${n} is already 1, the lowest. You can only raise it.`):
        back?U(`次は${n}番の鍵山を変えてみてください。`,`Now try changing cut ${n}.`):
        U(`いまは合う鍵と同じ形です。上のボタンで、${n}番の鍵山を1段変えてみてください。`,`Right now this key is the same as the matching key. Use the buttons above to change cut ${n} by one step.`);
      return {tone:'',title:U('そろったピン：5/5本','Lined-up pins: 5/5'),body:back+next,
        aha:total+U('この10が、シアラインの高さです。','That 10 is the height of the shear line.')};
    }
    const low=value<correct,steps=Math.abs(value-correct),off=Math.abs(sum-C.H),step=steps>1?'steps':'step';
    return {tone:'warn',title:U('変えた鍵でそろったピン：4/5本','Lined-up pins with the changed key: 4/5'),
      body:low?U(`${n}番の鍵山が合う鍵より${steps}段低く、上ピンを押し上げきれません。青い上ピンがシアラインをまたぐので、ほかの4本がそろっていても内筒は回りません。`,`Cut ${n} is ${steps} ${step} too low. The blue driver pin stays across the shear line, so the plug cannot turn, even with the other four lined up.`):
        U(`${n}番の鍵山が合う鍵より${steps}段高く、下ピンを押し上げすぎています。橙の下ピンがシアラインをまたぐので、ほかの4本がそろっていても内筒は回りません。`,`Cut ${n} is ${steps} ${step} too high. The orange key pin is pushed across the shear line, so the plug cannot turn, even with the other four lined up.`),
      aha:total+(low?U(`10に${off}足りません。`,`That is ${off} short of 10.`):U(`10を${off}超えています。`,`That is ${off} more than 10.`))};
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
      body:U('内筒が回りました（この模型では35°まで回ります）。上ピンとバネは外筒に残っています。実物では、内筒の奥の部品が動いて扉が開きます。','The plug has turned (35° at most in this model). The driver pins and springs stay in the housing. In a real lock, a part behind the plug moves and the door opens.'),
      aha:U('いまは鍵を抜けません。下ピンの真上が外筒の壁になり、ピンが上へ動けないからです。','The key cannot come out now. The housing wall is right above each key pin, so the pins cannot move up.')};
    if(state.angle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('鍵と下ピンは、内筒と一緒に回ります。','The key and the key pins turn together with the plug.'),aha:''};
    if(state.insertion===0&&state.preset==='custom'&&state.keyNote){
      const note=state.keyNote,n=note.pin+1;
      return {tone:'',title,
        body:U(`「鍵を比べる」で${n}番の鍵山を${note.steps}段${note.low?'低く':'高く'}した鍵です。図の鍵を右へ動かすか、「鍵を入れる」を押してください。`,`This is the key from “Compare keys,” with cut ${n} ${note.low?'lowered':'raised'} by ${note.steps} ${note.steps>1?'steps':'step'}. Move the key in the diagram to the right, or press “Insert key.”`),
        aha:U('どのピンが内筒を止めるでしょうか。','Which pin will stop the plug?')};
    }
    if(state.insertion===0)return {tone:'',title,
      body:U('鍵がないとき、青い上ピン5本が紫の点線（シアライン）をまたいでいます。この5本が、かんぬき（扉が開かないように通す横棒）の役目をして、内側の筒（内筒）は回りません。','With no key, five blue driver pins sit across the purple dashed line (the shear line). These five act as bolts (bars that hold a door shut), so the inner cylinder (the plug) cannot turn.'),
      aha:U('鍵は何かを押し開けるのではありません。5本のかんぬきを同時にどかす道具です。','A key does not push anything open. It is a tool that moves all five bolts out of the way at once.')};
    if(state.insertion<1)return {tone:'',title,
      body:U('鍵のギザギザに沿って、ピンが上下しています。ピンが乗る所を「鍵山」と呼びます。','The pins rise and fall along the teeth of the key. The part of a tooth where a pin rests is called a cut.'),
      aha:U('鍵が奥に着くまでに、5つの鍵山がすべて1番のピンの下を通ります。','By the time the key reaches the back, all five cuts have passed under pin 1.')};
    const sum=i=>`${state.key[i]}${U('＋','+')}${C.LENGTHS[i]}`;
    if(model.allAligned){
      if(state.phase==='ready'){
        const rest=['A','C'].filter(name=>!state.tried[name]);
        return {tone:'',title,body:U('元の位置に戻りました。鍵を抜けます。','The plug is back where it started. You can pull the key out.'),
          aha:!rest.length?U('3本とも試しました。「鍵を比べる」のタブでは、鍵山を1か所ずつ変えて確かめられます。','You have tried all three keys. In the “Compare keys” tab, you can change one cut at a time and check.'):
            U(`次は${rest.map(name=>'鍵'+name).join('と')}を試してください。どのピンが内筒を止めるでしょうか。`,`Try ${rest.map(name=>'key '+name).join(' and ')} next. Which pin will stop the plug?`)};
      }
      return {tone:'',title,
        body:U('5本とも、上ピンと下ピンの切れ目がシアラインにそろいました。かんぬきがなくなったので、内筒を回せます。','On all five, the break between the driver pin and the key pin now lines up with the shear line. No bolt is left, so the plug can turn.'),
        aha:U(`1段を1と数えると、鍵山の高さ＋下ピンの長さは5か所とも10です（1番から順に${state.key.map((v,i)=>nw(sum(i))).join('、')}）。鍵山が高い所ほど、下ピンは短くなっています。`,`Counting one step as 1, cut height plus key-pin length is 10 at every pin (from pin 1: ${state.key.map((v,i)=>nw(sum(i))).join(', ')}). A higher cut has a shorter key pin.`)};
    }
    const wrong=model.pins.filter(pin=>!pin.aligned);
    const low=wrong.filter(pin=>pin.blocker==='upper').map(pin=>pin.index-1),high=wrong.filter(pin=>pin.blocker==='lower').map(pin=>pin.index-1);
    const count=model.alignedCount,many=list=>list.length>1;
    const where=list=>list.length===5?U('5か所とも','all five pins'):U(pinNames(list)+'の',pinNames(list));
    const still=count>1?U(`ほかの${count}本がそろっていても、内筒は回りません。`,`The plug cannot turn, even with the other ${['','one','two','three','four'][count]} lined up.`):U('内筒は回りません。','The plug cannot turn.');
    const body=!high.length?U(`${where(low)}鍵山が低く、上ピンを押し上げきれません。青い上ピンがシアラインをまたいだままなので、${still}`,`The key is too low at ${where(low)}, so the blue driver ${many(low)?'pins stay':'pin stays'} across the shear line. ${still}`):
      !low.length?U(`${where(high)}鍵山が高く、下ピンを押し上げすぎています。橙の下ピンがシアラインをまたいでいるので、${still}`,`The key is too high at ${where(high)}, so the orange key ${many(high)?'pins are':'pin is'} pushed across the shear line. ${still}`):
      U(`${pinNames(low)}の鍵山が低く、上ピンがシアラインをまたいだままです。${pinNames(high)}の鍵山は高く、下ピンがシアラインをまたいでいます。`,`The key is too low at ${pinNames(low)}, so the driver ${many(low)?'pins stay':'pin stays'} across the shear line. It is too high at ${pinNames(high)}, so the key ${many(high)?'pins are':'pin is'} pushed across it.`);
    const total=i=>state.key[i]+C.LENGTHS[i],each=wrong.map(pin=>pin.index-1);
    const aha=each.length>2?U('鍵山の高さと下ピンの長さを足して、ぴったり10になる所だけがそろいます。','A pin lines up only where cut height plus key-pin length is exactly 10.'):
      U(`鍵山の高さと下ピンの長さの合計は、${each.map(i=>`${i+1}番が${nw(`${sum(i)}＝${total(i)}`)}`).join('、')}です。ぴったり10のときだけそろいます。`,`Cut height plus key-pin length: ${each.map(i=>`pin ${i+1} is ${nw(`${sum(i)}=${total(i)}`)}`).join(', ')}. Only a total of exactly 10 lines up.`);
    return {tone:'warn',title,body,aha};
  }
  function render() {
    const model=C.sample(state.key,state.insertion), turning=state.angle>0, keyMovable=canMoveKey();
    const draw={key:state.key,insertion:state.insertion,angle:state.angle,selected:state.selected,lang:state.lang,keyInteractive:keyMovable,
      crop:!wide.matches,tall:small.matches,tight:narrow.matches,large:true,markSelected:wide.matches||state.frontSeen,showBlockers:state.insertion===1,hint:state.insertion===0&&keyMovable&&!state.playing};
    const panel=$('panel-key');
    panel.dataset.insertion=state.insertion;panel.dataset.angle=state.angle;panel.dataset.phase=state.phase;panel.dataset.playing=state.playing;panel.dataset.aligned=model.alignedCount;
    TABS.forEach(([tab])=>{$('panel-'+tab).hidden=tab!==state.tab;$('tab-'+tab).setAttribute('aria-selected',state.tab===tab);$('tab-'+tab).tabIndex=state.tab===tab?0:-1;});
    for(const name of Object.keys(presets)){
      $('key-'+name).setAttribute('aria-pressed',state.preset===name);$('key-'+name).disabled=!keyMovable;
      setText('key-result-'+name,state.tried[name]?keyResult(presets[name]):U('まだ試して​いません','Not tried yet'));
      $('key-'+name).dataset.tried=state.tried[name];
    }
    $('key-custom').hidden=state.preset!=='custom';setText('key-custom-cuts',state.key.join(U('・','-')));
    setText('key-custom-name',state.customFrom==='compare'?U('変えた鍵','Changed key'):U('作った鍵','Your key'));
    if(previewKey!==state.key.join()){previewKey=state.key.join();D.renderKey($('key-edit-shape'),state.key,U('いまの鍵の形','The shape of the key now'));}
    state.key.forEach((v,i)=>{$('cut-'+i).value=v;$('cut-'+i).disabled=!keyMovable;$('compare-pin-'+i).setAttribute('aria-pressed',state.compareSelected===i);});
    $('insertion').value=Math.round(state.insertion*1000);$('insertion').disabled=!keyMovable;
    $('insertion-value').textContent=Math.round(state.insertion*100)+'%';
    $('speed').value=state.speed;$('gun-speed').value=state.speed;
    const status=keyStatus(model);
    // While the key or the plug is moving the text changes many times; it is
    // read aloud once, when the movement has stopped.
    $('key-status').setAttribute('aria-live',state.playing||keyDrag?'off':'polite');
    setText('alignment',status.title);setText('reason',status.body);setRich('aha-text',status.aha);$('aha').hidden=!status.aha;
    $('key-status').classList.toggle('warn',status.tone==='warn');$('key-status').classList.toggle('open',status.tone==='open');
    // Two buttons carry the whole sequence. While something moves, the button
    // that started it becomes "Stop"; the next step is the filled button.
    const moving=state.playing&&['insert','withdraw'].includes(state.phase),rotating=state.playing&&['rotate','return'].includes(state.phase);
    const turnBack=state.angle===35||(turning&&state.phase==='return');
    setText('key-action',moving?U('止める','Stop'):keyDirection()==='withdraw'?U('鍵を抜く','Pull key out'):U('鍵を入れる','Insert key'));
    $('key-action').disabled=!keyMovable;
    setText('turn-action',rotating?U('止める','Stop'):turnBack?U('元に戻す','Turn back'):U('内筒を回す','Turn the plug'));
    // The button stays focusable while it cannot be used, so the reason
    // under it is read together with its name.
    const turnLocked=!model.canTurn||moving;
    $('turn-action').setAttribute('aria-disabled',String(turnLocked));$('turn-action').dataset.locked=turnLocked;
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
      const i=state.compareSelected,value=state.comparison[i],changed=value!==C.CORRECT[i];
      D.renderFront($('compare-correct'),{key:C.CORRECT,insertion:1,angle:0,selected:i,lang:state.lang,compact:true,tight:narrow.matches});
      D.renderFront($('compare-edited'),{key:state.comparison,insertion:1,angle:0,selected:i,lang:state.lang,compact:true,tight:narrow.matches,showBlockers:true});
      const cut=height=>U(`${i+1}番の鍵山：${height}`,`Cut ${i+1}: ${height}`);
      setText('compare-value-correct',cut(C.CORRECT[i]));setText('compare-value-edited',cut(value));
      setText('compare-edited-name',changed?U('変えた鍵','Changed key'):U('変える鍵','Key to change'));
      const compared=compareStatus();
      setText('compare-title',compared.title);setText('compare-body',compared.body);setRich('compare-aha-text',compared.aha);
      $('compare-status').classList.toggle('warn',compared.tone==='warn');
      const panel=$('panel-compare');panel.dataset.pin=i+1;panel.dataset.value=value;panel.dataset.changed=changed;
      // A disabled button drops the keyboard focus; hand it to the chosen number.
      const limits={'cut-lower':value<=1,'cut-higher':value>=5,'cut-correct':!changed};
      for(const id of Object.keys(limits)){
        if(limits[id]&&document.activeElement===$(id))$('compare-pin-'+i).focus({preventScroll:true});
        $(id).disabled=limits[id];
      }
      $('transfer').classList.toggle('primary',changed);
    }
    if(state.tab==='tool')renderTool();
  }
  // Title, up to three sentences, and an optional "aha" note for the pick gun.
  function gunStatus(model) {
    const count=U(`上に残った上ピン：${model.setCount}/5本`,`Driver pins staying up: ${model.setCount}/5`);
    const shot=state.gunShot;
    if(state.toolAngle===35)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('鍵を使わずに内筒が回りました。','The plug has turned without a key.'),
      aha:U('実物の錠前には、ピンの形を変えるなどして、この開け方を難しくしたものがあります。','Some real locks make this harder, for example by using specially shaped pins.')};
    if(state.toolAngle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('下ピンは、内筒と一緒に回ります。上ピンとバネは外筒に残っています。','The key pins turn together with the plug. The driver pins and springs stay in the housing.'),aha:''};
    if(state.playing&&state.phase==='gunFire')return {tone:'',title:U('引き金を引きました','Trigger pulled'),
      body:U('針が5本の下ピンを下からたたきました。下ピンはほとんど動かず、上ピンだけが跳ね上がります。','The needle has struck all five key pins from below. The key pins hardly move, and only the driver pins jump up.'),aha:''};
    if(state.toolNote==='returned')return {tone:'',title:count,
      body:U('元の位置に戻りました。回す力もなくなったので、上ピンは5本とも下がりました。','The plug is back where it started. The turning force is gone too, so all five driver pins have dropped back.'),aha:''};
    if(state.toolNote==='released')return {tone:'',title:count,
      body:U('回す力を切ったので、ピンはすべて元に戻りました。もう一度スイッチを入れて、最初からやり直してください。','The turning force is off, so every pin has dropped back. Switch it on again and start over.'),aha:''};
    if(state.gunNote==='strength')return {tone:'',title:count,
      body:U('強さを変えたので、上に残っていた上ピンは元に戻りました。もう一度、引き金を引いてください。','The strength has changed, so the driver pins that stayed up have dropped back. Pull the trigger again.'),aha:''};
    if(shot&&shot.result==='kept')return {tone:'',title:count,
      body:U('上ピンは、もう5本とも上に残っています。下ピンとの間にすきまがあるので、針でたたいても上ピンまで届きません。「内筒を回す」で開けられます。','All five driver pins have already stayed up. There is a gap between them and the key pins, so the strike does not reach them. Press “Turn the plug” to open the lock.'),aha:''};
    if(shot){
      // The strength is shown on its button, so the text gives the height.
      const jump=shot.jump;
      if(shot.result==='set')return {tone:'',title:count,
        body:U(`上ピンが${jump}段跳ね、5本とも一度にシアラインを越えました。その一瞬に内筒がわずかに回り、上ピンが上に残りました。「内筒を回す」で開けられます。`,`The driver pins jumped ${jump} steps, and all five passed the shear line at the same moment. In that instant the plug turned a tiny bit, and they stayed up. Press “Turn the plug” to open the lock.`),
        aha:U(`上ピンが越えるのに要る高さ${C.GUN_NEEDED.join('・')}は、合う鍵の鍵山の高さと同じです。`,`The heights the driver pins must rise, ${C.GUN_NEEDED.join(', ')}, are the cut heights of the matching key.`)};
      if(shot.result==='dropped')return {tone:'',title:count,
        body:U('上ピンは跳ねましたが、回す力がないので、バネに押されて元に戻りました。上のスイッチでテンション（回す力）をかけてから、もう一度引き金を引いてください。','The driver pins jumped, but with no turning force the springs pushed them back down. Switch on the tension (a turning force) above, then pull the trigger again.'),
        aha:U('跳ねた上ピンを上に残すのは、回す力でわずかに回った内筒のふちです。','What keeps a jumping driver pin up is the edge of the plug, turned a tiny bit by the turning force.')};
      const short=shot.missed,many=short.length>1;
      const sums=short.map(i=>U(`${i+1}番が${nw(`${C.LENGTHS[i]}＋${jump}＝${C.LENGTHS[i]+jump}`)}`,`pin ${i+1}: ${nw(`${C.LENGTHS[i]}+${jump}=${C.LENGTHS[i]+jump}`)}`)).join(U('、','; '));
      return {tone:'warn',title:U(`越えきれなかった上ピン：${pinNames(short)}`,`Driver ${many?'pins':'pin'} that fell short: ${short.map(i=>i+1).join(', ')}`),
        body:U(`上ピンは${jump}段跳ねましたが、${pinNames(short)}はシアラインに届かず、内筒と外筒をまたいだままでした。そのため内筒は回れず、越えた上ピンも上に残らずに、5本とも戻りました。`,`The driver pins jumped ${jump} steps, but ${pinNames(short)} did not reach the shear line and stayed across the plug and the housing. So the plug could not turn, and the others did not stay up either: all five dropped back.`),
        aha:U(`上ピンの下端は、${sums}で、シアラインの10に届きません。`,`Bottom of the driver ${many?'pins':'pin'}: ${sums}. That is short of the shear line at 10.`)};
    }
    if(!model.tension)return {tone:'',title:count,
      body:U('まず、上のスイッチでテンション（回す力）をかけてください。図に紫のテンションレンチが出ます。そのあと強さを選んで「引き金を引く」を押すと、針が5本の下ピンを下からたたきます。','First, switch on the tension (a turning force) above. A purple tension wrench appears in the diagram. Then choose a strength and press “Pull the trigger,” and the needle strikes all five key pins from below.'),aha:''};
    return {tone:'',title:count,
      body:U('回す力がかかりました。強さを選んで「引き金を引く」を押してください。上ピンが5本とも一度にシアラインを越えれば、上に残ります。','The turning force is on. Choose a strength and press “Pull the trigger.” If all five driver pins pass the shear line at the same moment, they stay up.'),
      aha:U('ニュートンのゆりかごと同じで、たたかれた下ピンはほとんど動かず、勢いが上ピンへ移ります。','As in a Newton’s cradle, the struck key pins hardly move, and their push passes on to the driver pins.')};
  }
  // Whether the pin pinched right now is shown. The hint switch belongs to
  // the pick only; the other tools always show what they show.
  const showsPinched=()=>state.hint||state.toolMode!=='pick';
  // Title, up to three sentences, and an optional "aha" note for the pick tab.
  function toolStatus(model) {
    // With the hint off, no sentence names the pin pinched right now.
    const hint=state.hint;
    const count=U(`上に残った上ピン：${model.setCount}/5本`,`Driver pins staying up: ${model.setCount}/5`);
    const name=i=>U(`${i+1}番`,`pin ${i+1}`),Name=i=>U(`${i+1}番`,`Pin ${i+1}`);
    if(state.toolAngle===35)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('鍵を使わずに内筒が回りました。','The plug has turned without a key.'),
      aha:U('実物の錠前には、ピンの形を変えたり穴のずれを小さくしたりして、この開け方を難しくしたものがあります。','Some real locks make this harder by using specially shaped pins and by keeping the hole offsets very small.')};
    if(state.toolAngle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('下ピンは、内筒と一緒に回ります。上ピンとバネは外筒に残っています。','The key pins turn together with the plug. The driver pins and springs stay in the housing.'),aha:''};
    const chosen=state.toolSelected,under=state.toolInserted===1,lifted=under&&state.toolLift>0;
    if(!model.tension){
      // With the hint on, say that no pin is pinched, since nothing is marked.
      const none=hint?U('テンションをかけていないので、挟まれているピンはありません。','No tension is applied, so no pin is pinched.'):'';
      if(state.toolNote==='returned')return {tone:'',title:count,
        body:U('元の位置に戻りました。回す力もなくなったので、上ピンは5本とも下がりました。','The plug is back where it started. The turning force is gone too, so all five driver pins have dropped back.')+(none&&U('',' ')+none),
        aha:U('回す向きや穴のずれ方を変えると、挟まれる順番が変わります。下の「なぜ1本だけ挟まれるの？」で試せます。','A different turning direction or hole offset pattern changes the order. Try it under “Why is only one pin pinched?” below.')};
      if(state.toolNote==='released')return {tone:'',title:count,
        body:U('回す力を切ったので、ピンはすべて元に戻りました。もう一度スイッチを入れて、最初からやり直してください。','The turning force is off, so every pin has dropped back. Switch it on again and start over.'),aha:none};
      if(state.toolNote==='dropped')return {tone:'',title:count,
        body:U('ピックを下げると、ピンは元に戻りました。上のスイッチで回す力をかけてから、もう一度押し上げてください。','When the pick went down, the pin dropped back. Switch on the turning force above, then push the pin up again.'),aha:none};
      if(lifted)return {tone:'',title:count,
        body:U('回す力をかけていないので、ピックを下げるとピンは元に戻ります。上のスイッチで回す力をかけてください。','No turning force is applied, so the pin drops back when the pick is lowered. Switch on the turning force above.'),aha:none};
      if(under)return {tone:'',title:count,
        body:U(`ピックの先が${name(chosen)}のピンの下に入りました。ピンを上に残すには、回す力が必要です。上のスイッチで回す力をかけてください。`,`The tip of the pick is now under ${name(chosen)}. A driver pin stays up only with a turning force. Switch on the turning force above.`),aha:none};
      return {tone:'',title:count,
        body:U('まず、上のスイッチでテンション（回す力）をかけてください。図に紫のテンションレンチが出て、内筒に回す力がかかります。そのあと番号の丸を押してピックを入れ、ピンを押し上げます。','First, switch on the tension (a turning force) above. A purple tension wrench appears in the diagram and applies a turning force to the plug. Then select a numbered circle to put the pick in, and push the pin up.'),aha:none};
    }
    const over=model.pins.filter(pin=>pin.retainedOverset).map(pin=>pin.index-1);
    if(over.length)return {tone:'warn',title:U('上げすぎです','Lifted too far'),
      body:U(`${pinNames(over)}の下ピンがシアラインをまたぎました。鍵山が高すぎる鍵と同じ止まり方です。回す力をいったん切ると、すべてのピンが戻ります。`,`Key ${pinNames(over)} ${over.length>1?'are':'is'} now across the shear line. A key with a cut that is too high gets stopped the same way. Switch the turning force off and every pin drops back.`),aha:''};
    if(model.canTurn)return {tone:'',title:count,
      body:U('かんぬき（内筒を止めていた上ピン）がなくなりました。鍵がなくても内筒を回せます。','The bolts (the driver pins that stopped the plug) are out of the way. The plug can turn without a key.'),
      aha:state.toolOrder.length===5?U(`挟まれた順番は、${state.toolOrder.map(name).join('→')}でした。この順番は、穴のずれ方と回す向きで決まります。`,`The pins were pinched in the order ${state.toolOrder.map(i=>i+1).join(' → ')}. The hole offsets and the turning direction decide that order.`):''};
    const binding=model.bindingIndex;
    // A lock whose driver pin 2 is a spool or a mushroom pin.
    const sp=model.securityIndex,dropped=state.toolDropped;
    if(sp!==null&&model.caught){
      const kind=model.security==='spool'?U('スプールピン','a spool pin'):U('マッシュルームピン','a mushroom pin');
      if(model.counter)return {tone:'',title:U('内筒が押し戻されています','The plug is being pushed back'),
        body:U(`${name(sp)}のくびれの下の太い所がシアラインに来て、内筒を押し戻しています（カウンターローテーション）。`,`The wide part below the waist of pin ${sp+1} is at the shear line and pushes the plug back (counter-rotation).`)+
          (dropped.length?U(`${pinNames(dropped)}の上ピンが落ちました。`,` Driver ${pinNames(dropped)} dropped.`):'')+
          U('このまま押し上げます。',' Keep pushing it up.'),
        aha:model.security==='spool'?U('スプールは段なので、一度に戻ります。','A spool pin has a step, so the plug goes back at once.'):U('マッシュルームは斜めで、少しずつ戻ります。','A mushroom pin has a slope, so the plug goes back bit by bit.')};
      if(binding===sp&&lifted&&chosen===sp)return {tone:'',title:count,
        body:U(`${name(sp)}を押し上げています。くびれの下の太い所がシアラインに来ると、内筒が押し戻されます。`,`You are pushing pin ${sp+1} up. When the wide part below the waist reaches the shear line, the plug is pushed back.`),aha:''};
      if(binding===sp&&hint)return {tone:'',title:count,
        body:U(`${name(sp)}は${kind}で、くびれがシアラインに引っかかっています（フォールスセット）。内筒は少し回りましたが、開きません。${name(sp)}をさらに押し上げます。`,`Pin ${sp+1} is ${kind}, and its waist is caught at the shear line (a false set). The plug has turned a little, but it does not open. Push pin ${sp+1} further up.`),
        aha:U('上に残ったときと見分けにくい止まり方です。','This is hard to tell from a pin that stayed up.')};
      if(state.toolLastCaught===sp&&chosen===sp)return {tone:'',title:count,
        body:hint?U(`${name(sp)}のくびれがシアラインに来て、内筒がわずかに回りました（フォールスセット）。上ピンはまだシアラインをまたいだままで、次は${name(binding)}が挟まれました。`,`The waist of driver pin ${sp+1} reached the shear line, and the plug turned a tiny bit (a false set). The driver pin is still across the shear line, and ${name(binding)} is pinched next.`):
          U(`${name(sp)}のくびれがシアラインに来て、内筒がわずかに回りました（フォールスセット）。上ピンは、まだシアラインをまたいだままです。`,`The waist of driver pin ${sp+1} reached the shear line, and the plug turned a tiny bit (a false set). The driver pin is still across the shear line.`),
        aha:U('上に残ったときと同じく、内筒が回ります。','The plug turns just as when a pin stays up.')};
      if(chosen===sp&&lifted)return {tone:'',title:count,
        body:U(`${name(sp)}は、くびれがシアラインに引っかかったままです。`,`The waist of pin ${sp+1} is still caught at the shear line.`)+(hint?U(`いま挟まれているのは${name(binding)}です。`,` The pinched one right now is ${name(binding)}.`):''),aha:''};
    }
    if(binding===null)return {tone:'',title:count,body:U('上に残っていない上ピンがあるので、まだ回せません。','A driver pin has not stayed up yet, so the plug cannot turn.'),aha:''};
    const passed=sp===chosen?U('くびれを越えて切れ目がシアラインに届くと、ふつうのピンと同じく上に残ります。','Once the break passes the waist and reaches the shear line, the pin stays up like a standard pin.'):'';
    if(state.toolLastSet===chosen&&model.pins[chosen].set&&lifted)return {tone:'',title:count,
      body:U(`${name(chosen)}の上ピンがシアラインの上に残りました。ここでピックを下げます。上ピンは落ちずに残ります。`,`Driver pin ${chosen+1} stayed above the shear line. Lower the pick now. The driver pin stays where it is.`),aha:passed};
    if(state.toolLastSet===chosen&&model.pins[chosen].set)return {tone:'',title:count,
      body:hint?U(`${name(chosen)}の上ピンがシアラインの上に残りました。内筒がわずかに回り、次は${name(binding)}が挟まれました。`,`Driver pin ${chosen+1} stayed above the shear line. The plug turned a tiny bit, and ${name(binding)} is pinched next.`):
        U(`${name(chosen)}の上ピンがシアラインの上に残りました。内筒がわずかに回りました。`,`Driver pin ${chosen+1} stayed above the shear line. The plug turned a tiny bit.`),aha:passed};
    if(lifted&&chosen!==binding&&!model.pins[chosen].set)return {tone:'',title:count,
      body:U(`${name(chosen)}は挟まれていないので、ピックを下げると元に戻ります。`,`${Name(chosen)} is not pinched, so it drops back when the pick is lowered.`)+(hint?U(`いま挟まれているのは${name(binding)}です。`,` The pinched one right now is ${name(binding)}.`):''),aha:''};
    const first=model.setCount===0;
    const pinched=U(`${name(binding)}の上ピンが、穴のふちに挟まれています。`,`Driver pin ${binding+1} is pinched at the edge of its hole.`);
    // Without the hint: the same words whichever pin is pinched. A caught
    // security pin is still named, because its mark is the result of a move.
    if(!hint&&!(lifted&&chosen===binding))return {tone:'',title:count,
      body:U('まだ上に残っていない上ピンの1本が、穴のふちに挟まれています。','One of the driver pins not yet up is pinched at the edge of its hole.')+
        (under?U('ピンを押し上げます。',' Push a pin up.'):U('番号の丸を押すと、ピックが入ります。',' Select a numbered circle to put the pick in.')),
      aha:model.caught?(dropped.length?U(`${pinNames(dropped)}の上ピンは、内筒が戻ったときに落ちました。`,`Driver ${pinNames(dropped)} dropped when the plug went back.`):
          U(`${name(sp)}は${model.security==='spool'?'スプールピン':'マッシュルームピン'}で、くびれがシアラインに引っかかっています（フォールスセット）。`,`Pin ${sp+1} is ${model.security==='spool'?'a spool pin':'a mushroom pin'}, and its waist is caught at the shear line (a false set).`)):
        first?U('5つの穴は、わずかにずれて並んでいます。だから回す力をかけると、5本同時ではなく、まず1本だけが挟まれます。','The five holes are not in a perfectly straight row. So a turning force pinches just one pin first, not all five at once.'):''};
    return {tone:'',title:count,
      body:lifted&&chosen===binding?U(`${name(binding)}を押し上げています。上ピンと下ピンの切れ目が、紫の点線（シアライン）に届くまで上げます。`,`You are pushing ${name(binding)} up. Raise it until the break between the pins reaches the purple dashed shear line.`):
        !under?pinched+U(`図の${'①②③④⑤'[binding]}を押すと、ピックの先が${name(binding)}のピンの下に入ります。`,` Select circle ${binding+1} in the diagram to put the pick under that pin.`):
        pinched+(first?U(`まず${name(binding)}を押し上げます。`,` Push ${name(binding)} up first.`):U(`次は${name(binding)}を押し上げます。`,` Push ${name(binding)} up next.`)),
      aha:first?U('5つの穴は、わずかにずれて並んでいます。だから回す力をかけると、5本同時ではなく、まず1本だけが挟まれます。','The five holes are not in a perfectly straight row. So a turning force pinches just one pin first, not all five at once.'):
        model.caught&&dropped.length?U(`${pinNames(dropped)}の上ピンは、内筒が戻ったときに落ちました。`,`Driver ${pinNames(dropped)} dropped when the plug went back.`):''};
  }
  // Title, up to three sentences, and an optional "aha" note for the bump key.
  function bumpStatus(model) {
    const count=U(`上に残った上ピン：${model.setCount}/5本`,`Driver pins staying up: ${model.setCount}/5`);
    const shot=state.gunShot,ask=U('上のスイッチで鍵を軽く回して','Turn the key lightly with the switch above');
    if(state.toolAngle===35)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('合わない鍵のまま、内筒が回りました。','The plug has turned with a key that does not fit.'),
      aha:U('実物の錠前には、ピンの形を変えるなどして、この開け方を難しくしたものがあります。','Some real locks make this harder, for example by using specially shaped pins.')};
    if(state.toolAngle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('鍵と下ピンは、内筒と一緒に回ります。上ピンとバネは外筒に残っています。','The key and the key pins turn together with the plug. The driver pins and springs stay in the housing.'),aha:''};
    // Why the two keys to compare do not open the lock.
    const why={thick:U('ゴムの輪が厚いので、鍵が奥まで入りません。下ピンが斜面に乗らず、たたいても押し上がりません。','The rubber ring is thick, so the key does not go in far enough. The key pins do not reach the ramps, and a strike does not push them up.'),
      tipless:U('先を削っていないので、先が奥に当たって止まります。肩を削っても、鍵は奥まで入りません。','The tip is not filed, so it hits the back of the plug. Filing the shoulder alone does not let the key go further in.')}[state.bumpVariant]||'';
    if(state.playing&&state.phase==='gunFire'&&why)return {tone:'',title:U('たたきました','Struck'),
      body:U('バンプハンマーが鍵の頭をたたきました。','The bump hammer has struck the head of the key.'),aha:''};
    if(state.playing&&state.phase==='gunFire')return {tone:'',title:U('たたきました','Struck'),
      body:U('バンプハンマーが鍵の頭をたたき、ゴムの輪がわずかにつぶれて、鍵が少しだけ奥へ進みました。斜面が5本の下ピンを下から同時に突き上げ、上ピンだけが跳ね上がります。','The bump hammer has struck the head of the key. The rubber ring is squeezed a little, and the key moves in a little. The ramps strike all five key pins from below at once, and only the driver pins jump up.'),aha:''};
    if(state.toolNote==='returned')return {tone:'',title:count,
      body:U('元の位置に戻りました。回す力もなくなったので、上ピンは5本とも下がりました。','The plug is back where it started. The turning force is gone too, so all five driver pins have dropped back.'),aha:''};
    if(state.toolNote==='released')return {tone:'',title:count,
      body:U('鍵を回す力がなくなったので、ピンはすべて元に戻りました。','The key is no longer being turned, so every pin has dropped back.'),aha:''};
    if(state.gunNote==='strength')return {tone:'',title:count,
      body:U('強さを変えたので、上に残っていた上ピンは元に戻りました。もう一度たたいてください。','The strength has changed, so the driver pins that stayed up have dropped back. Strike again.'),aha:''};
    if(state.bumpNote==='notin')return {tone:'',title:count,
      body:U('バンプキーが鍵穴に入っていないので、たたいても何も起きません。先に「鍵を入れる」を押してください。','The bump key is not in the lock, so striking does nothing. Press “Insert key” first.'),aha:''};
    if(shot&&shot.result==='kept')return {tone:'',title:count,
      body:U('上ピンは、もう5本とも上に残っています。「内筒を回す」で開けられます。','All five driver pins have already stayed up. Press “Turn the plug” to open the lock.'),aha:''};
    if(shot&&shot.result==='nopush')return {tone:'warn',title:count,
      body:state.bumpVariant==='thick'?U('たたいても、鍵は輪がつぶれる分しか進まず、下ピンは切り込みの底から動きません。上ピンは跳ねません。','The strike moves the key in only as far as the ring can be squeezed, and the key pins stay on the bottoms of the cuts. The driver pins do not jump.'):U('たたいても、先が奥に当たっていて鍵が進みません。下ピンは押し上がらず、上ピンは跳ねません。','The tip is against the back of the plug, so the strike cannot move the key in. The key pins are not pushed up, and the driver pins do not jump.'),
      aha:why};
    if(shot){
      const jump=shot.jump;
      if(shot.result==='set')return {tone:'',title:count,
        body:U(`上ピンが${jump}段跳ね、5本とも一度にシアラインを越えました。その一瞬に鍵と一緒に内筒がわずかに回り、上ピンが上に残りました。「内筒を回す」で開けます。`,`The driver pins jumped ${jump} steps and all five passed the shear line at once. In that instant the plug turned a tiny bit with the key, and they stayed up. Press “Turn the plug” to open.`),
        aha:U('レンチがなくても、鍵を軽く回せば回す力がかかります。','No wrench is needed: turning the key lightly applies the force.')};
      if(shot.result==='dropped')return {tone:'',title:count,
        body:U('上ピンは跳ねましたが、回す力がないので、バネに押されて元に戻りました。上のスイッチで鍵を軽く回してから、もう一度たたいてください。','The driver pins jumped, but with no turning force the springs pushed them back down. Turn the key lightly with the switch above, then strike again.'),
        aha:U('跳ねた上ピンを上に残すのは、わずかに回った内筒のふちです。','What keeps a jumping driver pin up is the edge of the plug, turned a tiny bit.')};
      const short=shot.missed,many=short.length>1;
      const lift=i=>+(shot.bases[i]-C.LENGTHS[i]).toFixed(3),sums=short.map(i=>U(`${i+1}番が${nw(`${C.LENGTHS[i]}＋${lift(i)}＋${jump}＝${+shot.peaks[i].toFixed(3)}`)}`,`pin ${i+1}: ${nw(`${C.LENGTHS[i]}+${lift(i)}+${jump}=${+shot.peaks[i].toFixed(3)}`)}`)).join(U('、','; '));
      return {tone:'warn',title:U(`越えきれなかった上ピン：${pinNames(short)}`,`Driver ${many?'pins':'pin'} that fell short: ${short.map(i=>i+1).join(', ')}`),
        body:U(`上ピンは${jump}段跳ねましたが、${pinNames(short)}はシアラインに届かず、内筒と外筒をまたいだままでした。そのため内筒は回れず、5本とも戻りました。`,`The driver pins jumped ${jump} steps, but ${pinNames(short)} did not reach the shear line and stayed across the plug and the housing. So the plug could not turn, and all five dropped back.`),
        aha:U(`上ピンの下端（下ピンの長さ＋鍵に押し上げられた分＋跳ねた高さ）は、${sums}で、シアラインの10に届きません。`,`Bottom of the driver ${many?'pins':'pin'} (key pin length + lift from the key + jump): ${sums}. That is short of the shear line at 10.`)};
    }
    if(state.bumpP===0)return {tone:'',title:count,
      body:U('まず、バンプキーを鍵穴に入れます。図の鍵を右へドラッグするか、「鍵を入れる」を押してください。','First, put the bump key in the lock. Drag the key in the diagram to the right, or press “Insert key.”'),
      aha:{thick:U('この鍵は、肩のゴムの輪が厚くしてあります。','This key has a thick rubber ring on its shoulder.'),tipless:U('この鍵は、肩は削ってありますが、先は元のままです。','This key has its shoulder filed down, but its tip is not.')}[state.bumpVariant]||U('肩と先を少し削ってあるので、ふつうの鍵より少し奥まで入ります。','Its shoulder and tip are filed down a little, so it goes in a little further than a normal key.')};
    if(state.bumpP<1)return {tone:'',title:count,
      body:U('鍵を入れているところです。手を離すと、奥まで入るか、外へ出ます。','The key is on its way. Let go, and it goes all the way in or comes out.'),aha:''};
    if(why&&!model.tension)return {tone:'',title:count,
      body:state.bumpVariant==='thick'?U(`厚いゴムの輪がつっかえて、鍵が奥まで入りません。${ask}から、たたいてください。`,`The key is in, but the thick ring stops it before it is in as far as a normal key. ${ask}, then press “Strike.”`):U(`鍵を入れましたが、先が内筒の奥に当たって止まりました。${ask}から、「たたく」を押してください。`,`The key is in, but its tip hit the back of the plug. ${ask}, then press “Strike.”`),
      aha:why};
    if(why)return {tone:'',title:count,
      body:U('鍵を軽く回しています。強さを選んで「たたく」を押すか、図の鍵の頭を押してください。','The key is being turned lightly. Choose a strength and press “Strike,” or press the head of the key in the diagram.'),
      aha:why};
    if(!model.tension)return {tone:'',title:count,
      body:U(`鍵が奥まで入り、バネに押されて少しだけ戻っています。下ピンは斜面に少し乗っています。${ask}から、「たたく」を押してください。`,`The key has gone all the way in, and the springs have pushed it back a little. The key pins rest on the ramps. ${ask}, then press “Strike.”`),
      aha:U('バンプキーでは、レンチの代わりに鍵そのものを軽く回します。','With a bump key, the key itself is turned lightly instead of a tension wrench.')};
    return {tone:'',title:count,
      body:U('鍵を軽く回しています。強さを選んで「たたく」を押すか、図の鍵の頭を押してください。','The key is being turned lightly. Choose a strength and press “Strike,” or press the head of the key in the diagram.'),
      aha:U('たたくと鍵が少しだけ進み、ピーク（切り込みの間に残ったとがった部分）の斜面が5本の下ピンを同時に突き上げます。','A strike moves the key in a little, and the ramps of the peaks (the points left between the cuts) push all five key pins up at once.')};
  }
  // The pins to draw with the electric pick gun. While the needle shakes in
  // the lock, the driver pins that have not stayed up bounce on it. With
  // reduced motion they stay still, and the diagram marks the shaking.
  function elecPins(model) {
    const bouncing=state.elecOn&&state.toolInserted===1&&!reducedMotion.matches;
    const each=SHAKE_MS[state.speed],phase=(elecAcc%each)/each,jump=bouncing?Math.sin(Math.PI*phase)*C.ELECTRIC_SHAKE:0;
    // Like the pick gun, the shake strikes all five pins at once, so no pin
    // is marked as pinched.
    const pins=model.pins.map(pin=>{
      if(!jump||pin.set||pin.overset)return {...pin,binding:false};
      const upperBottom=pin.boundary+jump,upperTop=upperBottom+C.TOP_LENGTH;
      return {...pin,binding:false,upperBottom,upperTop,springLength:C.CEILING-upperTop,gap:0};
    });
    // A small shake of the gun itself, in the units of the diagram.
    const shake=state.elecOn&&!reducedMotion.matches?Math.sin(elecTime/18)*1.6:0;
    return {pins,needle:0,top:false,shake};
  }
  // What a screen reader hears for the electric pick gun in the diagram.
  function elecValueText(model) {
    const where=state.toolInserted===1?U(`鍵穴の中、針の高さ${state.toolLift}`,`in the lock, needle height ${state.toolLift}`):state.toolInserted===0?U('鍵穴の外','outside the lock'):U(`鍵穴に${Math.round(state.toolInserted*100)}%入っている`,`${Math.round(state.toolInserted*100)}% of the way in`);
    return where+U(state.elecOn?'、震えている':'、止まっている',state.elecOn?', shaking':', still')+U(`、上に残った上ピン${model.setCount}本`,`, ${model.setCount} driver ${model.setCount===1?'pin':'pins'} staying up`);
  }
  // Title, up to three sentences, and an optional "aha" note for the
  // electric pick gun.
  function elecStatus(model) {
    const count=U(`上に残った上ピン：${model.setCount}/5本`,`Driver pins staying up: ${model.setCount}/5`);
    const name=i=>U(`${i+1}番`,`pin ${i+1}`);
    if(state.toolAngle===35)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('鍵を使わずに内筒が回りました。','The plug has turned without a key.'),
      aha:U('実物の錠前には、ピンの形を変えるなどして、この開け方を難しくしたものがあります。','Some real locks make this harder, for example by using specially shaped pins.')};
    if(state.toolAngle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('下ピンは、内筒と一緒に回ります。上ピンとバネは外筒に残っています。','The key pins turn together with the plug. The driver pins and springs stay in the housing.'),aha:''};
    if(state.elecNote==='noinsert')return {tone:'warn',title:U('震えていて入れられません','It is shaking and will not go in'),
      body:U('先が鍵穴の外にあるときは、震えたままでは入れられません。「スイッチを切る」で止めてから、入れてください。','While its tip is outside the lock, a shaking needle will not go in. Press “Switch off” first, then put it in.'),
      aha:U('ふつうは、先を鍵穴に入れてからスイッチを入れます。先に震わせると、先が鍵穴に入れにくいからです。','Usually the tip goes in first and then the gun is switched on, because a shaking tip is hard to put into the lock.')};
    if(state.toolNote==='returned')return {tone:'',title:count,
      body:U('元の位置に戻りました。回す力もなくなったので、上ピンは5本とも下がりました。','The plug is back where it started. The turning force is gone too, so all five driver pins have dropped back.'),aha:''};
    if(state.toolNote==='released')return {tone:'',title:count,
      body:U('回す力を切ったので、ピンはすべて元に戻りました。もう一度スイッチを入れて、最初からやり直してください。','The turning force is off, so every pin has dropped back. Switch it on again and start over.'),aha:''};
    const over=model.pins.filter(pin=>pin.overset).map(pin=>pin.index-1),kept=model.pins.some(pin=>pin.retainedOverset);
    if(over.length)return {tone:'warn',title:U('上げすぎです','Lifted too far'),
      body:U(`針が高すぎて、${pinNames(over)}の下ピンがシアラインをまたぎました。内筒が止まるので、上ピンは上に残りません。`,`The needle is too high, so key ${pinNames(over)} ${over.length>1?'are':'is'} across the shear line. That stops the plug, so no driver pin can stay up. `)+
        (kept?U('回す力をいったん切ると、すべてのピンが戻ります。','Switch the turning force off and every pin drops back.'):U('本体を下げて、針を低くしてください。','Move the gun down to lower the needle.')),aha:''};
    if(model.canTurn)return {tone:'',title:count,
      body:U('5本とも、上ピンがシアラインの上に残りました。鍵がなくても内筒を回せます。','All five driver pins have stayed above the shear line. The plug can turn without a key.'),
      aha:''};
    if(state.toolInserted<1){
      if(state.elecOn)return {tone:'',title:count,
        body:U(state.toolInserted>0?'針が震えています。先は鍵穴に入りかけているので、震えたまま奥へ入れられます。':'針が震えています。外にある先は、震えたままでは鍵穴に入れられないので、先に「スイッチを切る」で止めてから入れます。',state.toolInserted>0?'The needle is shaking. Its tip is already partly in, so it can go further in while it shakes.':'The needle is shaking. A tip outside the lock will not go in while it shakes, so switch it off before putting it in.'),aha:''};
      return {tone:'',title:count,
        body:U('まず、先を鍵穴に入れます。図の電動ピックガンを右へドラッグするか、「鍵穴に入れる」を押してください。入れてから、スイッチを入れます。','First, put the tip in the lock. Drag the electric pick gun in the diagram to the right, or press “Put the needle in.” Switch it on after that.'),aha:''};
    }
    if(!model.tension){
      if(state.elecOn)return {tone:'',title:count,
        body:U('針が震えて上ピンは跳ねますが、回す力がないので上に残りません。上のスイッチでテンション（回す力）をかけてください。','The needle shakes and the driver pins jump, but with no turning force they do not stay up. Switch on the tension (a turning force) above.'),aha:''};
      return {tone:'',title:count,
        body:U('先が鍵穴に入りました。上のスイッチでテンション（回す力）をかけてから、電動ピックガンのスイッチを入れてください。','The tip is in the lock. Switch on the tension (a turning force) above, then switch on the electric pick gun.'),aha:''};
    }
    if(!state.elecOn)return {tone:'',title:count,
      body:model.setCount?U(`針は止まっています。上に残った上ピンは、そのまま残っています。「スイッチを入れる」か赤いつまみで続けられます。`,`The needle is still. The driver pins that stayed up are still up. Press “Switch on” or the red knob to go on.`):
        U('先が鍵穴に入り、回す力もかかりました。「スイッチを入れる」か、図の赤いつまみを押すと、針が震え始めます。','The tip is in the lock and the turning force is on. Press “Switch on” or the red knob in the diagram, and the needle starts to shake.'),
      aha:model.setCount?'':U('電動ピックガンは、手動のピックガンのたたく動きを、震えで自動でくり返します。','An electric pick gun repeats the strike of a manual pick gun by itself, by shaking.')};
    // Driver pins that the shake cannot carry past the shear line.
    const short=model.pins.filter(pin=>!pin.set&&C.LENGTHS[pin.index-1]+state.toolLift+C.ELECTRIC_SHAKE<C.H-1e-9).map(pin=>pin.index-1);
    if(short.length){
      const b=short[short.length-1],need=C.H-C.LENGTHS[b];
      return {tone:'',title:count,
        body:U(`針が低く、${pinNames(short)}の上ピンが届かないので、5本がそろいません。本体を少し上げてください。`,`The needle is too low for driver ${pinNames(short)} to pass the shear line, so the five never pass together and none stays up. Move the gun up a little.`),
        aha:U(`${name(b)}が越えるのに要る高さは${need}、震えで跳ねる高さは${C.ELECTRIC_SHAKE}です。針の高さが${nw(`${need}－${C.ELECTRIC_SHAKE}＝${need-C.ELECTRIC_SHAKE}`)}以上あれば届きます。`,`Pin ${b+1} must rise ${need}. The shake adds ${C.ELECTRIC_SHAKE}, so a needle height of ${nw(`${need} − ${C.ELECTRIC_SHAKE} = ${need-C.ELECTRIC_SHAKE}`)} or more is enough.`)};
    }
    return {tone:'',title:count,
      body:U('針が震えています。震えるたびに上ピンがはじかれ、5本がそろってシアラインを越えた一瞬に、内筒がわずかに回って上に残ります。','The needle is shaking. Each shake throws the driver pins up, and when all five pass the shear line at once, the plug turns a tiny bit and they stay up.'),
      aha:U('仕組みは手動のピックガンと同じです。引き金を何度も引くのと同じことが、続けて起こります。','It works the same way as a manual pick gun. It is as if the trigger were pulled again and again.')};
  }
  // The pins to draw with the pick gun: no pin is marked as pinched, and
  // while a shot is moving, the driver pins are where the jump has taken them.
  function gunPins(model) {
    const shot=state.gunShot,flying=shot&&state.playing&&state.phase==='gunFire';
    if(!flying)return {pins:model.pins.map(pin=>({...pin,binding:false})),needle:0,top:false};
    const pose=C.gunPose(shot,state.gunProgress),base=C.sampleTool(shot.before);
    const pins=base.pins.map((pin,i)=>{
      if(shot.result==='kept')return {...pin,binding:false};
      const upperBottom=pose.bottoms[i],upperTop=upperBottom+C.TOP_LENGTH;
      return {...pin,binding:false,set:false,upperBottom,upperTop,springLength:C.CEILING-upperTop,gap:0};
    });
    return {pins,needle:pose.needle,top:pose.top};
  }
  function renderTool() {
    const model=sampleMech(),turning=state.toolAngle>0,gun=state.toolMode==='gun',electric=state.toolMode==='electric',bump=state.toolMode==='bump',shooter=gun||bump;
    const shown=gun?gunPins(model):electric?elecPins(model):bump?bumpPins(model):{pins:model.pins,needle:0,top:false},pins=shown.pins;
    const active=document.activeElement,focusedPin=$('tool-side').contains(active)?active.closest('[data-tool-pin]'):null;
    const focusedIndex=focusedPin?focusedPin.dataset.toolPin:null;
    const shot=state.gunShot,settled=shooter&&shot&&shot.missed&&!(state.playing&&state.phase==='gunFire');
    // Pins that fell short are marked at the top of the jump, and on their
    // numbers once the shot is over.
    const short=shooter&&shot&&shot.missed&&shot.result!=='kept'?shot.missed:[];
    // A security pin caught at its waist lets the plug turn a few degrees
    // (a false set). Only the front view shows it.
    const draw={key:C.CORRECT,insertion:0,angle:state.toolAngle*(model.direction==='ccw'?-1:1),plugTurn:state.toolAngle===0?FALSE_SET_DEGREES*model.extra*(model.direction==='ccw'?-1:1):0,selected:state.toolSelected,lang:state.lang,mode:'tool',hint:showsPinched(),toolPosition:C.POSITIONS[state.toolSelected]/C.TIP,toolInserted:gun||bump?0:state.toolInserted,toolLift:gun||bump?0:state.toolLift,pins,toolModel:model,tension:model.tension,
      bump,bumpP:shown.bumpP,bumpSqueeze:shown.squeeze,bumpVariant:state.bumpVariant,hammer:shown.hammer,bumpText:bump?bumpValueText(model):'',direction:model.direction,
      electric,elecOn:state.elecOn,elecShake:shown.shake||0,elecDragging:!!elecDrag,elecText:electric?elecValueText(model):'',
      gun:gun,shooter,needle:shown.needle,gunLocked:turning||(state.playing&&state.phase==='gunFire'),shortNow:shown.top?short:[],shortAfter:settled&&shot.result==='blocked'?short:[],
      crop:!wide.matches,tall:narrow.matches,tight:narrow.matches,large:true};
    D.renderSide($('tool-side'),draw);D.renderFront($('tool-front'),draw);D.renderTop($('tool-top'),draw);
    // Parts that belong to only one of the two tools.
    document.querySelectorAll('#panel-tool [data-tool-mode]').forEach(node=>{node.hidden=!node.dataset.toolMode.split(' ').includes(state.toolMode);});
    // The legend explains the colors, so the line for the pinched pin stays
    // with the pick, whatever the hint or the tension. The other tools strike
    // all five pins at once and mark no pin as pinched.
    $('legend-binding').hidden=state.toolMode!=='pick';
    $('tool-actions').classList.toggle('actions-one',!gun);
    $('tool-side').setAttribute('aria-describedby',gun?'gun-hint':electric?'elec-hint':bump?'bump-hint':'tool-drag-hint');
    setText('tool-guide',gun?U('テンション（回す力）をかけて引き金を引くと、ピックガンの針が5本のピンを一度にたたきます。','Apply tension (a turning force) and pull the trigger. The needle of the pick gun strikes all five pins at once.'):
      bump?U('バンプキーは、鍵山を全部いちばん低く切った鍵です。鍵を軽く回しながら、鍵の頭をたたいて、5本のピンを一度に跳ね上げます。','A bump key has every cut at the lowest height. Turn the key lightly and strike its head to make all five pins jump at once.'):
      electric?U('電動ピックガンは、スイッチを入れると針が震え続けます。先を鍵穴に入れてからスイッチを入れ、針の高さを少しずつ変えます。','The needle of an electric pick gun keeps shaking while it is switched on. Put its tip in the lock first, switch it on, then change the height of the needle little by little.'):
      U('鍵がなくても開くのは、なぜでしょうか。テンションレンチを使ってテンション（回す力）をかけながら、細い棒（ピック）でピンを1本ずつ押し上げます。', 'Why can a lock open with no key? Use a tension wrench to apply tension (a turning force) and lift each pin with a pick.'));
    const switchLocked=turning||state.playing;
    // Radio groups: the chosen one is the stop for the Tab key.
    for(const mode of ['pick','gun','electric','bump']){const node=$('tool-mode-'+mode),chosen=state.toolMode===mode;node.setAttribute('aria-checked',chosen);node.tabIndex=chosen?0:-1;node.disabled=switchLocked&&!chosen;}
    for(const strength of ['weak','normal','strong']){const node=$('gun-'+strength),chosen=state.gunStrength===strength;node.setAttribute('aria-checked',chosen);node.tabIndex=chosen?0:-1;node.disabled=switchLocked&&!chosen;}
    for(const variant of ['filed','thick','tipless']){const node=$('bump-'+variant),chosen=state.bumpVariant===variant;node.setAttribute('aria-checked',chosen);node.tabIndex=chosen?0:-1;node.disabled=switchLocked&&!chosen;}
    for(const type of ['normal','spool','mushroom']){const node=$('lock-'+type),chosen=state.lockType===type;node.setAttribute('aria-checked',chosen);node.tabIndex=chosen?0:-1;node.disabled=switchLocked&&!chosen;}
    // Electric: put the needle in or take it out, and the switch.
    setText('elec-insert',state.toolInserted===1?U('鍵穴から出す','Take the needle out'):U('鍵穴に入れる','Put the needle in'));
    $('elec-insert').disabled=turning||state.playing;
    setText('elec-switch',state.elecOn?U('スイッチを切る','Switch off'):U('スイッチを入れる','Switch on'));
    $('elec-switch').disabled=turning||state.playing;
    $('elec-insert').classList.toggle('primary',electric&&state.toolInserted<1&&!state.elecOn);
    $('elec-switch').classList.toggle('primary',electric&&!turning&&!model.canTurn&&(state.elecOn?state.toolInserted<1:state.toolInserted===1));
    const firing=state.playing&&state.phase==='gunFire',fireLocked=turning||firing;
    // Bump key: put it in or take it out, and strike.
    setText('bump-insert',state.bumpP>0?U('鍵を抜く','Pull key out'):U('鍵を入れる','Insert key'));
    $('bump-insert').disabled=turning||state.playing;
    $('bump-strike').setAttribute('aria-disabled',String(fireLocked));$('bump-strike').dataset.locked=fireLocked;
    $('bump-insert').classList.toggle('primary',bump&&state.bumpP===0);
    $('bump-strike').classList.toggle('primary',bump&&state.bumpP>0&&!model.canTurn&&!turning);
    $('gun-fire').setAttribute('aria-disabled',String(fireLocked));$('gun-fire').dataset.locked=fireLocked;
    $('gun-fire').classList.toggle('primary',gun&&!model.canTurn&&!turning);
    $('tool-side').classList.toggle('is-dragging',!!toolDrag);
    if(focusedIndex!==null&&!turning&&(wide.matches||state.toolView==='side'))$('tool-side').querySelector(`[data-tool-pin="${focusedIndex}"]`).focus({preventScroll:true});
    const panel=$('panel-tool');panel.dataset.tension=model.tension;panel.dataset.binding=model.bindingIndex===null?'':model.bindingIndex+1;panel.dataset.setCount=model.setCount;panel.dataset.angle=state.toolAngle;panel.dataset.playing=state.playing;panel.dataset.phase=state.phase;panel.dataset.lift=state.toolLift;panel.dataset.pick=state.toolInserted===1?state.toolSelected+1:'';
    panel.dataset.mode=state.toolMode;panel.dataset.lock=state.lockType;panel.dataset.caught=model.caught?(model.counter?'counter':'waist'):'';panel.dataset.strength=state.gunStrength;panel.dataset.gunResult=settled?shot.result:'';panel.dataset.short=settled?shot.missed.map(i=>i+1).join(' '):'';
    $('tool-stage').dataset.view=state.toolView;$('tool-view-toggle').setAttribute('aria-checked',state.toolView==='front');
    $('tool-tension').checked=model.tension;$('tool-hint').checked=state.hint;panel.dataset.hint=state.hint;$('tool-direction').value=model.direction;$('tool-layout').value=state.toolMechanism.layout;
    ['tool-tension','tool-direction','tool-layout'].forEach(id=>$(id).disabled=turning||state.playing);
    if(bumpKeyOut())$('tool-tension').disabled=true;
    $('tool-lift').value=state.toolLift;$('tool-lift-value').textContent=state.toolLift.toFixed(2);$('tool-lift').disabled=state.playing||turning;
    $('tool-release').disabled=state.toolLift===0||state.playing||turning;
    panel.dataset.inserted=state.toolInserted;panel.dataset.elecOn=state.elecOn;panel.dataset.bump=state.bumpP===0?'out':state.bumpP===1?'in':'partly';panel.dataset.variant=state.bumpVariant;panel.dataset.order=state.toolOrder.map(i=>i+1).join(' ');
    const status=gun?gunStatus(model):electric?elecStatus(model):bump?bumpStatus(model):toolStatus(model);
    $('tool-status').setAttribute('aria-live',state.playing||toolDrag||elecDrag||bumpDrag||(electric&&state.elecOn)?'off':'polite');
    setText('tool-title',status.title);setText('tool-body',status.body);setRich('tool-aha-text',status.aha);$('tool-aha').hidden=!status.aha;
    $('tool-status').classList.toggle('warn',status.tone==='warn');$('tool-status').classList.toggle('open',status.tone==='open');
    // One button turns the plug and brings it back. While the plug moves,
    // the same button stops it.
    const rotating=state.playing&&['toolRotate','toolReturn'].includes(state.phase);
    const turnBack=state.toolAngle===35||(turning&&state.phase==='toolReturn');
    setText('tool-turn',rotating?U('止める','Stop'):turnBack?U('元に戻す','Turn back'):U('内筒を回す','Turn the plug'));
    const locked=!model.canTurn&&!turning&&!rotating;
    $('tool-turn').setAttribute('aria-disabled',String(locked));$('tool-turn').dataset.locked=locked;
    $('tool-turn').classList.toggle('primary',model.canTurn||turning||rotating);
    setText('tool-why',!model.canTurn&&!turning&&!rotating?U('上ピンが5本ともシアラインの上に残ると、回せます。','All five driver pins must stay above the shear line.'):'');
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();stopElec();render();}});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(toolDrag){event.preventDefault();finishToolDrag(true);renderTool();}if(keyDrag){event.preventDefault();finishKeyDrag();render();}}});
  window.addEventListener('blur',()=>{if(toolDrag){finishToolDrag(true);renderTool();}if(keyDrag){finishKeyDrag();render();}});
  reducedMotion.addEventListener('change',()=>{if(state.playing){pause();render();}});
  wide.addEventListener('change',()=>{finishKeyDrag();render();});
  narrow.addEventListener('change',()=>{if(toolDrag)finishToolDrag(true);render();});
  small.addEventListener('change',()=>{finishKeyDrag();render();});
  shell();
})();
