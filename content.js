(function (root) {
  'use strict';

  // Only the fixed copy below is inserted as HTML. No user text is accepted.
  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  const cards = {
    ja: [
      ['内筒と外筒の位置', 'parts',
        '鍵穴のある円柱が内筒で、その周囲を外筒が囲んでいます。鍵を回すと内筒が回り、外筒は固定されたままです。',
        '内筒と外筒を入口側から見た断面図'],
      ['上下ピンとばねの働き', 'pair',
        '下ピンは鍵に接し、その上に上ピンとばねが並んでいます。鍵が下ピンを持ち上げると、上ピンも上がってばねが縮みます。鍵の低い部分が来ると、ばねに押されて上下のピンが下がります。',
        '下ピン、上ピン、ばねが並んだ1組の図'],
      ['鍵山はピンが当たる刻み', 'key-bitting',
        'この教材では、下ピンが当たる各刻みを「鍵山（かぎやま）」と呼びます。図で色を付けた部分が、ピンを支える接触面です。鍵山はショルダー（つまみ寄りの段）の近くから数えます。',
        'ピンが当たる5か所の刻みを強調し、ショルダー側から鍵山を数える図'],
      ['鍵山の高さは背中から測る', 'key-height',
        ['鍵山の高さは、背中（この図の下端）から、下ピンが接する刻みの底までの垂直距離です。この教材でいう「残る高さ」で、英語の root depth に当たります。',
          '鍵を同じ高さで支えると、この寸法が大きいほど下ピンが高くなります。画面の1〜5は残る高さを変える教材用の値で、実物の刻み番号とは別です。'],
        '下ピンが刻みの底に接し、鍵の背中から接触面までの鍵山の高さを寸法線で示した図'],
      ['鍵山が高い＝削る深さが小さい', 'key',
        ['この教材の「削る深さ」は、削る前の上端から刻みの底までの垂直距離です。英語の bitting depth に当たります。',
          '同じ刃では「鍵山が高い＝削る深さが小さい（浅い刻み）」「鍵山が低い＝削る深さが大きい（深い刻み）」という関係です。鍵山が高いほど、下ピンの持ち上がりも大きくなります。'],
        '1本の鍵の深い刻みと浅い刻みを、共通の下端からの接触面の高さで比べる図'],
      ['ピッチは接触位置の横間隔', 'pitch',
        ['ピッチは、隣り合うピンの接触位置の中心どうしを結ぶ横の間隔です。残る高さや削る深さとは別の寸法で、このモデルでは5か所を等間隔に配置しています。',
          '隣の刻みと高さが同じだと、上面がつながって平らに見えることがあります。その場合も、接するピンの位置は別々です。'],
        '隣り合うピンの接触位置を示す縦線と、中心間の横のピッチを示す図'],
      ['シアラインと回る条件', 'aligned',
        'シアラインは内筒と外筒の境界で、鍵がないときも存在します。上下ピンの境目がすべてこの境界にそろうと、ピンに妨げられず内筒を回せます。本ツールでは、完全挿入して全組がそろった状態で止まります。「内筒を回す」を押すと回転します。',
        '5組の上下ピンの境目がシアラインにそろった図'],
      ['合わない鍵で止まる理由', 'wrong',
        '持ち上げ不足では上ピンが、持ち上げすぎでは下ピンが内筒と外筒の境界をまたぎます。1組でもまたがっていれば、そのピンが内筒の回転を妨げます。',
        '上ピンが妨げる例と下ピンが妨げる例の比較図'],
      ['回した後に鍵を抜くまで', 'return',
        '回転中は、鍵と下ピンが内筒と一緒に動き、上ピンとばねは外筒側に残ります。このモデルでは元の角度に戻してから鍵を抜きます。抜くときも鍵の輪郭に沿ってピンが上下し、最後は上ピンが再び境界をまたぎます。',
        '回転した内筒を元の角度に戻す図']
    ],
    en: [
      ['The plug and the housing', 'parts',
        'The cylinder containing the keyway is the plug. The housing surrounds it. Turning the key rotates the plug while the housing stays still.',
        'Front cross-section showing the plug and housing'],
      ['Key pins, driver pins, and springs', 'pair',
        'Each key pin rests on the key, with a driver pin and a spring above it. A rising tooth lifts both pins and compresses the spring. As a lower part of the key passes underneath, the spring pushes the pins down.',
        'One pair of pins with its spring'],
      ['Cuts at pin positions', 'key-bitting',
        'Here, the Japanese term kagiyama refers to each cut where a key pin rests. The highlighted surfaces support the pins. Count the cuts from the shoulder, the step near the bow.',
        'Five cuts are highlighted at the pin-contact surfaces and numbered from the shoulder'],
      ['Measuring cut height from the back', 'key-height',
        ['Kagiyama height is measured vertically from the back of the blade, shown at the bottom, to the cut root where the key pin rests. This is the remaining height in this model, or root depth.',
          'With the key supported at the same level, a larger root depth places the key pin higher. Values 1–5 adjust this height in the teaching model; they are separate from real key-cut codes.'],
        'A key pin rests at a cut root, with a dimension line measuring from the back of the blade to the contact surface'],
      ['Higher cut surface = shallower cut', 'key',
        ['Here, cutting depth is the vertical distance from the original uncut top edge to the bottom of the cut. The locksmithing term is bitting depth.',
          'On the same blade, a higher cut surface means a smaller cutting depth (a shallower cut). A lower cut surface means a greater cutting depth (a deeper cut). A higher cut surface lifts the key pin farther.'],
        'Two cuts on one key blade compared from their shared bottom edge: a low surface in a deep cut and a high surface in a shallow cut'],
      ['Pitch is the horizontal spacing', 'pitch',
        ['Pitch is the horizontal distance between the centers of neighboring pin-contact positions. It is separate from the surface height or how deeply a cut is made. This model places all five contact positions at equal intervals.',
          'Cuts at the same height can join into a flat-looking surface. They still correspond to separate pin positions.'],
        'Vertical lines mark neighboring pin-contact centers and a horizontal dimension shows their pitch'],
      ['The shear line and the turning condition', 'aligned',
        'The shear line is the boundary between the plug and housing; it exists even without a key. When every junction between a key pin and driver pin meets this boundary, the plug can turn. This tool stops after full insertion, even when all five junctions align. Press Turn the plug to start the rotation.',
        'Five pin junctions aligned with the shear line'],
      ['Why an incorrect key blocks rotation', 'wrong',
        'If a key pin is too low, its driver pin crosses the boundary between plug and housing. If it is too high, the key pin crosses that boundary instead. A single pin crossing the boundary is enough to block the plug.',
        'A driver pin blocking rotation compared with a key pin blocking rotation'],
      ['Returning the plug and removing the key', 'return',
        'The key and key pins turn with the plug, while the driver pins and springs remain in the housing. In this model, return the plug to its starting angle before removing the key. During withdrawal the pins follow the key profile again, and the driver pins finally cross the boundary.',
        'The rotated plug returning to its starting angle']
    ]
  };

  const quizzes = {
    ja: [
      ['1組だけ上下ピンの境目がずれていても、内筒は回りますか？', 'no',
        '1組でもピンが内筒と外筒の境界をまたぐと、回転を妨げます。', 'aligned'],
      ['持ち上げすぎでは、下ピンが内筒の回転を妨げますか？', 'yes',
        '下ピンの上端がシアラインを越えて外筒側へ入り、回転を妨げます。', 'wrong'],
      ['このモデルでは、回転後に鍵を抜く前に内筒を元の角度へ戻しますか？', 'yes',
        '元の角度に戻すと上下ピンの通り道がそろい、鍵の抜去に合わせてピンが上下できます。', 'return'],
      ['鍵の下端をそろえて比べると、深く削った刻みほど上面は高くなりますか？', 'no',
        '深く削るほど上面は低く残り、下ピンの持ち上がりは小さくなります。', 'key'],
      ['ピッチは、隣り合う刻みの上面の高さの差ですか？', 'no',
        'ピッチは接触位置の中心どうしの横間隔です。同じ高さが続いても、別々のピン位置にはピッチがあります。', 'pitch']
    ],
    en: [
      ['Can the plug turn if just one pin junction is out of alignment?', 'no',
        'Even one pin crossing the boundary between plug and housing blocks rotation.', 'aligned'],
      ['If a key pin is lifted too high, does that key pin block rotation?', 'yes',
        'The top of the key pin extends past the shear line into the housing and blocks rotation.', 'wrong'],
      ['In this model, should you return the plug to its starting angle before removing the key?', 'yes',
        'Returning the plug aligns the pin chambers, allowing the pins to move as the key is withdrawn.', 'return'],
      ['With the key bottoms aligned, does a deeper cut leave a higher contact surface?', 'no',
        'A deeper cut leaves a lower surface and lifts the key pin less.', 'key'],
      ['Is pitch the difference in height between neighboring cut surfaces?', 'no',
        'Pitch is the horizontal spacing between contact centers. Separate pin positions still have this spacing when their cuts are at the same height.', 'pitch']
    ]
  };

  function learning(lang) {
    const language = lang === 'en' ? 'en' : 'ja';
    const en = language === 'en';
    const cardNumbers = Object.fromEntries(cards[language].map(function (card, i) {
      return [card[1], String(i + 1).padStart(2, '0')];
    }));
    const cardHTML = cards[language].map(function (card, i) {
      const number = String(i + 1).padStart(2, '0');
      const paragraphs = Array.isArray(card[2]) ? card[2] : [card[2]];
      return '<article class="card theory-card" id="theory-' + number + '" tabindex="-1">' +
        '<h3><span class="kicker">' + number + '</span> ' + escape(card[0]) + '</h3>' +
        '<svg class="theory-svg" data-example="' + card[1] + '" role="img" aria-label="' + escape(card[3]) + '"></svg>' +
        paragraphs.map(function (paragraph) { return '<p>' + escape(paragraph) + '</p>'; }).join('') + '</article>';
    }).join('');
    const quizHTML = quizzes[language].map(function (question, i) {
      const referenceNumber = cardNumbers[question[3]];
      return '<fieldset data-correct="' + question[1] + '" data-explanation="' + escape(question[2]) + '">' +
        '<legend>' + (i + 1) + '. ' + escape(question[0]) + '</legend>' +
        '<div class="controls">' +
        '<button type="button" data-quiz="' + i + '" data-answer="yes" aria-describedby="quiz-feedback-' + i + '">' + (en ? 'Yes' : 'はい') + '</button>' +
        '<button type="button" data-quiz="' + i + '" data-answer="no" aria-describedby="quiz-feedback-' + i + '">' + (en ? 'No' : 'いいえ') + '</button></div>' +
        '<p class="quiz-feedback" id="quiz-feedback-' + i + '" role="status" aria-live="polite" aria-atomic="true"></p>' +
        '<a href="#theory-' + referenceNumber + '">' + (en ? 'Review card ' : 'カード') + referenceNumber + (en ? '' : 'を読む') + '</a></fieldset>';
    }).join('');
    return '<div class="cards-grid">' + cardHTML + '</div>' +
      '<section class="card quiz" aria-labelledby="quiz-title"><h2 id="quiz-title">' + (en ? 'Check your understanding' : '理解を確かめる') + '</h2>' + quizHTML + '</section>' +
      '<section class="card" aria-labelledby="sources-title"><h2 id="sources-title">' + (en ? 'Model and sources' : '表示するモデルと参考資料') + '</h2>' +
      '<p>' + (en ? 'This fictional five-pair model shows the mechanism up to rotation of the plug. Its dimensions do not match a particular product. The diagrams are original illustrations.' : '5組のピンを持つ架空の錠前で、内筒が回るまでを表示します。寸法は特定の製品に対応していません。図は本ツール用に作成しています。') + '</p>' +
      '<p class="small">' + (en ? 'The Japanese terms for key cuts, their height, and pitch follow IPUSIRON’s book ハッカーの学校 鍵開けの教科書, in the section on parts of a key.' : '鍵山・高さ・ピッチの呼び方は、IPUSIRON『ハッカーの学校 鍵開けの教科書』の「鍵の部分名称」を参考にしています。') + '</p>' +
      '<p class="small">' + (en ? 'Depth and cut depth can refer to either dimension in reference material. Check the stated measurement reference; the word alone is not enough.' : '資料の depth や cut depth は、削る深さにも残る高さにも使われます。名称だけで判断せず、測定基準を確認します。') + '</p>' +
      '<div class="reference-links">' +
      '<a href="https://www.yaledws.co.uk/uk/en/about-us/history-of-yale/the-yale-pin-tumbler-invention" target="_blank" rel="noopener noreferrer">Yale: The Yale Pin-tumbler invention</a>' +
      '<a href="https://s7d5.scene7.com/is/content/BDHHI/reykey%20instruction/pin-tumber-locks.pdf" target="_blank" rel="noopener noreferrer">Kwikset: How a Pin and Tumbler Lock Works (PDF)</a>' +
      '<a href="https://www.schlage.com/content/dam/sch-us/documents/pdf/installation-manuals/P513-325.pdf" target="_blank" rel="noopener noreferrer">Schlage: Rekeying Quick Start Guide (PDF)</a>' +
      '<a href="https://www.framon.com/pdfs/manuals/Framon-Depth-and-Space-Manual.pdf" target="_blank" rel="noopener noreferrer">Framon: Depth &amp; Space Manual (PDF, p. 3)</a>' +
      '<a href="https://www.goal-lock.com/support/faq.html" target="_blank" rel="noopener noreferrer">' + (en ? 'GOAL: FAQ (key-cut terminology)' : 'GOAL：よくいただくご質問（カギ山の用語）') + '</a>' +
      '<a href="https://www.listcouncil.org/wp-content/uploads/2022/12/LIST-Dictionary-UPDATED_12-25-22.html" target="_blank" rel="noopener noreferrer">LIST Council: The Professional Locksmith Dictionary (root depth / bitting depth)</a>' +
      '<a href="https://patents.google.com/patent/JP2614818B2/ja" target="_blank" rel="noopener noreferrer">' + (en ? 'JP2614818B2: an example of kagiyama height terminology, paragraph 0011' : '特許JP2614818B2：鍵山の高さという用例（段落0011）') + '</a>' +
      '<a href="https://blackbag.toool.nl/?p=3402" target="_blank" rel="noopener noreferrer">TOOOL: Wooden lock; Binding order demo</a>' +
      '<a href="https://eric.van.al/media/physec/onepage.pdf" target="_blank" rel="noopener noreferrer">Eric Van Albert: The One Page Guide to Lockpicking (PDF)</a>' +
      '</div></section>';
  }

  function help(lang) {
    const en = lang === 'en';
    const sections = en ? [
      ['Inserting and turning a key', 'Select a key and start the insertion animation. The pins follow the teeth as the key moves in. Insertion stops with the plug at its starting angle. If every pin junction is aligned, press Turn the plug. Use Return plug to return to the starting angle. Each rotation button also pauses and resumes its motion.'],
      ['Moving the key directly', 'With the plug at its starting angle, drag the key left or right in the side view to insert or withdraw it. The key moves horizontally and stays where you release it. You can also use the insertion slider and the insertion or withdrawal buttons.'],
      ['Reading the cross-sections and pin numbers', 'The side view numbers the pin pairs from 1 at the entrance to 5 at the back. Select a number to inspect that pair from the front. The front view shows the current rotation; during rotation, the side view keeps the pin positions from before the turn for reference.'],
      ['Comparing keys and changing cuts', 'Try the matching key and keys with different cuts. After editing a cut, start with the key outside the lock and watch the insertion again. Key pins are orange and driver pins are blue; the labels also identify them.'],
      ['When the plug does not turn', 'The status shows which pin is too low or too high. With the plug at its starting angle and the animation paused, you can withdraw an incorrect key or a partly inserted key. Return a rotated plug to its starting angle before withdrawing the key.'],
      ['Moving the pick directly', 'Drag the pick sideways in the side view to position its tip near a pin, then upward to lift. Moving to another pin lowers the pick first. A numbered circle or a pin button places the tip directly beneath that pin. Releasing the drag lowers the pick without changing its horizontal position. Driver pins held by tension stay in place. The lift slider keeps its set height for observation; use Lower the pick to stop lifting.'],
      ['Tension and hole offsets', 'In Insert a tool, compare a pick alone with a pick under tension. The top diagram exaggerates hole-center offsets and the small movement of the plug. Direction and layout change which pin binds first. A held driver pin stays above the shear line when its key pin drops. Releasing tension clears the held pins.'],
      ['What the model shows', 'A fictional lock with five standard pin pairs. The tension model isolates hole-center offsets; it does not reproduce force magnitude, real friction, or security pins. Door, latch, and bolt motion are outside this display.']
    ] : [
      ['鍵を入れて回す手順', '鍵を選び、挿入のアニメーションを再生します。鍵が進むと、鍵山に沿ってピンが上下します。完全挿入で止まるので、全組の境目を確認して「内筒を回す」を押します。「回転を戻す」で元の角度に戻せます。回転と戻りは、それぞれのボタンで一時停止と再開ができます。'],
      ['鍵を直接動かす', '内筒が元の角度のとき、側面図の鍵を左右にドラッグして挿入や抜去ができます。鍵は水平に動き、離した位置で止まります。スライダーや挿入、抜去のボタンでも操作できます。'],
      ['断面図とピン番号の見方', '横の断面図では、入口から奥へ1〜5番と数えます。番号を選ぶと、その1組を正面から確認できます。回転中は正面図が現在の角度を示し、横の断面図は回す前のピン位置を参考として残します。'],
      ['正しい鍵と違う鍵の比較', '合う鍵と刻みが違う鍵を選んで試せます。鍵山を変えたら、鍵を外した状態から再び挿入して比べます。下ピンは橙、上ピンは青で描き、文字のラベルでも区別します。'],
      ['回せないときの表示', '持ち上げ不足や持ち上げすぎのピンを、番号と理由で表示します。内筒が元の角度で停止していれば、合わない鍵も挿入途中の鍵も抜けます。回転後は、内筒を元の角度へ戻してから鍵を抜きます。'],
      ['ピックを直接動かす', '側面図のピックを左右にドラッグしてピンの近くへ合わせ、上へ動かすと持ち上がります。別のピンへ移すときは、ピックがいったん下がります。図の丸い番号やピン選択ボタンを押すと、先端がそのピンの下へ直接移ります。ドラッグを離すとピックが下がり、左右の位置とテンションで保持した上ピンはそのままです。持ち上げ量のスライダーは、観察用に指定した高さを保ちます。「ピックを下げる」で押す力を抜けます。'],
      ['テンションと穴のずれ', '解錠ツール挿入タブで、ピックだけの場合とテンションをかけた場合を比べます。上面の模式図は穴の中心のずれと内筒の小さな動きを拡大しています。方向と配置を変えると、先に拘束されるピンが変わります。保持された上ピンは、下ピンが下がっても残ります。テンションを解除すると保持も外れます。'],
      ['表示する錠前の範囲', '5組の標準的なピンを持つ架空の錠前です。テンションのモデルは穴の中心ずれに要因を絞り、力の強さ、実物の摩擦、特殊なピンは再現しません。扉やラッチ、ボルトの動きも扱いません。']
    ];
    return '<div class="help-sections">' + sections.map(function (section) {
      return '<section><h3>' + escape(section[0]) + '</h3><p>' + escape(section[1]) + '</p></section>';
    }).join('') + '<p class="small">' + (en ? 'Use Tab to move between controls, and the arrow keys to adjust a focused slider. Close help with the × button at the top right or the Esc key.' : 'Tabキーで操作対象を移り、スライダーにフォーカスがあるときは矢印キーで調整できます。ヘルプは右上の×ボタン、またはEscキーで閉じます。') + '</p></div>';
  }

  root.PinContent = Object.freeze({ learning: learning, help: help });
}(typeof globalThis === 'object' ? globalThis : this));
