'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const core = require('../core.js');

test('published README examples reproduce the stated junctions and alignment counts in both languages', () => {
  for (const name of ['README.md', 'README.en.md']) {
    const examples = [...read(name).matchAll(/\|[^\n]*`(\[[\d, ]+\])`[^\n]*`(\[[\d, ]+\])`[^\n]*`?(\d)\/5`?[^\n]*\|/g)];
    assert.equal(examples.length, 3, name);
    for (const [, key, junctions, count] of examples) {
      const result = core.sample(JSON.parse(key), 1);
      assert.deepEqual(result.pins.map(pin => pin.boundary), JSON.parse(junctions), name + ': ' + key);
      assert.equal(result.alignedCount, Number(count));
    }
  }
});

test('README metadata and both language editions reference the published project and complete screenshots', () => {
  const ja = read('README.md'), en = read('README.en.md');
  for (const [field, value] of Object.entries({id: 'day133', slug: 'pin-tumbler-explorer', repo_url: 'https://github.com/ipusiron/pin-tumbler-explorer', demo_url: 'https://ipusiron.github.io/pin-tumbler-explorer/'})) {
    assert.match(ja, new RegExp('^' + field + ': *["\']?' + value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']? *$', 'm'));
  }
  assert.deepEqual([...ja.matchAll(/^(#{2,6}) /gm)].map(m => m[1]), [...en.matchAll(/^(#{2,6}) /gm)].map(m => m[1]));
  for (const [name, source] of [['README.md', ja], ['README.en.md', en]]) {
    const images = [...source.matchAll(/!\[[^\]]*\]\((assets\/[^)]+)\)/g)];
    assert.equal(images.length, 2, name);
    for (const [, file] of images) {
      const bytes = fs.readFileSync(path.join(root, file));
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
      assert.ok(bytes.length > 10000, file);
    }
  }
});

test('all learning and quiz destinations exist in both rendered language editions', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    const cards = [...html.matchAll(/id="(theory-\d+)"/g)].map(m => m[1]);
    assert.deepEqual(cards, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27'].map(number => 'theory-' + number));
    // Three groups: five cards on how the lock opens, seventeen on opening with
    // tools, five on the words for a key.
    const sections = html.split('<section class="theory-group"').slice(1);
    assert.deepEqual(sections.map(part => (part.match(/<article /g) || []).length), [5, 17, 5]);
    assert.deepEqual(sections.map(part => part.match(/<h2 id="theory-group-\d">([^<]+)<\/h2>/)[1]),
      lang === 'en' ? ['How the lock opens', 'Open with tools', 'Words for the shape of a key'] : ['開く仕組み', '道具で開ける', '鍵の形を読む言葉']);
    assert.deepEqual([...sections[1].matchAll(/data-example="([a-z-]+)"/g)].map(m => m[1]), ['tools', 'binding', 'no-tension', 'set', 'pickgun', 'gun-set', 'electric', 'bump-tools', 'bump-ways', 'bump-principle', 'bump', 'bump-pullout', 'security-pins', 'false-set', 'counter-rotation', 'mushroom', 'security-impact']);
    // The bump key cards link back to the pick gun card on the push passing on.
    assert.match(html.slice(html.indexOf('id="theory-15"'), html.indexOf('id="theory-16"')), /data-example="bump-principle"[\s\S]*href="#theory-10"/);
    // Card 03 still points to the card on cuts.
    assert.match(html.slice(html.indexOf('id="theory-10"'), html.indexOf('id="theory-11"')), /data-example="pickgun"/);
    assert.match(html.slice(html.indexOf('id="theory-23"'), html.indexOf('id="theory-24"')), /data-example="key-edges"/);
    assert.match(html.slice(html.indexOf('id="theory-24"'), html.indexOf('id="theory-25"')), /data-example="key-bitting"/);
    // The first card on the peak points to the card on the edges of a key, and back.
    assert.match(html.slice(html.indexOf('id="theory-13"'), html.indexOf('id="theory-14"')), /href="#theory-23"/);
    assert.match(html.slice(html.indexOf('id="theory-23"'), html.indexOf('id="theory-24"')), /href="#theory-13"/);
    // The card on anti-picking pins and the tools that strike the pins: it
    // points back to the card on the false set and to the cards on those tools.
    const impact = html.slice(html.indexOf('id="theory-22"'), html.indexOf('id="theory-23"'));
    for (const card of ['19', '10', '15', '11', '12']) assert.match(impact, new RegExp('href="#theory-' + card + '"'), card);
    // The card on the two ways to strike points to the card on the other
    // method, and the first bump key card points to it for the rubber ring.
    assert.match(html.slice(html.indexOf('id="theory-14"'), html.indexOf('id="theory-15"')), /data-example="bump-ways"[\s\S]*href="#theory-17"/);
    assert.match(html.slice(html.indexOf('id="theory-13"'), html.indexOf('id="theory-14"')), /href="#theory-14"/);
    assert.doesNotMatch(html.slice(html.indexOf('id="theory-13"'), html.indexOf('id="theory-14"')), /href="#theory-17"|プル型|pulling back/);
    assert.match(html.slice(html.indexOf('id="theory-03"'), html.indexOf('id="theory-04"')), /href="#theory-24"/);
    // The questions are in their own tab, not at the end of the cards.
    assert.doesNotMatch(html, /class="quiz-item"|id="quiz-score"|id="quiz-reset"/);
    const page = context.PinContent.quizPage(lang);
    assert.equal((page.match(/<fieldset class="quiz-item"/g) || []).length, 22);
    assert.equal((page.match(/class="quiz-option"/g) || []).length, 66);
    assert.equal((page.match(/class="quiz-feedback sr-only"/g) || []).length, 22);
    const links = [...html.matchAll(/href="#(theory-\d+)"/g)].map(m => m[1]);
    assert.ok(links.length >= 6);
    for (const id of links) assert.ok(cards.includes(id), id);
    // The guide and the way back from a card lead to the quiz tab.
    for (const [, id] of html.matchAll(/href="#([a-z][^"]*)"/g)) assert.ok(html.includes('id="' + id + '"') || id === 'panel-quiz', id);
    // Each question sends a wrong answer to the card that explains it.
    const answers = context.PinContent.quiz(lang);
    assert.equal(answers.length, 22);
    answers.forEach((answer, i) => {
      assert.ok([0, 1, 2].includes(answer.correct));
      assert.ok(page.includes('id="quiz-review-' + i + '" href="#theory-' + answer.card + '"'), 'question ' + (i + 1));
      assert.ok(cards.includes('theory-' + answer.card), 'question ' + (i + 1));
    });
    assert.equal(answers.map(answer => answer.card).join(' '), '01 02 02 03 03 04 04 05 07 08 04 10 11 12 13 16 19 22 21 23 25 26');
    // The card a question points to has to contain the fact the question asks about.
    const card04 = html.slice(html.indexOf('id="theory-04"'), html.indexOf('id="theory-05"'));
    assert.match(card04, lang === 'en' ? /3,125 different keys/ : /3125通り/);
  }
});

test('the four cards on the words for a key keep their text', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  const html = context.PinContent.learning('ja');
  for (const sentence of [
    'この教材では、下ピンが当たる各刻みを「鍵山（かぎやま）」と呼びます。',
    '鍵山の高さは、背中（この図の下端）から、下ピンが接する刻みの底までの垂直距離です。',
    'この教材の「削る深さ」は、削る前の上端から刻みの底までの垂直距離です。',
    'ピッチは、隣り合うピンの接触位置の中心どうしを結ぶ横の間隔です。'
  ]) assert.ok(html.includes(sentence), sentence);
});

test('card 08 says that with no tension no pin is pinched, and the card before it is unchanged', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    const card = id => html.slice(html.indexOf('id="theory-' + id + '"'), html.indexOf('</article>', html.indexOf('id="theory-' + id + '"'))).replace(/<wbr>/g, '');
    const card08 = card('08');
    assert.match(card08, lang === 'en' ? /<h3><span class="kicker">08<\/span> With no tension, no pin gets pinched<\/h3>/ : /<h3><span class="kicker">08<\/span> テンションがないと、どのピンも挟まれない<\/h3>/);
    assert.match(card08, /data-example="no-tension"/);
    assert.equal((card08.match(/<p>/g) || []).length, 2);
    assert.ok(card08.includes(lang === 'en'
      ? '<p>With no tension applied, the plug does not try to turn. So no driver pin touches the edge of its hole, and no pin gets pinched.</p>'
      : '<p>テンションをかけていないときは、内筒が回ろうとしません。そのため、上ピンはどの穴のふちにも当たらず、挟まれるピンはありません。</p>'));
    assert.ok(card08.includes(lang === 'en'
      ? 'the spring pushes the driver pin back down. It is the same whichever pin is pushed up first. In the “Open with tools” tab, turning on Hint shows no mark, because no pin is pinched.</p>'
      : '<p>この状態でピンを押し上げ、切れ目がシアラインに届いても、内筒は回りません。上ピンが乗る内筒のふちができないので、ピックを下げると、上ピンはバネに押されて元に戻ります。どのピンから押し上げても同じです。「道具で開ける」でヒントを入れても印が出ないのは、挟まれているピンがないからです。</p>'));
    // The card on binding keeps its one paragraph, and the card on setting comes next.
    const card07 = card('07');
    assert.match(card07, /data-example="binding"/);
    assert.equal((card07.match(/<p>/g) || []).length, 1);
    assert.doesNotMatch(card07, /テンションをかけていない|no tension/i);
    assert.match(card('09'), /data-example="set"/);
  }
});

test('help: the hint shows nothing while no tension is applied', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  assert.ok(context.PinContent.help('ja').includes('<li>ヒント（ピックのときだけ）：図の上の列の右端のスイッチ。入れると、いま挟まれているピンを赤茶の印と状態の文で示す。最初は切ってある。テンションをかけていないときは、挟まれているピンがないので、何も示さない</li>'));
  assert.ok(context.PinContent.help('en').includes('It is off at first. With no tension, no pin is pinched, so it marks none</li>'));
});

test('the group of cards on the words for a key lists the words to know first, and the lead links to the questions', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    const lead = html.slice(html.indexOf('id="theory-group-3"'), html.indexOf('id="theory-23"'));
    assert.equal((lead.match(/<li>/g) || []).length, 9, lang);
    assert.match(lead, lang === 'en' ? /Cut: a notch where a pin rests/ : /鍵山：ピンが当たる刻み。まわりより低くへこんだ所も「鍵山」と呼ぶ/);
    assert.match(html.slice(0, html.indexOf('<section')), /<a class="quiz-jump" href="#panel-quiz">/);
  }
});

test('help has four sections in both languages', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) assert.equal((context.PinContent.help(lang).match(/<h3>/g) || []).length, 4);
});

test('the standalone page has local assets and a restrictive CSP without inline executable content', () => {
  const html = read('index.html');
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|\son[a-z]+\s*=/i);
  for (const [, file] of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|svg))"/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  assert.match(read('app.js'), /href="https:\/\/github\.com\/ipusiron\/pin-tumbler-explorer" target="_blank" rel="noopener noreferrer"/);
});

test('button and section names in both README files are the ones on the screen', () => {
  const app = read('app.js'), ja = read('README.md'), en = read('README.en.md');
  for (const [japanese, english] of [
    ['鍵を入れる', 'Insert key'], ['鍵を抜く', 'Pull key out'], ['内筒を回す', 'Turn the plug'], ['元に戻す', 'Turn back'], ['止める', 'Stop'],
    ['鍵の位置と速さ', 'Key position and speed'], ['最初に戻す', 'Start over'], ['自分で鍵を作る', 'Make your own key'],
    ['レンチで回す力をかける', 'Apply tension'], ['スライダーで動かす', 'Move it with a slider'],
    ['ピックを下げる', 'Lower the pick'], ['ピックを抜いて最初に戻す', 'Take the pick out and start over'],
    ['なぜ1本だけ挟まれるの？（上から見た図）', 'Why is only one pin pinched? (top view)'],
    ['鍵山を低くする', 'Lower the cut'], ['鍵山を高くする', 'Raise the cut'], ['この鍵を入れてみる', 'Try this key in the lock'],
    ['開きました', 'Unlocked'], ['上げすぎです', 'Lifted too far'], ['合う鍵', 'Fits'],
    ['ピックガン', 'Pick gun'], ['引き金を引く', 'Pull the trigger'], ['弱い', 'Weak'], ['ふつう', 'Normal'], ['強い', 'Strong'],
    ['速さと最初に戻す', 'Speed and start over'], ['電動ピックガン', 'Electric pick gun'], ['鍵穴に入れる', 'Put the needle in'], ['鍵穴から出す', 'Take the needle out'],
    ['スイッチを入れる', 'Switch on'], ['スイッチを切る', 'Switch off'],
    ['ピン', 'Pin'], ['スプール', 'Spool'], ['マッシュルーム', 'Mushroom'], ['ピックを抜いて最初に戻す', 'Take the pick out and start over'],
    ['操作と、この模型で簡単にした所', 'How to operate, and what this model simplifies'], ['凡例（色と印）', 'Legend (colors and marks)']
  ]) {
    assert.ok(app.includes("'" + japanese + "'"), 'app.js: ' + japanese);
    assert.ok(app.includes("'" + english + "'"), 'app.js: ' + english);
    assert.ok(ja.includes(japanese), 'README.md: ' + japanese);
    assert.ok(en.includes(english), 'README.en.md: ' + english);
  }
  for (const [japanese, english] of [['鍵で開ける', 'Open with a key'], ['道具で開ける', 'Open with tools'], ['鍵を比べる', 'Compare keys'], ['座学', 'Learn']]) {
    assert.ok(app.includes("'" + japanese.replace(/(で|を)/, '$1<wbr>') + "','" + english.replace('a key', 'a&nbsp;key') + "'"), 'app.js: ' + japanese);
    assert.ok(ja.includes('| ' + japanese + ' |'), japanese);
    assert.ok(en.includes('| ' + english + ' |'), english);
  }
  // Names of controls that the screen does not have.
  assert.doesNotMatch(ja, /鍵を挿入|回転を戻す|図を拡大|図全体|少し進める|配置A|拘束|保持|境界をまたぐ|ばね|模式図|キーウェイ/);
  assert.doesNotMatch(en, /Return plug|Withdraw|[Ee]nlarged|[Ll]ayout A\b|\bHeld\b|\bOverset\b|[Kk]eyway/);
});

test('both README files state the number of cards, questions, and keys that the page has', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  const cards = (context.PinContent.learning('ja').match(/<article /g) || []).length;
  const questions = context.PinContent.quiz('ja').length;
  assert.deepEqual([cards, questions], [27, 22]);
  const ja = read('README.md'), en = read('README.en.md');
  assert.match(ja, /27枚の座学カード、22問の確認問題/);
  assert.match(ja, /カード27枚（開く仕組み5枚、道具で開ける17枚、鍵の形を読む言葉5枚）。/);
  assert.match(ja, /\| 確認問題 \| 3つの中から選ぶ22問（部品の名前4問、開く仕組み4問、道具で開ける11問、鍵の形を読む言葉3問）/);
  assert.match(en, /twenty-seven illustrated cards, and answer twenty-two questions/);
  assert.match(en, /Twenty-seven illustrated cards \(five on how the lock opens, seventeen on opening with tools, five on words for the shape of a key\)\. /);
  assert.match(en, /\| Quiz \| Twenty-two questions with three choices each \(four on the names of the parts, four on how the lock opens, eleven on opening with tools, three on words for the shape of a key\)/);
  assert.match(ja, /^description_ja: ".*27枚の座学カードと22問の確認問題/m);
  assert.match(ja, /^description_en: ".*twenty-seven illustrated cards with twenty-two questions/m);
  // Old totals do not remain (17枚 is the number of cards on opening with tools).
  assert.doesNotMatch(ja + en, /1[0-68-9]枚|(?<!道具で開ける)17枚|2[0-68-9]枚|\b(ten|eleven|thirteen|fourteen|fifteen|sixteen|eighteen|nineteen|twenty|twenty-one|twenty-two|twenty-three|twenty-four|twenty-five|twenty-six) (illustrated|cards)\b|\b(twelve|thirteen|fourteen|sixteen) on opening\b/i);
  // Help gives the same number.
  assert.match(context.PinContent.help('ja'), /27枚のカード/);
  assert.match(context.PinContent.help('en'), /twenty-seven cards/);
  assert.equal(5 ** core.POSITIONS.length, 3125);
  assert.match(ja, /5×5×5×5×5＝3125通り/);
  assert.match(en, /5×5×5×5×5 = 3,125/);
});

test('both README files give the order in which the pins get pinched with the initial settings', () => {
  let tool = core.updateTool(core.createToolState(), { type: 'configure', tension: true });
  const order = [];
  for (let step = 0; step < 5; step++) {
    const i = core.sampleTool(tool).bindingIndex;
    order.push(i + 1);
    tool = core.updateTool(tool, { type: 'contact', selected: i, inserted: 1, lift: core.H - core.LENGTHS[i] });
    tool = core.updateTool(tool, { type: 'contact', selected: i, inserted: 1, lift: 0 });
  }
  assert.equal(core.sampleTool(tool).canTurn, true);
  assert.deepEqual(order, [3, 5, 2, 1, 4]);
  assert.match(read('README.md'), /3番、5番、2番、1番、4番の順に挟まれます/);
  assert.match(read('README.en.md'), /pinched in the order 3, 5, 2, 1, 4/);
});

test('the page description for crawlers matches the text the script sets, and the share image keeps its name', () => {
  const html = read('index.html'), app = read('app.js');
  const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(app.includes("U('" + description + "', '"), 'app.js sets a different Japanese description');
  assert.match(description, /ピンタンブラー錠/);
  const shared = html.match(/<meta property="og:description" content="([^"]+)">/)[1];
  assert.match(shared, /ピンタンブラー錠/);
  assert.match(shared, /27枚の座学カードと22問の確認問題/);
  assert.match(html, /<meta property="og:image" content="https:\/\/ipusiron\.github\.io\/pin-tumbler-explorer\/assets\/screenshot1\.png">/);
  assert.ok(fs.existsSync(path.join(root, 'assets', 'screenshot1.png')));
});

test('the use cases begin with why a fictional lock helps, citing the law on lock-opening tools', () => {
  const ja = read('README.md'), en = read('README.en.md');
  const law = 'https://laws.e-gov.go.jp/law/415AC0000000065/';
  const jaCases = ja.slice(ja.indexOf('## 🎯 ユースケース'), ja.indexOf('- すべての条件が必要な仕組みを見せる'));
  const enCases = en.slice(en.indexOf('## 🎯 Use cases'), en.indexOf('- Show a system that needs every condition'));
  assert.match(jaCases, /錠前の守りを考えるには、どのように破られるかを知る必要があります。/);
  assert.ok(jaCases.includes('[特殊開錠用具の所持の禁止等に関する法律](' + law + ')'));
  assert.match(jaCases, /ブラウザーの中の架空の錠前で確かめられます。/);
  assert.match(enCases, /To think about how a lock defends itself, you need to know how it can be defeated\./);
  assert.ok(enCases.includes('[Act on Prohibition of Possession of Special Unlocking Tools](' + law + ')'));
  assert.match(enCases, /on a fictional lock in your browser/);
});

test('the sources for the bump key include TOOOL, LockWiki and Wikipedia, and the cards say the model shows only one method', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    for (const url of ['https://toool.nl/images/7/75/Bumping.pdf', 'https://www.lockwiki.com/index.php/Bumping', 'https://en.wikipedia.org/wiki/Lock_bumping']) assert.ok(html.includes(url), url);
    const pull = html.slice(html.indexOf('id="theory-17"'), html.indexOf('id="theory-18"'));
    assert.match(pull, lang === 'ja' ? /この模型は、このやり方は再現していません。/ : /This model does not show this method\./);
    // No filing amounts in millimetres in the cards.
    assert.doesNotMatch(html.slice(html.indexOf('id="theory-13"'), html.indexOf('id="theory-18"')), /\d\s?mm|ミリ/);
  }
});

test('card 13 on the bump key tools keeps three paragraphs, and card 14 tells the two ways to strike with its own diagram', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const ja = lang === 'ja';
    const html = context.PinContent.learning(lang);
    const card = id => html.slice(html.indexOf('id="theory-' + id + '"'), html.indexOf('</article>', html.indexOf('id="theory-' + id + '"'))).replace(/<wbr>/g, '');
    const card13 = card('13'), card14 = card('14');
    assert.match(card13, /data-example="bump-tools"/);
    assert.equal((card13.match(/<p>/g) || []).length, 3);
    assert.match(card13, ja ? /999キー/ : /999 key/);
    assert.match(card13, ja ? /「ピーク」/ : /called a peak/);
    assert.match(card13, ja ? /バンプハンマーは/ : /A bump hammer is/);
    assert.match(card14, ja ? /<span class="kicker">14<\/span> たたき方は2つ：プル型とプッシュ型<\/h3>/ : /<span class="kicker">14<\/span> Two ways to strike: pulling back and minimal movement<\/h3>/);
    assert.match(card14, /data-example="bump-ways"/);
    assert.equal((card14.match(/<p>/g) || []).length, 1);
    assert.match(card14, ja ? /たたき方はプル型とプッシュ型の2つあり、[\s\S]*先も同じだけ削ります。<\/p>/ : /There are two ways to strike a bump key,[\s\S]*so the tip is filed by as much\.<\/p>/);
    assert.match(card14, ja ? /aria-label="上は、肩と先を少しだけ削った/ : /aria-label="Top: a bump key for the minimal-movement method/);
    assert.match(card('15'), /data-example="bump-principle"/);
  }
});

test('the anti-picking pins take three cards: the shapes, the false set, and counter-rotation, each with its own diagram', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const ja = lang === 'ja';
    const html = context.PinContent.learning(lang);
    const card = id => html.slice(html.indexOf('id="theory-' + id + '"'), html.indexOf('</article>', html.indexOf('id="theory-' + id + '"'))).replace(/<wbr>/g, '');
    const [shapes, falseSet, counter] = [card('18'), card('19'), card('20')];
    assert.match(shapes, ja ? /<span class="kicker">18<\/span> アンチピッキングピン：くびれた形のピン<\/h3>/ : /<span class="kicker">18<\/span> Anti-picking pins: pins with a narrow waist<\/h3>/);
    assert.match(shapes, /data-example="security-pins"/);
    assert.equal((shapes.match(/<p>/g) || []).length, 2);
    assert.match(shapes, ja ? /セレイテッドピン[\s\S]*ふつうのピンと同じく開きます。<\/p>/ : /serrated pins[\s\S]*just as with standard pins\.<\/p>/);
    assert.doesNotMatch(shapes, ja ? /フォールスセット|カウンターローテーション/ : /false set|counter-rotation/i);
    assert.match(falseSet, ja ? /<span class="kicker">19<\/span> フォールスセット：くびれで内筒が少し回る<\/h3>/ : /<span class="kicker">19<\/span> False set: the waist lets the plug turn a little<\/h3>/);
    assert.match(falseSet, /data-example="false-set"/);
    assert.equal((falseSet.match(/<p>/g) || []).length, 1);
    assert.match(falseSet, /href="#theory-18"/);
    assert.match(falseSet, ja ? /これを「フォールスセット」と呼びます。<\/p>/ : /This is called a false set\.<\/p>/);
    assert.match(counter, ja ? /<span class="kicker">20<\/span> カウンターローテーション：太い所が内筒を押し戻す<\/h3>/ : /<span class="kicker">20<\/span> Counter-rotation: the wide part pushes the plug back<\/h3>/);
    assert.match(counter, /data-example="counter-rotation"/);
    assert.equal((counter.match(/<p>/g) || []).length, 1);
    assert.match(counter, /href="#theory-19"/);
    assert.match(counter, ja ? /これを「カウンターローテーション」と呼びます。[\s\S]*ピックでは開けにくくなります。<\/p>/ : /This is called counter-rotation\.[\s\S]*harder to open with a pick\.<\/p>/);
    assert.match(counter, ja ? /aria-label="左は、スプールピンをさらに押し上げて/ : /aria-label="Left: a spool pin lifted further/);
    assert.match(card('21'), /data-example="mushroom"/);
    assert.match(card('22'), /data-example="security-impact"/);
  }
});

test('Japanese card titles break only between phrases: <wbr> at each break, and keep-all for the rest', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  const titles = [...context.PinContent.learning('ja').matchAll(/<h3><span class="kicker">\d+<\/span> (.+?)<\/h3>/g)].map(m => m[1]);
  assert.equal(titles.length, 27);
  for (const title of titles) {
    const parts = title.split('<wbr>');
    assert.ok(parts.length >= 2, title);
    // Each phrase is short enough to stay on one line, and a full-width colon
    // or comma always ends a phrase.
    for (const part of parts) {
      assert.ok(part.length <= 13, part);
      assert.doesNotMatch(part.slice(0, -1), /[：、]/, part);
    }
  }
  assert.ok(titles.includes('カウンターローテーション：<wbr>太い所が<wbr>内筒を<wbr>押し戻す'));
  // English titles have no marks.
  assert.doesNotMatch(context.PinContent.learning('en').match(/<h3>[\s\S]*<\/h3>/)[0], /<wbr>|\|/);
  assert.match(read('style.css'), /\.theory-card h3\{word-break:keep-all;overflow-wrap:anywhere\}/);
});

test('the card on the cut edge and the back: Japanese names in Japanese only, and the peak is not the cut edge', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  const ja = context.PinContent.learning('ja'), en = context.PinContent.learning('en');
  const jaCard = ja.slice(ja.indexOf('id="theory-23"'), ja.indexOf('id="theory-24"'));
  const enCard = en.slice(en.indexOf('id="theory-23"'), en.indexOf('id="theory-24"'));
  assert.match(jaCard, /「腹」/); assert.match(jaCard, /「背中（背）」/); assert.match(jaCard, /腹とは別のもの/);
  assert.match(enCard, /the cut edge/); assert.match(enCard, /the back/); assert.match(enCard, /not the cut edge/);
  assert.doesNotMatch(enCard, /\bhara\b|\bse\b/i);
});

test('the quiz tab has twenty-two questions in four groups, each pointing to a card that states the answer', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  const facts = ['鍵と一緒に回ります', '鍵が下ピンを押し上げます', '上から順にバネ、上ピン、下ピン', '内筒と外筒の境目を「シアライン」と呼びます',
    '上ピンが内筒と外筒の両方に入っているので、内筒は回りません', 'この下ピンが内筒を止めます', '3125通り', '下ピンが上へ動けないので',
    '最初に穴のふちに当たった1本だけが', 'ピックを下げると、上ピンはバネに押されて元に戻ります', 'この下ピンが内筒を止めます',
    '勢いが上ピンへ移って', '回す力がなければ、上ピンはバネに押されて元に戻ります', '引き金を何度も引くのと同じことが続けて起こります',
    '切り込みを全部いちばん深く', '鍵が奥まで入らず、たたいても下ピンが押し上がらない', 'くびれは細いので、内筒が数度回ります',
    'くびれも含めた上ピン全体がシアラインを越えた一瞬に', '押し上げるにつれて内筒が少しずつ戻り', '鍵山を刻む側のまっすぐな縁を「腹」', '背中（この図の下端）から', '鍵山が高い＝削る深さが小さい'];
  for (const lang of ['ja', 'en']) {
    const ja = lang === 'ja';
    const page = context.PinContent.quizPage(lang);
    const html = context.PinContent.learning(lang);
    // Four groups, with headings made like the groups of cards.
    const groups = page.split('<section class="theory-group"').slice(1);
    assert.deepEqual(groups.map(part => (part.match(/<fieldset class="quiz-item"/g) || []).length), [4, 4, 11, 3]);
    assert.deepEqual(groups.map(part => part.match(/<h2 id="quiz-group-\d">([^<]+)<\/h2>/)[1]),
      ja ? ['部品の名前', '開く仕組み', '道具で開ける', '鍵の形を読む言葉'] : ['Names of the parts', 'How the lock opens', 'Open with tools', 'Words for the shape of a key']);
    // The right answers: spread over the three positions (7, 7, 8), never three in a row at the same one.
    const answers = context.PinContent.quiz(lang);
    assert.deepEqual([0, 1, 2].map(k => answers.filter(a => a.correct === k).length), [7, 7, 8]);
    for (let i = 2; i < answers.length; i++) assert.ok(!(answers[i].correct === answers[i - 1].correct && answers[i].correct === answers[i - 2].correct), 'question ' + (i + 1));
    assert.deepEqual(answers.map(a => a.correct), context.PinContent.quiz(ja ? 'en' : 'ja').map(a => a.correct));
    // The card each question points to states the answer.
    if (ja) answers.forEach((answer, i) => {
      const card = html.slice(html.indexOf('id="theory-' + answer.card + '"'), html.indexOf('</article>', html.indexOf('id="theory-' + answer.card + '"')));
      assert.ok(card.includes(facts[i]), 'question ' + (i + 1) + ' card ' + answer.card);
    });
    // Questions on behavior worked out from this model say so, in the question and the reason.
    for (const i of [15, 17, 18]) {
      const item = page.slice(page.indexOf('id="quiz-q-' + i + '"'), page.indexOf('</fieldset>', page.indexOf('id="quiz-q-' + i + '"')));
      assert.equal((item.match(ja ? /この模型では/g : /In this model/gi) || []).length, 2, 'question ' + (i + 1));
    }
    if (ja) {
      const legends = [...page.matchAll(/<legend>問\d+　((?:[^<]|<wbr>)+)<\/legend>/g)].map(m => m[1]);
      // Questions keep their phrases whole too.
      for (const text of legends) assert.ok(text.includes('<wbr>'), text);
      assert.equal(legends.length, 22);
      for (const text of legends) assert.match(text.replace(/<wbr>/g, ''), /か。$/, text);
      const choices = [...page.matchAll(/<span class="quiz-choice">((?:[^<]|<wbr>)+)<\/span>/g)].map(m => m[1].replace(/<wbr>/g, ''));
      assert.equal(choices.length, 66);
      for (const choice of choices) assert.doesNotMatch(choice, /です$|ます$|。$/, choice);
      // A long choice keeps its phrases whole (word-break: keep-all, with <wbr> between phrases).
      for (const choice of [...page.matchAll(/<span class="quiz-choice">((?:[^<]|<wbr>)+)<\/span>/g)].map(m => m[1])) assert.ok(choice.replace(/<wbr>/g, '').length < 7 || choice.includes('<wbr>'), choice);
      assert.doesNotMatch(page, /[ぁ-んァ-ヶ一-龠] [0-9A-Za-z]|[0-9A-Za-z] [ぁ-んァ-ヶ一-龠]/);
      assert.doesNotMatch(page, /てみる|効く|走る|おすすめ/);
    }
    // No question asks how much to file or how hard to strike.
    assert.doesNotMatch(page, ja ? /何mm|ミリ|力加減|どのくらいの力/ : /\bmm\b|how hard/i);
  }
  assert.match(context.PinContent.help('ja'), /確認問題：3つの中から選ぶ22問/);
  assert.match(context.PinContent.help('en'), /Quiz: twenty-two questions/);
});

test('a link to a card keeps the brackets around it on its line', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    const links = [...html.matchAll(/<a href="#theory-\d\d">[^<]+<\/a>/g)];
    assert.ok(links.length >= 15, lang);
    // Every link sits in a span that does not break, with the brackets next to it.
    assert.equal((html.match(/<span class="nowrap">[（(]?<a href="#theory-\d\d">[^<]+<\/a>[）)]?<\/span>/g) || []).length, links.length);
    assert.doesNotMatch(html, /[（(]<span class="nowrap"><a|<\/a><\/span>[）)]/);
  }
  assert.match(read('style.css'), /\.nowrap\{white-space:nowrap\}/);
});

test('card 21 tells how a mushroom pin differs from a spool pin, as the model behaves', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const ja = lang === 'ja';
    const html = context.PinContent.learning(lang);
    const card = html.slice(html.indexOf('id="theory-21"'), html.indexOf('</article>', html.indexOf('id="theory-21"'))).replace(/<wbr>/g, '');
    assert.match(card, ja ? /<span class="kicker">21<\/span> マッシュルームピン：斜めの面で少しずつ押し戻す<\/h3>/ : /<span class="kicker">21<\/span> Mushroom pins: a bevel that pushes back little by little<\/h3>/);
    assert.match(card, /data-example="mushroom"/);
    assert.equal((card.match(/<p>/g) || []).length, 4);
    for (const n of ['18', '19', '20']) assert.match(card, new RegExp('href="#theory-' + n + '"'), n);
    assert.match(card, ja ? /6°から一度に元の位置へ戻り、上に残っていた1番と4番の上ピンが同時に落ちます/ : /goes back from 6° to where it started all at once, and driver pins 1 and 4, which had stayed up, drop together/);
    assert.match(card, ja ? /上ピンも4番、1番の順に1本ずつ落ちます/ : /pin 4 and then pin 1/);
    assert.match(card, ja ? /とする資料もあります。/ : /Some sources say/);
    assert.match(card, ja ? /「ピン」でスプールとマッシュルームを切り替えると/ : /Switch between Spool and Mushroom under Pin/);
  }
  // The numbers in the card are the ones the model gives with the initial settings.
  const NEED = [3, 5, 2, 4, 3];
  const run = kind => {
    let s = core.updateTool(core.createToolState(), { type: 'configure', tension: true, security: kind });
    const c = (i, lift) => { s = core.updateTool(s, { type: 'contact', selected: i, inserted: 1, lift }); };
    for (const i of [2, 4]) { c(i, NEED[i]); c(i, 0); }
    c(1, 2); c(1, 0);
    for (const i of [0, 3]) { c(i, NEED[i]); c(i, 0); }
    return [3.5, 3.6, 4, 4.1, 4.5].map(lift => { c(1, lift); return [+(core.sampleTool(s).extra * 6).toFixed(1), s.set.map((v, i) => v ? i + 1 : '').join('')]; });
  };
  assert.deepEqual(run('spool'), [[6, '1345'], [0, '35'], [0, '35'], [0, '35'], [0, '35']]);
  assert.deepEqual(run('mushroom'), [[6, '1345'], [5.4, '1345'], [3, '135'], [2.4, '35'], [0, '35']]);
});
