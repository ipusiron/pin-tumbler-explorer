(function (root) {
  'use strict';

  // Only the fixed copy below is inserted as HTML. No user text is accepted.
  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }
  function pad(value) { return String(value).padStart(2, '0'); }

  // Each card: title, diagram name, paragraphs, description of the diagram.
  // {NN} inside a paragraph becomes a link to card NN. In a Japanese title,
  // | marks where a line may break (<wbr>); the title keeps each phrase
  // whole (word-break: keep-all in style.css).
  const cards = {
    ja: [
      ['内筒と|外筒', 'parts',
        ['ピンタンブラー錠は、家のドアなどに広く使われている錠前です。2つの筒を重ねた形をしています。',
          '内側の筒が「内筒（ないとう）」です。鍵穴があり、鍵と一緒に回ります。外側の筒が「外筒（がいとう）」です。扉に固定されていて、動きません。',
          '内筒が回ると、その奥につながった部品が動いて、扉が開きます。錠前を開けるとは、内筒を回すことです。'],
        '内筒と外筒を、鍵を入れる側から見た図'],
      ['上下の|ピンと|バネ', 'pair',
        ['内筒と外筒には、縦の穴が開いています。この模型では、穴は5つです。どの穴にも、上から順にバネ、上ピン、下ピンが入っています。上ピンは「トップピン」、下ピンは「ボトムピン」とも呼びます。',
          'バネは、2本のピンをいつも下へ押しています。鍵を入れると、鍵が下ピンを押し上げます。上ピンも一緒に上がり、バネが縮みます。鍵を抜くと、ピンはバネに押されて元の高さに下がります。',
          '下ピンの長さは、穴ごとに違います。上ピンは、5本とも同じ長さです。'],
        'バネ、上ピン、下ピンが縦に並んだ1組の図'],
      ['シアラインと|回る|条件', 'aligned',
        ['内筒と外筒の境目を「シアライン」と呼びます。内筒は、この境目に沿って回ります。',
          '鍵がないとき、上ピンはバネに押されて下がり、シアラインをまたいでいます。上ピンが内筒と外筒の両方に入っているので、内筒は回りません。扉が開かないように通す横棒、閂（かんぬき）と同じ働きです。',
          '合う鍵を奥まで入れると、5本とも、上ピンと下ピンの切れ目がシアラインにそろいます。シアラインをまたぐピンがなくなり、内筒を回せます。',
          'ピンを押し上げるのは、鍵のギザギザです。ギザギザのうち、ピンが乗る所を「鍵山（かぎやま）」と呼びます（くわしくは{24}）。この模型では、鍵山の高さと下ピンの長さを足すと、5か所とも10になります。この10が、シアラインの高さです。鍵山が高い所ほど、下ピンは短くなっています。'],
        '5本とも、上ピンと下ピンの切れ目がシアラインにそろった図。鍵山の高さと下ピンの長さの足し算を、ピンの下に示す'],
      ['合わない|鍵で|止まる|理由', 'wrong',
        ['鍵山が低い所では、ピンを押し上げきれません。上ピンがシアラインをまたいだままになり、内筒を止めます。',
          '鍵山が高い所では、ピンを押し上げすぎます。今度は下ピンの上の端がシアラインを越え、外筒の穴に入ります。この下ピンが内筒を止めます。',
          '5本のうち4本がそろっていても、残りの1本が1段ずれているだけで、内筒は回りません。「鍵を比べる」のタブで確かめられます。',
          'この模型の鍵山は5か所で、高さはそれぞれ5通りです。鍵の形は、全部で5×5×5×5×5＝3125通りあります。この錠前に合うのは、そのうち1本だけです。'],
        '上げ足りないときは上ピンが、上げすぎのときは下ピンが、シアラインをまたぐ図。止めているピンに×の印がある'],
      ['回した|後に|鍵を|抜くまで', 'return',
        ['内筒を回すと、鍵と下ピンは内筒と一緒に回ります。上ピンとバネは、外筒の穴に残ります。',
          '回した位置では、鍵を抜けません。鍵を抜くには、下ピンが鍵山に押されて上下に動く必要があります。ところが、回した位置では下ピンの真上が外筒の壁です。下ピンが上へ動けないので、鍵山が下ピンに当たって止まります。',
          '内筒を元の位置に戻すと、下ピンの真上に外筒の穴が並びます。ピンが上下に動けるようになり、鍵を抜けます。鍵を抜き終えると、上ピンがまたシアラインをまたぎ、内筒は回らなくなります。'],
        '内筒を回した位置では下ピンの真上が外筒の壁になり、元の位置では真上に穴が並ぶ図'],
      ['道具は|2つ：|テンションレンチと|ピック', 'tools',
        ['鍵がなくても、5本の上ピンをシアラインの上へどかせば、内筒は回ります。そのために、道具を2つ使います。1つは、内筒に回す力をかける「テンションレンチ」です。もう1つは、ピンを1本ずつ押し上げる細い棒「ピック」です。',
          '回す力のことを「テンション」と呼びます。英語では、道具をtension wrench、力をtensionと呼ぶことが多く、道具をtorque wrenchやturning tool、力をtorqueと呼ぶ資料もあります。日本では、道具のことも「テンション」と呼ぶことがあります。'],
        'L字に曲がった棒のテンションレンチと、先が少し曲がった細い棒のピックの図'],
      ['1本だけが|先に|挟まれる', 'binding',
        ['5つの穴は、まっすぐ1列に並んでいるように見えます。しかし、工作にはわずかな誤差があり、穴の位置は少しずつずれています（図は、ずれを実際より大きく描いています）。そのため、テンションをかけても、5本の上ピンが同時に当たることはありません。最初に穴のふちに当たった1本だけが、内筒の穴のふちと外筒の穴のふちに挟まれます。これを「バインド」と呼びます。'],
        '5つの穴を上から見た図。外筒の穴と内筒の穴が少しずつずれていて、3番の上ピンだけが2つの穴のふちに挟まれている'],
      ['テンションが|ないと、|どのピンも|挟まれない', 'no-tension',
        ['テンションをかけていないときは、内筒が回ろうとしません。そのため、上ピンはどの穴のふちにも当たらず、挟まれるピンはありません。',
          'この状態でピンを押し上げ、切れ目がシアラインに届いても、内筒は回りません。上ピンが乗る内筒のふちができないので、ピックを下げると、上ピンはバネに押されて元に戻ります。どのピンから押し上げても同じです。「道具で開ける」でヒントを入れても印が出ないのは、挟まれているピンがないからです。'],
        '左は、テンションをかけずに、ピックで1本の上ピンを押し上げ、上ピンと下ピンの切れ目がシアラインに届いた図。右は、ピックを下げたあと、上ピンがバネに押されて元に戻り、シアラインをまたいだ図'],
      ['上ピンを|1本ずつ|上に|残す', 'set',
        ['挟まれたピンをピックで押し上げ、上ピンと下ピンの切れ目がシアラインに届くと、内筒がわずかに回ります。ピックを下げても、上ピンは下がりません。わずかに回った内筒のふちに乗って、シアラインの上に残ります。これを「セット」と呼びます。内筒がわずかに回ったので、今度は別の1本が挟まれます。',
          '同じことを5本すべてでくり返すと、かんぬきがなくなり、内筒が回ります。挟まれる順番は錠前1個ごとに違い、外からは見えません。実物の錠前には、ピンの形を変えたり穴のずれを小さくしたりして、この開け方を難しくしたものがあります。「道具で開ける」のタブで確かめられます。'],
        '左は、挟まれたピンをピックで押し上げ、切れ目がシアラインに届いた図。右は、ピックを下げたあと、上ピンがシアラインの上に残り、下ピンとの間にすきまができた図'],
      ['ピックガン：|上ピンだけが|跳ねる', 'pickgun',
        ['ピックガンは、引き金を引くと、先の平たい棒（針）が上へ短く動く道具です。英語ではpick gunと呼び、snap gunと呼ぶこともあります。針を下ピンの下に入れて引き金を引くと、針が5本の下ピンを下から同時にたたきます。',
          'ニュートンのゆりかごという、糸でつるした球を並べたおもちゃがあります。片端の球をぶつけると、間の球はほとんど動かず、反対の端の球だけが飛び出します。ピックガンでたたいたピンでも、同じことが起こります。たたかれた下ピンはほとんど動かず、勢いが上ピンへ移って、上ピンだけが跳ね上がります。'],
        'ニュートンのゆりかごで、片端の球をぶつけると反対の端の球だけが飛ぶ図と、ピックガンの針がたたいた下ピンは動かず、上ピンだけが跳ねる図'],
      ['ピックガン：|越えた|上ピンが|上に|残る', 'gun-set',
        ['たたいた一瞬に、跳ねた上ピンが5本ともシアラインを越え、そのときテンション（回す力）がかかっていれば、内筒がわずかに回ります。上ピンは内筒のふちに乗ってシアラインの上に残り、1回で開きます。回す力がなければ、上ピンはバネに押されて元に戻ります。',
          '実際には、ふつうは引き金を何度も引きます。テンションをかけていれば、シアラインを越えた上ピンが、たたくたびに少しずつ上に残っていくこともあります。',
          '「道具で開ける」のタブの手動のピックガンは、これを簡単にしています。5本の上ピンが同じ高さだけ跳ね、1回で5本とも上に残るか、全部戻るかのどちらかです。実物では、ピンの寸法やたたく力で跳ね方が変わり、いつも同じようには動きません。',
          'ピックガンや電動ピックガン（{12}）で、どの錠前でも開くわけではありません。ディスクタンブラー錠やウェーハー錠のように、上ピンと下ピンの組がない錠前には使えません。アンチピッキングピンがあると開きにくくなる、とする資料もあります（{22}）。'],
        '針がたたいた一瞬に、5本の上ピンがすべてシアラインを越えた図。紫の矢印は内筒を回す力'],
      ['電動ピックガン：|たたく動きを|自動で|くり返す', 'electric',
        ['電動ピックガンは、スイッチを入れると、先の平たい棒（針）が細かく震え続ける道具です。もう一度押すと止まります。仕組みは手動のピックガン（{10}）と同じで、針が震えるたびに下ピンをたたき、勢いが上ピンへ移って上ピンが跳ねます。針が震え続けるので、引き金を何度も引くのと同じことが続けて起こります。動かしている間は、大きな音がします。',
          'ふつうは、先を鍵穴に入れてからスイッチを入れます。先に震わせると、先が鍵穴に入れにくいためです。入れたあとは、本体を上下に動かして針の高さを変えます。',
          '針の震えは細かくても強いので、上ピンは大きくはじかれます。開く仕組みは手動のピックガンに近く、震えた一瞬に上ピンがそろってシアラインを越えると、テンション（回す力）で内筒がわずかに回り、上ピンが上に残ります。回す力がなければ、跳ねた上ピンは元に戻ります。',
          'ふつうのピッキングのように、1本から数本ずつそろっていくこともあります。ただし、テンションがかかっているので、上に残った上ピンの下でも下ピンが震え続けて持ち上がり、シアラインに引っかかりやすくなります。そのため、少しずつそろえていく形で開くことは少ないと考えられます。',
          'この模型では、主な仕組みだけを描いています。震えの幅は1通りで、5本の上ピンがそろってシアラインを越えたときだけ上に残ります。針の高さで越えるかどうかが決まり、針が高すぎると、下ピンがシアラインをまたいで内筒が止まります。実物では、ピンの寸法や震え方で変わります。'],
        '横に寝かせた電動ピックガンの針が下ピンの下で震え、下ピンをたたいた一瞬に、3本の上ピンがそろってはじかれ、シアラインを越えた図'],
      ['バンプキーの|道具：|鍵、|ゴムの輪、|バンプハンマー', 'bump-tools',
        ['バンプキーは、その錠前に合う形のブランクキー（まだ切り込みのない鍵）から作る鍵です。切り込みを全部いちばん深く、つまり鍵山を全部いちばん低くしてあります。切り込みの深さの番号をいちばん深い9にそろえることから、999キーとも呼ばれます。奥まで入れても、どの上ピンもシアラインに届きません。',
          '切り込みと切り込みの間には、とがった部分が残ります。これを「ピーク」と呼びます（鍵の縁の「腹」とは別のものです。{23}）。ピークの両側は斜面です。5本ピンの錠前用なら、切り込みが5つ、ピークも5つあります。',
          'ゴムの輪は、プッシュ型（{14}）で肩（刃とつまみの間の段）に付ける薄い輪です。肩が錠前の面に当たって傷めるのを防ぎ、たたいたあと鍵を元の位置へ戻します。厚い輪では、輪がつっかえて鍵が奥まで入らないので、薄いものを使います。バンプハンマーは、鍵の頭（つまみ）の後ろをたたく小さな槌です。先が硬い樹脂で、柄がしなるものがあります。'],
        '「鍵で開ける」の鍵と同じ形の頭を持つバンプキー。刃には同じ形の切り込みとピークが5つずつ等しい間隔で並び、肩と先は少し削ってある。削った肩に薄いゴムの輪が付いている。左にバンプハンマーがある'],
      ['たたき方は|2つ：|プル型と|プッシュ型', 'bump-ways',
        ['たたき方はプル型とプッシュ型の2つあり、鍵の形が少し違います（{17}）。この模型が再現しているのは、奥まで入れたままたたくプッシュ型です。プッシュ型の鍵は、さらに肩（刃とつまみの間の段）と先を少しだけ削ってあり、ふつうの鍵より少し奥まで入ります。肩だけを削っても、先が内筒の奥に当たって、鍵はそれ以上入りません。そのため、先も同じだけ削ります。'],
        '上は、肩と先を少しだけ削ったプッシュ型のバンプキー。下は、肩も先も削っていない鍵。切り込みとピークはどちらも同じで、点線は削る前の肩と先の位置。削った分だけ、上の鍵は奥まで入る'],
      ['バンプキーの|原理：|勢いが|上ピンへ|移る', 'bump-principle',
        ['鍵を奥まで入れると、バネに押されて鍵がわずかに戻ります。各下ピンは、切り込みの底ではなく、自分の切り込みの肩側の斜面に少し乗った位置で止まります。5本とも、斜面に乗る位置は同じです。',
          '鍵の頭をたたくと、ゴムの輪がわずかにつぶれ、鍵が少しだけ奥へ進みます。5本の下ピンは、同じ瞬間に斜面を上って突き上げられます。',
          '突き上げられた下ピンは、その勢い（運動エネルギー）を上ピンへ受け渡します。ピックガン（{10}）と同じです。下ピンはわずかに上がって元に戻り、上ピンだけが高く跳ね上がります。'],
        '3本の下ピンの拡大図。たたく前は、どの下ピンも自分の切り込みの斜面に少し乗っている。たたいた瞬間は、鍵が少しだけ進み、斜面が下ピンを突き上げ、上ピンだけが跳ねる'],
      ['バンプキーの|仕組み：|入れて、|回して、|たたく', 'bump',
        ['プッシュ型の流れは、次のとおりです。まず、鍵を奥まで入れます。鍵はバネに押されてわずかに戻り、肩と錠前の面の間にゴムの輪が挟まります。次に、テンションレンチの代わりに、鍵そのものを軽く回しておきます。そのまま、鍵の頭をたたきます。',
          '跳ねた上ピンが5本とも一度にシアラインを越えた瞬間に、回す力で内筒がわずかに回ります。上ピンは内筒のふちに乗って、シアラインの上に残ります。たたき終わると、ゴムの輪に押されて鍵は元の位置へ戻るので、続けてたたけます。',
          '「道具で開ける」のタブの「鍵」で、ゴムの輪が厚い鍵と、先を削っていない鍵に切り替えると、鍵が奥まで入らず、たたいても下ピンが押し上がらないことを確かめられます。',
          '「道具で開ける」のタブでは、ピックガンと同じく、5本の上ピンが同じ高さだけ跳ねるとしています。図の削った量とゴムの輪の厚さは、見やすくするため実際より大きく描いています。実物では、ピンの寸法やたたく力で跳ね方が変わり、いつも同じようには動きません。'],
        '肩と先を少し削ったバンプキーが奥まで入り、バンプハンマーで頭をたたくと薄いゴムの輪がつぶれて少しだけ進み、上ピンだけが跳ね上がる図'],
      ['プル型：|1段|引いて|たたく', 'bump-pullout',
        ['バンプキーには、もう1つのたたき方としてプル型があります。肩も先も削らず、ゴムの輪も使いません。鍵を奥まで入れてから、ピン1つ分（1段）引いて、頭をたたきます。',
          '1段引くと、どの下ピンも次の切り込みの底に乗り、そのすぐ手前にピークが1つずつ来ます。たたくと鍵は奥まで進み、5本の下ピンは同じ瞬間にピークを乗り越えて突き上げられます。上ピンが跳ねる仕組みは同じです。',
          'たたいたあと、鍵は奥まで入ったままです。もう一度たたくには、もう一度引きます。引かずに奥まで入れたままたたいても、斜面が下ピンの下を進む距離がないので、ピンは跳ねません。この模型は、このやり方は再現していません。'],
        '3本の下ピンの拡大図。1段引いた所では、どの下ピンも切り込みの底に乗り、すぐ手前にピークがある。たたいた瞬間は、どの下ピンもピークの上にあり、上ピンだけが跳ねる'],
      ['アンチピッキングピン：|くびれた|形の|ピン', 'security-pins',
        ['ピックで開けにくくするために、形を変えたピンがあります。アンチピッキングピンやセキュリティピンと呼びます。多くは上ピンに使います。スプールピンは、糸巻き（スプール）のように腰がくびれた形です。マッシュルームピンは、まわりを斜めに削った、きのこのような形です。ほかに、まわりに細い溝を刻んだセレイテッドピンもあります。',
          '合う鍵では、上ピンと下ピンの切れ目がシアラインにそろうので、ふつうのピンと同じく開きます。'],
        'ふつうの上ピン、腰がくびれたスプールピン、斜めに削ったマッシュルームピンの形'],
      ['フォールスセット：|くびれで|内筒が|少し|回る', 'false-set',
        ['ピックで1本ずつ押し上げると、アンチピッキングピン（{18}）では、切れ目より先に、くびれがシアラインに来ます。くびれは細いので、内筒が数度回ります。上に残ったときと同じように回るので、開けかけたように感じます。これを「フォールスセット」と呼びます。'],
        'スプールピンのくびれがシアラインに来て、内筒が少し回り、内筒のふちがくびれに入りこんだ図'],
      ['カウンターローテーション：|太い所が|内筒を|押し戻す', 'counter-rotation',
        ['フォールスセット（{19}）から、さらに押し上げると、くびれの下の太い所がシアラインに来て、内筒を押し戻します。これを「カウンターローテーション」と呼びます。内筒が少し戻らないと、太い所はシアラインを越えられません。戻ったときに、上に残っていたほかのピンが落ちることもあります。どのピンが本当に上に残ったのかがわかりにくくなるので、ピックでは開けにくくなります。'],
        '左は、スプールピンをさらに押し上げて、くびれの下の太い所がシアラインに来た図。内筒のふちが太い所に当たり、紫の矢印の向きに押し戻される。右は、内筒が戻ったために、上に残っていたほかの上ピンがシアラインの下へ落ちた図'],
      ['マッシュルームピン：|斜めの面で|少しずつ|押し戻す', 'mushroom',
        ['マッシュルームピン（{18}）は、くびれの下が斜めの面になっています。スプールピンは、くびれの下が段になっています。くびれの細さは同じなので、くびれがシアラインに来たときのフォールスセット（{19}）は、この模型ではどちらも同じように起こります。',
          '違いが出るのは、さらに押し上げて、くびれの下がシアラインに来たときのカウンターローテーション（{20}）です。この模型の最初の設定では、スプールピンは、段がシアラインを過ぎたところで、内筒が6°から一度に元の位置へ戻り、上に残っていた1番と4番の上ピンが同時に落ちます。マッシュルームピンは、斜めの面がシアラインを通る間、押し上げるにつれて内筒が少しずつ戻り、上ピンも4番、1番の順に1本ずつ落ちます。',
          '資料では、マッシュルームピンはスプールピンの形を変えたものとされ、どちらもフォールスセットとカウンターローテーションを起こすと説明されています。斜めの形のため、挟まれ方がスプールピンより読み取りにくいとする資料や、回す向きによって効き方が変わるとする資料もあります。',
          '「道具で開ける」の「ピン」でスプールとマッシュルームを切り替えると、この違いを見られます。'],
        '左は、スプールピンを押し上げて、くびれの下の段がシアラインを過ぎた図。内筒のふちは太い所に当たり、長い紫の矢印のように一度に押し戻される。右は、マッシュルームピンの斜めの面がシアラインにある図。内筒のふちは斜めの面に当たり、短い紫の矢印のように少しずつ押し戻される。下は、点線の枠で囲んだ、くびれの下の部分の拡大図。スプールは段で角ばっていて、内筒のふちは段の下の太い所に当たる。マッシュルームは斜めの面で、内筒のふちは斜めの面の途中に当たる'],
      ['アンチピッキングピンと、|たたいて|開ける|道具', 'security-impact',
        ['くびれが内筒のふちに挟まれるのは、内筒が少し回ったときです。ピックで1本ずつ押し上げる間、内筒には回す力がかかっていて、上ピンが1本残るたびに少しずつ回ります。そのため、くびれがシアラインに来たところで挟まれます（{19}）。',
          'ピックガン（{10}）やバンプキー（{15}）では、たたかれた下ピンはほとんど動かず、上ピンだけが下ピンから離れて跳ね上がります。5本の上ピンが一度に跳ね、くびれも含めた上ピン全体がシアラインを越えた一瞬に、内筒が回ります（{11}）。そのため、くびれが挟まれる前に、上ピンはシアラインの上へ出ています。この説明は、資料にある「回す力を早くかけすぎなければ、アンチピッキングピンは上ピンの動きを妨げない」という記述をもとに、この模型の跳ね方から導いたものです。',
          '資料の見方は分かれます。たたいて開ける方法では、ふつうのピンと同じように開くとする資料があります。一方、いくらか難しくなるが開けられなくはないとする資料や、ピックガンやバンプキーで引っかかるように作ってあるとする資料もあります。電動ピックガン（{12}）との関係を直接書いた資料は、見つかりませんでした。振動で開ける方法については、このピンで防げるとする資料と、弱いとする資料があります。'],
        '左は、ピックで押し上げたスプールピンのくびれがシアラインにあり、内筒のふちに挟まれた図。右は、たたかれて跳ね上がったスプールピンが、くびれも含めて全体がシアラインの上にあり、下ピンとの間にすきまがある図'],
      ['腹と|背中は|鍵の縁の|名前', 'key-edges',
        ['ブランクキー（まだ刻んでいない鍵）で見たとき、鍵山を刻む側のまっすぐな縁を「腹」、その反対側の縁を「背中（背）」と呼びます。2つの縁の間の幅が、鍵の幅（カギ幅）です。',
          '腹は縁の名前で、刻んだあとにできる形の名前ではありません。刻んだ鍵では、切り込みの間に、元の腹がたまたま残ることがあります。',
          'バンプキーの切り込みの間に残る三角形の頂は「ピーク」と呼び、腹とは別のものです（{13}）。図の点線が刻む前の腹の位置で、ピークはそれより低い所にあります。'],
        '上はブランクキーで、鍵山を刻む側のまっすぐな縁が腹、反対側の縁が背中。下は同じ形の鍵を刻んだバンプキーで、点線が刻む前の腹の位置。ピークは点線より低い'],
      ['鍵山は|ピンが|当たる|刻み', 'key-bitting',
        ['この教材では、下ピンが当たる各刻みを「鍵山（かぎやま）」と呼びます。図で色を付けた部分が、ピンを支える接触面です。鍵山はショルダー（つまみ寄りの段）の近くから数えます。'],
        'ピンが当たる5か所の刻みを強調し、ショルダー側から鍵山を数える図'],
      ['鍵山の|高さは|背中から|測る', 'key-height',
        ['鍵山の高さは、背中（この図の下端）から、下ピンが接する刻みの底までの垂直距離です。この教材でいう「残る高さ」で、英語の root depth に当たります。',
          '鍵を同じ高さで支えると、この寸法が大きいほど下ピンが高くなります。画面の1〜5は残る高さを変える教材用の値で、実物の刻み番号とは別です。'],
        '下ピンが刻みの底に接し、鍵の背中から接触面までの鍵山の高さを寸法線で示した図'],
      ['鍵山が|高い＝|削る|深さが|小さい', 'key',
        ['この教材の「削る深さ」は、削る前の上端から刻みの底までの垂直距離です。英語の bitting depth に当たります。',
          '同じ刃では「鍵山が高い＝削る深さが小さい（浅い刻み）」「鍵山が低い＝削る深さが大きい（深い刻み）」という関係です。鍵山が高いほど、下ピンの持ち上がりも大きくなります。'],
        '1本の鍵の深い刻みと浅い刻みを、共通の下端からの接触面の高さで比べる図'],
      ['ピッチは|接触位置の|横間隔', 'pitch',
        ['ピッチは、隣り合うピンの接触位置の中心どうしを結ぶ横の間隔です。残る高さや削る深さとは別の寸法で、このモデルでは5か所を等間隔に配置しています。',
          '隣の刻みと高さが同じだと、上面がつながって平らに見えることがあります。その場合も、接するピンの位置は別々です。'],
        '隣り合うピンの接触位置を示す縦線と、中心間の横のピッチを示す図']
    ],
    en: [
      ['The plug and the housing', 'parts',
        ['A pin tumbler lock is a kind of lock widely used on house doors and elsewhere. It is built from two cylinders, one inside the other.',
          'The inner cylinder is the plug. It has the keyhole and turns together with the key. The outer cylinder is the housing. It is fixed to the door and does not move.',
          'When the plug turns, a part connected behind it moves and the door opens. Opening the lock means turning the plug.'],
        'The plug and the housing, seen from the side where the key goes in'],
      ['Two pins and a spring', 'pair',
        ['The plug and the housing have vertical holes drilled through them. This model has five. Each hole holds a spring, a driver pin, and a key pin, in that order from the top. The driver pin is also called the top pin, and the key pin is also called the bottom pin.',
          'The spring always pushes the two pins down. When a key goes in, the key pushes the key pin up. The driver pin rises with it and the spring gets shorter. When the key comes out, the spring pushes the pins back down to where they were.',
          'The key pins have a different length in each hole. All five driver pins are the same length.'],
        'A spring, a driver pin, and a key pin stacked in one hole'],
      ['The shear line and when the plug turns', 'aligned',
        ['The boundary between the plug and the housing is called the shear line. The plug turns along this boundary.',
          'With no key, the spring pushes each driver pin down so that it sits across the shear line. The driver pin is in both the plug and the housing, so the plug cannot turn. It works like a bolt, the bar that holds a door shut.',
          'When the right key is all the way in, the break between the driver pin and the key pin lines up with the shear line on all five. No pin is across the shear line any more, so the plug can turn.',
          'The teeth of the key push the pins up. The part of a tooth where a pin rests is called a cut (see {24}). In this model, the cut height plus the key-pin length is 10 at all five positions. That 10 is the height of the shear line. Where the cut is higher, the key pin is shorter.'],
        'On all five, the break between the driver pin and the key pin lines up with the shear line. The sum of cut height and key-pin length is shown under each pin'],
      ['Why a wrong key gets stopped', 'wrong',
        ['Where a cut is too low, the pins are not pushed up far enough. The driver pin stays across the shear line and stops the plug.',
          'Where a cut is too high, the pins are pushed up too far. This time the top end of the key pin passes the shear line and enters the hole in the housing. That key pin stops the plug.',
          'Even with four of the five lined up, the plug cannot turn if the last one is off by a single step. You can check this in the “Compare keys” tab.',
          'The key in this model has five cuts, and each cut can be one of five heights. That makes 5×5×5×5×5 = 3,125 different keys. Only one of them fits this lock.'],
        'Lifted too little, the driver pin is across the shear line. Lifted too far, the key pin is across it. A cross marks the pin that stops the plug'],
      ['From turning to pulling the key out', 'return',
        ['When the plug turns, the key and the key pins turn with it. The driver pins and springs stay in the holes of the housing.',
          'The key cannot come out while the plug is turned. For the key to come out, the cuts must push the key pins up and down. But in the turned position, the housing wall is right above each key pin. The key pins cannot move up, so the cuts catch on them.',
          'When the plug is turned back, the holes in the housing are above the key pins again. The pins can move up and down, and the key can come out. Once the key is out, the driver pins sit across the shear line again and the plug cannot turn.'],
        'In the turned position the housing wall is right above the key pin. In the starting position the hole is above it'],
      ['Two tools: a tension wrench and a pick', 'tools',
        ['Even with no key, the plug turns if all five driver pins are moved above the shear line. Two tools are used for this. One is the tension wrench, which applies a turning force to the plug. The other is the pick, a thin rod that pushes the pins up one at a time.',
          'The turning force is usually called tension, and the tool that applies it a tension wrench. Some guides say torque, and torque wrench or turning tool. In Japan, the tool itself is sometimes called just “tension.”'],
        'A tension wrench, a bar bent into an L shape, and a pick, a thin rod with a slightly bent tip'],
      ['Only one pin gets pinched first', 'binding',
        ['The five holes look as if they sit in a perfectly straight row. But machining always leaves tiny errors, so each hole is slightly out of place (the diagram draws the offsets larger than they really are). Because of that, the five driver pins do not all touch at once when tension is applied. Only the one that touches the edge of its hole first gets pinched between the edge of the plug hole and the edge of the housing hole. This is called binding.'],
        'The five holes seen from above. The housing holes and the plug holes are slightly out of line, and only driver pin 3 is pinched between the edges of the two holes'],
      ['With no tension, no pin gets pinched', 'no-tension',
        ['With no tension applied, the plug does not try to turn. So no driver pin touches the edge of its hole, and no pin gets pinched.',
          'Even if a pin is pushed up in this state and the break reaches the shear line, the plug does not turn. There is no edge of the plug for the driver pin to rest on, so when the pick is lowered, the spring pushes the driver pin back down. It is the same whichever pin is pushed up first. In the “Open with tools” tab, turning on Hint shows no mark, because no pin is pinched.'],
        'Left: with no tension, the pick pushes one driver pin up until the break between the driver pin and the key pin reaches the shear line. Right: after the pick is lowered, the spring pushes the driver pin back down, and it sits across the shear line again'],
      ['Leaving the driver pins up one at a time', 'set',
        ['When the pick pushes the pinched pin up and the break between the two pins reaches the shear line, the plug turns a tiny bit. Even after the pick is lowered, the driver pin does not drop. It rests on the edge of the plug, which has turned a tiny bit, and stays above the shear line. This is called setting. Because the plug has turned a tiny bit, a different pin gets pinched next.',
          'Do the same for all five and no bolt is left, so the plug turns. Every lock has its own order, and it cannot be seen from outside. Some real locks make this harder by using specially shaped pins and by keeping the hole offsets very small. You can try it in the “Open with tools” tab.'],
        'Left: the pick pushes the pinched pin up until the break reaches the shear line. Right: after the pick is lowered, the driver pin stays above the shear line with a gap below it'],
      ['Pick gun: only the driver pins jump', 'pickgun',
        ['A pick gun is a tool with a flat rod at its tip, called the needle. Pulling the trigger moves the needle up a short way. It is also called a snap gun. With the needle under the key pins, pulling the trigger makes the needle strike all five key pins from below at the same time.',
          'A Newton’s cradle is a toy with a row of balls hanging on strings. When the ball at one end hits the row, the balls in the middle hardly move, and only the ball at the far end flies out. The same thing happens to pins struck by a pick gun. The struck key pins hardly move. Their push passes on to the driver pins, and only the driver pins jump up.'],
        'In a Newton’s cradle, the ball at one end hits the row and only the ball at the far end flies out. Next to it, the needle of a pick gun strikes a key pin, which stays, and only the driver pin jumps'],
      ['Pick gun: driver pins that pass the shear line stay up', 'gun-set',
        ['If all five driver pins jump past the shear line in the instant of one strike, and tension (a turning force) is applied at that moment, the plug turns a tiny bit. The driver pins rest on the edge of the plug and stay above the shear line, and the lock opens with one pull. Without a turning force, the springs push the driver pins back down.',
          'In practice, the trigger is usually pulled many times. With tension applied, the driver pins that pass the shear line may also stay up a few at a time, strike after strike.',
          'The manual pick gun in the “Open with tools” tab simplifies this. All five driver pins jump by the same height, and either all five stay up in one pull or all drop back. In a real lock, how far the pins jump depends on their sizes and on how hard they are struck, so they do not always move the same way.',
          'Pick guns and electric pick guns ({12}) do not open every lock. They cannot be used on locks without pairs of driver and key pins, such as disc tumbler locks and wafer locks. Some sources say that anti-picking pins make the lock harder to open ({22}).'],
        'At the moment the needle strikes, all five driver pins are above the shear line. The purple arrow is the force that turns the plug'],
      ['Electric pick gun: repeating the strike by itself', 'electric',
        ['An electric pick gun is a tool whose flat rod at the tip, the needle, keeps shaking finely while it is switched on. Pressing the switch again stops it. It works the same way as a manual pick gun ({10}): each shake strikes the key pins, their push passes on to the driver pins, and the driver pins jump. Because the needle keeps shaking, it is as if the trigger were pulled again and again. It is loud while it runs.',
          'Usually the tip goes into the lock first and then the gun is switched on, because a shaking tip is hard to put into the lock. Once it is in, the gun is moved up and down to change the height of the needle.',
          'The needle shakes finely but strongly, so the driver pins are thrown high. It opens the lock much as a manual pick gun does: when the driver pins pass the shear line together in the instant of a shake, the tension (a turning force) turns the plug a tiny bit, and the driver pins stay up. Without a turning force, the driver pins that jumped drop back.',
          'As in ordinary picking, the pins may also line up one or a few at a time. But because tension is applied, the key pins keep shaking and rising under the driver pins that stayed up, and they tend to catch at the shear line. So the lock is thought to open this way only rarely.',
          'This model shows only the main way it works. The needle always shakes by the same amount, and the driver pins stay up only when all five pass the shear line together. The height of the needle decides whether they pass; if the needle is too high, a key pin sits across the shear line and the plug stops. In a real lock, this depends on the pin sizes and on how the needle shakes.'],
        'An electric pick gun lying on its side, its needle shaking under the key pins. In the instant it strikes them, the three driver pins are thrown up together past the shear line'],
      ['Bump key tools: the key, the rubber ring, the bump hammer', 'bump-tools',
        ['A bump key is made from a key blank (a key with no cuts yet) that fits the lock. Every cut is at the deepest depth, so every cut height is the lowest. Because the cut depth codes are all set to the deepest, 9, it is also called a 999 key. Even all the way in, no driver pin reaches the shear line.',
          'Between neighbouring cuts, a pointed part of the blade is left. It is called a peak (it is not the cut edge of the key; see {23}). Each side of a peak is a slope, called a ramp. A bump key for a five-pin lock has five cuts and five peaks.',
          'The rubber ring is a thin ring fitted on the shoulder (the step between the blade and the bow) in the minimal-movement method ({14}). It keeps the shoulder from damaging the face of the lock, and after each strike it pushes the key back. A thick ring would get in the way and stop the key before it is in far enough, so a thin one is used. A bump hammer is a small hammer that strikes the back of the head (the bow) of the key. Some have a hard plastic tip and a flexible handle.'],
        'A bump key with the same head as the key in “Open with a key.” Its blade has five cuts and five peaks of the same shape at equal spacing, and its shoulder and tip are filed down a little. A thin rubber ring is on the filed shoulder. A bump hammer is on the left'],
      ['Two ways to strike: pulling back and minimal movement', 'bump-ways',
        ['There are two ways to strike a bump key, and the keys differ a little ({17}). This model shows the minimal-movement method. For it, the shoulder (the step between the blade and the bow) and the tip are also filed down a little, so the key goes in a little further than a normal key. With only the shoulder filed, the tip would hit the back of the plug and the key could go no further, so the tip is filed by as much.'],
        'Top: a bump key for the minimal-movement method, with its shoulder and tip filed down a little. Bottom: a key with neither filed. Both have the same cuts and peaks, and the dotted lines show where the shoulder and the tip were before filing. The top key goes in further by as much as was filed'],
      ['Bump key principle: the push passes to the driver pins', 'bump-principle',
        ['Pushed all the way in, the key is pushed back a little by the springs. Each key pin then rests not at the bottom of its cut but a little way up the ramp on the shoulder side of its own cut. All five rest at the same place on their ramps.',
          'When the head of the key is struck, the rubber ring is squeezed a little and the key moves in a little. At the same moment, the five key pins are pushed up the ramps.',
          'The struck key pins pass their push (their kinetic energy) on to the driver pins, as with the pick gun ({10}). The key pins rise only a little and come back, and only the driver pins jump high.'],
        'A close view of three key pins. Before the strike, every key pin rests a little way up the ramp of its own cut. At the moment of the strike, the key moves in a little, the ramps push the key pins up, and only the driver pins jump'],
      ['Bump key method: insert, turn, strike', 'bump',
        ['The minimal-movement method goes like this. First, the key is pushed all the way in. The springs push it back a little, and the rubber ring sits between the shoulder and the face of the lock. Next, instead of a tension wrench, the key itself is turned lightly. Then the head of the key is struck.',
          'At the moment all five jumping driver pins pass the shear line, the turning force turns the plug a tiny bit. The driver pins rest on the edge of the plug and stay above the shear line. After the strike, the ring pushes the key back to where it was, so it can be struck again.',
          'Under Key in the “Open with tools” tab, switch to the key with a thick ring or the key with an unfiled tip to see that the key does not go in far enough and a strike does not push the key pins up.',
          'In the “Open with tools” tab, all five driver pins jump by the same height, as with the pick gun. The filing and the thickness of the ring are drawn larger than they really are, so that they can be seen. In a real lock, how far the pins jump depends on their sizes and on how hard they are struck, so they do not always move the same way.'],
        'A bump key with its shoulder and tip filed down a little is all the way in; struck on the head with a bump hammer, it squeezes the thin rubber ring and moves in a little, and only the driver pins jump'],
      ['The other method: pull back one pin, then strike', 'bump-pullout',
        ['There is another way to use a bump key. Neither the shoulder nor the tip is filed, and no rubber ring is used. The key is pushed all the way in, pulled back by one pin, and then struck on the head.',
          'Pulled back one pin, every key pin rests at the bottom of the next cut, with a peak right in front of it. Struck, the key moves all the way in, and at the same moment the five key pins ride over the peaks and are pushed up. The driver pins jump in the same way.',
          'After the strike, the key stays all the way in. To strike again, it has to be pulled back again. Struck while it is all the way in without pulling back, the ramps have no room to run under the key pins, so the pins do not jump. This model does not show this method.'],
        'A close view of three key pins. Pulled back one pin, every key pin rests at the bottom of a cut with a peak right in front of it. At the moment of the strike, every key pin is on a peak and only the driver pins jump'],
      ['Anti-picking pins: pins with a narrow waist', 'security-pins',
        ['Some pins have a special shape to make picking harder. They are called anti-picking pins or security pins. Most of them are driver pins. A spool pin has a narrow waist, like a spool of thread. A mushroom pin has a beveled cut around it, like a mushroom. There are also serrated pins, with thin grooves cut around them.',
          'With the matching key, the break between the pins lines up with the shear line, so the lock opens just as with standard pins.'],
        'The shapes of a standard driver pin, a spool pin with a narrow waist, and a mushroom pin with a beveled cut'],
      ['False set: the waist lets the plug turn a little', 'false-set',
        ['When a pick lifts the pins one at a time, the waist of an anti-picking pin ({18}) reaches the shear line before the break does. The waist is narrow, so the plug turns a few degrees. It turns just as when a pin stays up, so the lock feels as if it is almost open. This is called a false set.'],
        'The waist of a spool pin has reached the shear line, the plug has turned a little, and the edge of the plug has moved into the waist'],
      ['Counter-rotation: the wide part pushes the plug back', 'counter-rotation',
        ['Lifted further after a false set ({19}), the wide part below the waist reaches the shear line and pushes the plug back. This is called counter-rotation. Unless the plug goes back a little, the wide part cannot pass the shear line. When it goes back, other driver pins that had stayed up may drop. It becomes hard to tell which pins have really stayed up, so the lock is harder to open with a pick.'],
        'Left: a spool pin lifted further, with the wide part below its waist at the shear line. The edge of the plug meets the wide part and is pushed back the way the purple arrows point. Right: because the plug went back, another driver pin that had stayed up has dropped below the shear line'],
      ['Mushroom pins: a bevel that pushes back little by little', 'mushroom',
        ['Below its waist, a mushroom pin ({18}) has a bevel, a sloping face. A spool pin has a step there instead. The waist is equally narrow on both, so in this model the false set ({19}) happens the same way with either when the waist reaches the shear line.',
          'They differ in the counter-rotation ({20}), when the pin is pushed further and the part below the waist reaches the shear line. With the initial settings of this model, once the step of a spool pin passes the shear line, the plug goes back from 6° to where it started all at once, and driver pins 1 and 4, which had stayed up, drop together. With a mushroom pin, while the bevel passes the shear line, the plug goes back little by little as the pin is pushed up, and the driver pins drop one at a time, pin 4 and then pin 1.',
          'Sources describe the mushroom pin as a variation of the spool pin, and say that both cause a false set and counter-rotation. Some sources say that because of its sloping shape, it is harder to tell how a mushroom pin is caught than a spool pin, and others say that how well it works depends on the turning direction.',
          'Switch between Spool and Mushroom under Pin in the “Open with tools” tab to see this difference.'],
        'Left: a spool pin pushed up until the step below its waist has passed the shear line. The edge of the plug meets the wide part and is pushed all the way back at once, as the long purple arrows show. Right: a mushroom pin with its bevel at the shear line. The edge of the plug meets the slope and is pushed back little by little, as the short purple arrows show. Below: the part below the waist, marked with a dashed frame above, enlarged. The spool has a square step, and the edge of the plug meets the wide part below it. The mushroom has a bevel, and the edge of the plug meets the middle of the slope'],
      ['Anti-picking pins and tools that strike the pins', 'security-impact',
        ['The waist gets caught by the edge of the plug when the plug has turned a little. While a pick lifts the pins one at a time, the turning force is on, and the plug turns a little each time a driver pin stays up. So the waist is caught when it reaches the shear line ({19}).',
          'With a pick gun ({10}) or a bump key ({15}), the struck key pins hardly move, and only the driver pins leave them and jump up. All five driver pins jump at once, and the plug turns in the instant when each whole driver pin, waist included, is above the shear line ({11}). So the driver pin is already above the shear line before its waist can be caught. This explanation is worked out from how the pins jump in this model, following a source that says security pins do not hinder the movement of the pins unless tension is applied too early.',
          'The sources do not agree. Some say that with the methods that strike the pins, these pins open just as easily as standard pins. Others say they make bumping somewhat harder but not impossible, or that they are designed to catch when a pick gun or a bump key is used. No source was found that writes directly about the electric pick gun ({12}). About opening a lock by vibration, one source says these pins stop it, and another says locks with them seem open to it.'],
        'Left: a spool pin lifted by a pick, with its waist at the shear line, caught by the edge of the plug. Right: a struck spool pin that has jumped, its whole body, waist included, above the shear line, with a gap above the key pin'],
      ['The cut edge and the back', 'key-edges',
        ['On a key blank (a key with no cuts yet), the straight edge where the cuts are made is the cut edge, and the edge on the other side is the back. The distance between the two edges is the width of the key.',
          'The cut edge is the name of an edge, not of a shape left by cutting. On a cut key, a piece of the original edge may happen to remain between the cuts.',
          'The pointed tops left between the cuts of a bump key are called peaks, and they are not the cut edge ({13}). In the diagram, the dotted line shows where the cut edge was before cutting; the peaks are below it.'],
        'Top: a key blank; the straight edge where the cuts are made is the cut edge, and the other edge is the back. Bottom: the same blank cut into a bump key; the dotted line shows where the cut edge was, and the peaks are below it'],
      ['Cuts at pin positions', 'key-bitting',
        ['Here, a cut means each notch where a key pin rests. The highlighted surfaces are the contact surfaces that support the pins. Count the cuts from the shoulder, the step near the bow.'],
        'Five cuts are highlighted at the pin-contact surfaces and numbered from the shoulder'],
      ['Measuring cut height from the back', 'key-height',
        ['Cut height is the vertical distance from the back of the blade, shown at the bottom, to the bottom of the cut where the key pin rests. This model also calls it the remaining height. The locksmithing term is root depth.',
          'With the key supported at the same level, a larger cut height places the key pin higher. Values 1–5 on the screen are teaching values that change the remaining height; they are separate from the cut codes of real keys.'],
        'A key pin rests at the bottom of a cut, with a dimension line measuring the cut height from the back of the blade to the contact surface'],
      ['Higher cut = smaller cut depth', 'key',
        ['Here, cut depth is the vertical distance from the original uncut top edge to the bottom of the cut. The locksmithing term is bitting depth.',
          'On the same blade, a higher cut means a smaller cut depth (a shallow cut). A lower cut means a greater cut depth (a deep cut). A higher cut also lifts the key pin farther.'],
        'A deep cut and a shallow cut on one key blade, compared by the height of their contact surfaces above the shared bottom edge'],
      ['Pitch is the horizontal spacing', 'pitch',
        ['Pitch is the horizontal distance between the centers of neighboring pin-contact positions. It is separate from the remaining height and the cut depth. This model places all five contact positions at equal intervals.',
          'Cuts at the same height can join into a flat-looking surface. They still correspond to separate pin positions.'],
        'Vertical lines mark neighboring pin-contact centers and a horizontal dimension shows their pitch']
    ]
  };

  // The cards are read in three groups: [heading, lead, number of cards,
  // words to know before reading (optional)].
  const groups = {
    ja: [
      ['開く仕組み', '錠前の中の部品と、内筒が回る条件を、順に説明します。', 5],
      ['道具で開ける', '鍵を使わずに、道具で内筒を回す仕組みです。テンションレンチとピックで上ピンを1本ずつ上に残す方法、ピックガンで5本を一度にたたく方法、電動ピックガンで震わせ続ける方法、バンプキーをたたく方法と、ピックで開けにくくするアンチピッキングピンを説明します。', 17],
      ['鍵の形を読む言葉', '鍵の縁とギザギザの形を表す言葉です。鍵を作る人が使う言葉なので、ここまでのカードより少し難しくなります。読む前に、次の言葉を確かめてください。', 5,
        ['刻み：鍵を削ってできたへこみ',
          '鍵山：ピンが当たる刻み。まわりより低くへこんだ所も「鍵山」と呼ぶ',
          '接触面：鍵山のうち、ピンが乗る面',
          '背中：ギザギザの反対側にある、まっすぐな辺',
          '残る高さ：鍵山の高さの別の呼び方。削ったあとに、背中から鍵山まで残った高さ',
          '垂直距離：まっすぐ縦に測った長さ',
          '刃：鍵のうち、錠前の中に入る細長い部分',
          'ショルダー：刃とつまみの間にある段。鍵を奥まで入れると、錠前の入口に当たる',
          '刻み番号：実物の鍵で、刻みの深さを表す番号']]
    ],
    en: [
      ['How the lock opens', 'The parts inside the lock and when the plug can turn, explained in order.', 5],
      ['Open with tools', 'How tools can turn the plug without a key: a tension wrench and a pick that leave the driver pins up one at a time, a pick gun that strikes all five at once, an electric pick gun that keeps shaking, and a bump key that is struck. Also, anti-picking pins that make picking harder.', 17],
      ['Words for the shape of a key', 'Words that describe the edges of a key and the shape of its teeth. They are words used by people who make keys, so these cards are a little harder than the ones before. Check the words below before you read.', 5,
        ['Notch: a dip made by cutting the key',
          'Cut: a notch where a pin rests. The Japanese word for it means “key mountain,” even where the cut is a dip',
          'Contact surface: the part of a cut where the pin rests',
          'Back: the straight edge on the side opposite the teeth',
          'Remaining height: another name for cut height. It is the height left between the back and the cut after cutting',
          'Vertical distance: a length measured straight up and down',
          'Blade: the long, thin part of the key that goes into the lock',
          'Shoulder: the step between the blade and the bow. It meets the face of the lock when the key is all the way in',
          'Cut code: on a real key, a number that stands for how deep a cut is']]
    ]
  };

  // Each question: text, three choices, index of the right one, the reason
  // shown after a right answer, the card to read after a wrong one, and an
  // optional hint for a wrong answer that does not give the answer away.
  // The right answers are spread over the three positions (7, 7, 8), never
  // three in a row at the same one.
  const quizzes = {
    ja: [
      ['鍵と|一緒に|回る|筒を、|何と|呼びますか。', ['内筒', '外筒', 'シアライン'], 0,
        '内筒は、鍵穴がある内側の筒で、鍵と一緒に回ります。外筒は扉に固定されていて、動きません。', 1, ''],
      ['鍵が|直接|押し上げる|ピンは、|どれですか。', ['上ピン', 'バネ', '下ピン'], 2,
        '鍵を入れると、鍵が下ピンを押し上げます。上ピンは、下ピンと一緒に上がります。', 2, ''],
      ['バネの|すぐ下に|ある|ピンは、|どれですか。', ['下ピン', '上ピン', 'ピック'], 1,
        '穴には、上から順にバネ、上ピン、下ピンが入っています。', 2, ''],
      ['内筒と|外筒の|境目を、|何と|呼びますか。', ['シアライン', '鍵山', 'ピッチ'], 0,
        '内筒と外筒の境目がシアラインです。内筒は、この境目に沿って回ります。', 3, ''],
      ['鍵を|入れていないとき、|内筒を|止めているのは|どれですか。', ['下ピン', '上ピン', 'バネ'], 1,
        '鍵がないとき、上ピンはバネに押されてシアラインをまたいでいます。この上ピンが、かんぬきの働きをします。', 3, ''],
      ['合う鍵より|鍵山が|高い鍵を|入れると、|内筒を|止めるのは|どれですか。', ['上ピン', 'どちらも|止めない', '下ピン'], 2,
        '鍵山が高いと、下ピンを押し上げすぎます。下ピンの上の端が外筒の穴に入り、内筒を止めます。', 4, ''],
      ['鍵山の|高さが|5通り、|鍵山が|5か所なら、|鍵は|全部で|何通りですか。', ['25通り', '125通り', '3125通り'], 2,
        '5×5×5×5×5＝3125通りです。この模型の錠前に合う鍵は、そのうち1本だけです。', 4,
        '鍵山が2か所なら、5×5＝25通りです。'],
      ['内筒を|回した|位置で、|鍵が|抜けないのは|なぜですか。', ['下ピンが|上へ|動けないから', 'バネが|強くなるから', '鍵が|曲がるから'], 0,
        '回した位置では、下ピンの真上が外筒の壁です。下ピンが上へ動けないので、鍵山が下ピンに当たって止まります。', 5, ''],
      ['回す力を|かけると、|1本だけが|先に|挟まれるのは|なぜですか。', ['バネの|強さが|違うから', '穴の位置が|わずかに|ずれているから', 'ピンの|長さが|違うから'], 1,
        '穴の位置には、工作のわずかな誤差があります。そのため、最初に穴のふちに当たった1本だけが挟まれます。', 7, ''],
      ['テンションを|かけずに|ピンを|押し上げてから、|ピックを|下げると、|上ピンは|どうなりますか。', ['シアラインの|上に|残る', '穴の|ふちに|挟まる', 'バネに|押されて|元に|戻る'], 2,
        'テンションがないと内筒は回らないので、上ピンが乗る内筒のふちができません。ピックを下げると、上ピンはバネに押されて元に戻ります。', 8, ''],
      ['ピンを|押し上げすぎて、|下ピンの|上の端が|シアラインを|越えると、|どうなりますか。', ['上ピンが|穴から|外れる', '下ピンが|外筒の|穴に|入り、|内筒を|止める', 'バネが|縮みきって|内筒が|回る'], 1,
        '下ピンの上の端が外筒の穴に入り、今度は下ピンが内筒を止めます。', 4, ''],
      ['ピックガンの|針が|たたくのは|下ピンなのに、|上ピンだけが|跳ねるのは|なぜですか。', ['下ピンが|受けた|勢いが|上ピンへ|移るから', '針が|上ピンまで|届くから', 'バネが|上ピンを|引き上げるから'], 0,
        'ニュートンのゆりかごと同じで、たたかれた下ピンはほとんど動かず、勢いが上ピンへ移ります。', 10, ''],
      ['ピックガンで|たたいても、|テンションが|ないと|開かないのは|なぜですか。', ['たたく|強さが|足りないから', '跳ねた|上ピンが|バネに|押されて|元に|戻るから', '下ピンも|一緒に|跳ねるから'], 1,
        '回す力がなければ、内筒は回りません。跳ねた上ピンは、バネに押されて元に戻ります。', 11, ''],
      ['電動ピックガンは、|何を|自動で|くり返しますか。', ['ピックで|1本ずつ|押し上げる|動き', '鍵を|入れて|回す|動き', '手動の|ピックガンの|たたく|動き'], 2,
        '電動ピックガンは、針が震えるたびに下ピンをたたきます。仕組みは手動のピックガンと同じで、引き金を何度も引くのと同じことが続けて起こります。', 12, ''],
      ['バンプキーの|切り込みは、|どのように|切ってありますか。', ['全部|いちばん|深く', '全部|いちばん|浅く', '合う鍵と|同じ|深さ'], 0,
        '切り込みを全部いちばん深く、つまり鍵山を全部いちばん低くしてあります。999キーとも呼ばれます。', 13, ''],
      ['この模型では、|ゴムの輪が|厚い|バンプキーを|たたくと、|どうなりますか。', ['強く|たたける', '鍵が|元の|位置へ|戻らなくなる', '鍵が|奥まで|入らず、|下ピンが|押し上がらない'], 2,
        'この模型では、厚い輪がつっかえて鍵が奥まで入らないので、たたいても下ピンが押し上がりません。', 16, ''],
      ['スプールピンを|ピックで|1本ずつ|押し上げると、|途中で|何が|起きますか。', ['くびれが|シアラインに|来て、|内筒が|数度|回る', '上ピンが|折れる', '内筒が|大きく|回って|開く'], 0,
        '切れ目より先に、くびれがシアラインに来ます。くびれは細いので内筒が数度回り、開けかけたように感じます。これを「フォールスセット」と呼びます。', 19, ''],
      ['この模型では、|ピックガンや|バンプキーで|たたくと、|くびれが|挟まれにくいのは|なぜですか。', ['くびれが|太くなるから', '上ピン全体が|一度に|シアラインを|越えるから', '回す力が|かからないから'], 1,
        'この模型では、5本の上ピンが一度に跳ね、くびれも含めた上ピン全体がシアラインを越えた一瞬に、内筒が回ります。資料の見方は分かれます。', 22, ''],
      ['この模型では、|ピックで|押し上げたとき、|内筒が|少しずつ|押し戻されるのは|どのピンですか。', ['スプールピン', 'ふつうのピン', 'マッシュルーム|ピン'], 2,
        'この模型では、マッシュルームピンは、くびれの下の斜めの面がシアラインを通る間、押し上げるにつれて内筒が少しずつ押し戻されます。スプールピンは、くびれの下が段なので、一度に戻ります。', 21, ''],
      ['鍵の「腹」は、|どこですか。', ['鍵山を|刻む側の|縁', '鍵山の|反対側の|まっすぐな|縁', '鍵の先'], 0,
        'ブランクキーで見たとき、鍵山を刻む側のまっすぐな縁が腹、その反対側の縁が背中です。', 23, ''],
      ['鍵山の|高さは、|どこから|測りますか。', ['腹', '鍵の先', '背中'], 2,
        '鍵山の高さは、背中から、下ピンが接する刻みの底までの垂直距離です。', 25, ''],
      ['同じ刃で|鍵山が|高いとき、|削る深さは|どう|なりますか。', ['大きい', '小さい', '変わらない'], 1,
        '同じ刃では、鍵山が高いほど削る深さは小さく（浅い刻み）なります。', 26, '']
    ],
    en: [
      ['What is the cylinder that turns together with the key called?', ['The plug', 'The housing', 'The shear line'], 0,
        'The plug is the inner cylinder with the keyhole, and it turns with the key. The housing is fixed to the door and does not move.', 1, ''],
      ['Which pin does the key push up directly?', ['The driver pin', 'The spring', 'The key pin'], 2,
        'When the key goes in, it pushes the key pins up. The driver pins rise together with them.', 2, ''],
      ['Which pin is right below the spring?', ['The key pin', 'The driver pin', 'The pick'], 1,
        'From the top, each hole holds a spring, a driver pin, and a key pin.', 2, ''],
      ['What is the boundary between the plug and the housing called?', ['The shear line', 'The cut', 'The pitch'], 0,
        'The boundary between the plug and the housing is the shear line. The plug turns along it.', 3, ''],
      ['With no key in the lock, which part stops the plug?', ['The key pin', 'The driver pin', 'The spring'], 1,
        'With no key, the spring pushes each driver pin across the shear line. The driver pins act as bolts.', 3, ''],
      ['If a key has a cut higher than the matching key, which part stops the plug?', ['The driver pin', 'Neither one', 'The key pin'], 2,
        'A cut that is too high pushes the key pin up too far. The top end of the key pin enters the hole in the housing and stops the plug.', 4, ''],
      ['With five possible heights at each of five cuts, how many different keys are there?', ['25', '125', '3,125'], 2,
        '5×5×5×5×5 = 3,125. Only one of them fits the lock in this model.', 4,
        'With two cuts, there would be 5×5 = 25 keys.'],
      ['Why can the key not come out while the plug is turned?', ['The key pins cannot move up', 'The springs get stronger', 'The key bends'], 0,
        'In the turned position, the housing wall is right above each key pin. The key pins cannot move up, so the cuts catch on them.', 5, ''],
      ['When a turning force is applied, why does just one pin get pinched first?', ['The springs differ in strength', 'The holes are slightly out of line', 'The pins differ in length'], 1,
        'Machining leaves tiny errors in where the holes are. So only the pin that touches the edge of its hole first gets pinched.', 7, ''],
      ['With no tension applied, a pin is pushed up and then the pick is lowered. What happens to the driver pin?', ['It stays above the shear line', 'It gets caught by the edge of a hole', 'The spring pushes it back down'], 2,
        'With no tension, the plug does not turn, so there is no edge of the plug for the driver pin to rest on. When the pick is lowered, the spring pushes the driver pin back down.', 8, ''],
      ['If a pin is pushed up so far that the top of the key pin passes the shear line, what happens?', ['The driver pin comes out of its hole', 'The key pin enters the housing and stops the plug', 'The spring is squeezed flat and the plug turns'], 1,
        'The top end of the key pin enters the hole in the housing, and now the key pin stops the plug.', 4, ''],
      ['The needle of a pick gun strikes the key pins. Why do only the driver pins jump?', ['The push the key pins get passes on to the driver pins', 'The needle reaches the driver pins', 'The springs pull the driver pins up'], 0,
        'As in a Newton’s cradle, the struck key pins hardly move, and their push passes on to the driver pins.', 10, ''],
      ['Why does a pick gun not open the lock when no tension is applied?', ['The strike is not strong enough', 'The springs push the jumping driver pins back down', 'The key pins jump too'], 1,
        'Without a turning force, the plug does not turn. The springs push the driver pins that jumped back down.', 11, ''],
      ['What does an electric pick gun repeat by itself?', ['Lifting the pins one at a time with a pick', 'Putting in and turning a key', 'The strike of a manual pick gun'], 2,
        'Each shake of the needle strikes the key pins. It works the same way as a manual pick gun, as if the trigger were pulled again and again.', 12, ''],
      ['How are the cuts of a bump key made?', ['All at the deepest depth', 'All at the shallowest depth', 'The same as the matching key'], 0,
        'Every cut is at the deepest depth, so every cut height is the lowest. It is also called a 999 key.', 13, ''],
      ['In this model, what happens when a bump key with a thick rubber ring is struck?', ['It can be struck harder', 'The key no longer comes back', 'The key does not go in far enough, and the key pins are not pushed up'], 2,
        'In this model, the thick ring gets in the way, so the key does not go in far enough, and a strike does not push the key pins up.', 16, ''],
      ['When a pick lifts a spool pin, what happens on the way up?', ['The waist reaches the shear line, and the plug turns a few degrees', 'The driver pin breaks', 'The plug turns a long way and the lock opens'], 0,
        'The waist reaches the shear line before the break does. The waist is narrow, so the plug turns a few degrees, and the lock feels almost open. This is called a false set.', 19, ''],
      ['In this model, why is the waist hard to catch with a pick gun or a bump key?', ['The waist becomes wider', 'The whole driver pin passes the shear line at once', 'No turning force is applied'], 1,
        'In this model, all five driver pins jump at once, and the plug turns in the instant when each whole driver pin, waist included, is above the shear line. The sources do not agree on this.', 22, ''],
      ['In this model, when a pick pushes the pin up, with which pin is the plug pushed back little by little?', ['A spool pin', 'A standard pin', 'A mushroom pin'], 2,
        'In this model, while the bevel below the waist of a mushroom pin passes the shear line, the plug is pushed back little by little as the pin is pushed up. A spool pin has a step below its waist, so the plug goes back at once.', 21, ''],
      ['Which edge of a key is the cut edge?', ['The edge where the cuts are made', 'The straight edge opposite the cuts', 'The tip of the key'], 0,
        'On a key blank, the straight edge where the cuts are made is the cut edge, and the edge on the other side is the back.', 23, ''],
      ['Where is the cut height measured from?', ['The cut edge', 'The tip of the key', 'The back'], 2,
        'Cut height is the vertical distance from the back of the blade to the bottom of the cut where the key pin rests.', 25, ''],
      ['On the same blade, when a cut is higher, what is its cut depth?', ['Greater', 'Smaller', 'The same'], 1,
        'On the same blade, a higher cut means a smaller cut depth (a shallow cut).', 26, '']
    ]
  };
  // The questions are read in four groups: [heading, number of questions].
  const quizGroups = {
    ja: [['部品の名前', 4], ['開く仕組み', 4], ['道具で開ける', 11], ['鍵の形を読む言葉', 3]],
    en: [['Names of the parts', 4], ['How the lock opens', 4], ['Open with tools', 11], ['Words for the shape of a key', 3]]
  };

  function quiz(lang) {
    return quizzes[lang === 'en' ? 'en' : 'ja'].map(function (question) {
      return { correct: question[2], card: pad(question[4]) };
    });
  }

  // The "Quiz" tab: the questions in their groups, then the score.
  function quizPage(lang) {
    const language = lang === 'en' ? 'en' : 'ja';
    const en = language === 'en';
    const items = quizzes[language].map(function (question, i) {
      const number = pad(question[4]);
      const wrong = (en ? 'Not quite. ' : 'ちがいます。') + question[5] +
        (en ? (question[5] ? ' ' : '') + 'Read card ' + number + ', then choose again.' : 'カード' + number + 'を読んで、もう一度選んでください。');
      return '<fieldset class="quiz-item" id="quiz-q-' + i + '" tabindex="-1">' +
        '<legend>' + (en ? 'Q' + (i + 1) + '. ' : '問' + (i + 1) + '　') + question[0].split('|').map(escape).join('<wbr>') + '</legend>' +
        '<div class="quiz-options">' + question[1].map(function (choice, j) {
          return '<button type="button" class="quiz-option" id="quiz-opt-' + i + '-' + j + '" aria-pressed="false">' +
            '<span class="quiz-mark" id="quiz-mark-' + i + '-' + j + '" aria-hidden="true"></span>' +
            // In a Japanese choice, | marks where the line may break.
            '<span class="quiz-choice">' + choice.split('|').map(escape).join('<wbr>') + '</span><span class="sr-only" id="quiz-note-' + i + '-' + j + '"></span></button>';
        }).join('') + '</div>' +
        // Both messages are always laid out in the same place, so the box is
        // as tall as the longer one and nothing below moves after an answer.
        '<div class="quiz-result">' +
        '<p class="quiz-wait">' + (en ? 'The result appears here after you choose.' : '答えを選ぶと、ここに結果が出ます。') + '</p>' +
        '<p class="quiz-right"><b>' + (en ? 'Correct. ' : '正解です。') + '</b>' + escape(question[3]) + '</p>' +
        '<p class="quiz-wrong"><span>' + escape(wrong) + '</span> ' +
        '<a class="quiz-review" id="quiz-review-' + i + '" href="#theory-' + number + '">' + (en ? 'Read card ' + number : 'カード' + number + 'を読む') + '</a></p>' +
        '</div>' +
        '<p class="quiz-feedback sr-only" id="quiz-feedback-' + i + '" role="status" aria-live="polite" aria-atomic="true"></p>' +
        '</fieldset>';
    });
    let first = 0;
    const groupHTML = quizGroups[language].map(function (group, i) {
      const part = items.slice(first, first + group[1]).join('');
      first += group[1];
      return '<section class="theory-group" aria-labelledby="quiz-group-' + (i + 1) + '">' +
        '<h2 id="quiz-group-' + (i + 1) + '">' + escape(group[0]) + '</h2>' +
        '<div class="card quiz">' + part + '</div></section>';
    }).join('');
    return '<p class="guide" id="quiz-title" tabindex="-1">' + (en ? 'Twenty-two questions check what the cards in “Learn” explain. Choose one of the three answers. If you get one wrong, you can choose again as many times as you like.' : '「座学」のカードの内容を、22問で確かめます。3つの中から1つ選んでください。まちがえても、何度でも選び直せます。') + '</p>' +
      groupHTML +
      '<div class="card quiz-end"><p id="quiz-score" role="status"></p><button type="button" id="quiz-reset">' + (en ? 'Start the questions over' : '最初からやり直す') + '</button></div>';
  }

  function learning(lang) {
    const language = lang === 'en' ? 'en' : 'ja';
    const en = language === 'en';
    const cardLink = function (number) {
      return '<a href="#theory-' + number + '">' + (en ? 'card ' : 'カード') + number + '</a>';
    };
    const cardHTML = cards[language].map(function (card, i) {
      const number = pad(i + 1);
      return '<article class="card theory-card" id="theory-' + number + '" tabindex="-1">' +
        '<h3><span class="kicker">' + number + '</span> ' + card[0].split('|').map(escape).join('<wbr>') + '</h3>' +
        '<a class="quiz-back" id="theory-back-' + number + '" href="#panel-quiz" hidden></a>' +
        '<svg class="theory-svg" data-example="' + card[1] + '" role="img" aria-label="' + escape(card[3]) + '"></svg>' +
        card[2].map(function (paragraph) {
          // A link keeps the brackets right next to it on its line: an opening
          // bracket never ends a line and a closing one never starts one.
          return '<p>' + escape(paragraph).replace(/([（(]?)\{(\d\d)\}([）)]?)/g, function (_, open, number, close) {
            return '<span class="nowrap">' + open + cardLink(number) + close + '</span>';
          }) + '</p>';
        }).join('') + '</article>';
    });
    let first = 0;
    const groupHTML = groups[language].map(function (group, i) {
      const part = cardHTML.slice(first, first + group[2]).join('');
      first += group[2];
      return '<section class="theory-group" aria-labelledby="theory-group-' + (i + 1) + '">' +
        '<h2 id="theory-group-' + (i + 1) + '">' + escape(group[0]) + '</h2>' +
        '<p class="small">' + escape(group[1]) + '</p>' +
        (group[3] ? '<ul class="reading">' + group[3].map(function (word) { return '<li>' + escape(word) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="cards-grid">' + part + '</div></section>';
    }).join('');
    return '<p class="guide">' + (en ? 'Short texts and diagrams explain how the lock works. Check what you have read with the <a class="quiz-jump" href="#panel-quiz">twenty-two questions in “Quiz”</a>.' : '図と短い文で、錠前の仕組みを説明します。読んだことは、<a class="quiz-jump" href="#panel-quiz">「確認問題」の22問</a>で確かめられます。') + '</p>' +
      groupHTML +
      '<section class="card" aria-labelledby="sources-title"><h2 id="sources-title">' + (en ? 'This model and sources' : 'この模型と参考資料') + '</h2>' +
      '<p>' + (en ? 'This model is a fictional lock with five pairs of pins. It covers the mechanism up to the point where the plug turns. Its dimensions do not come from any real product. The diagrams were drawn for this tool.' : 'この模型は、5組のピンを持つ架空の錠前です。内筒が回るまでの仕組みを扱います。寸法は実在の製品のものではありません。図は、この教材のために描いたものです。') + '</p>' +
      '<p class="small">' + (en ? 'The Japanese terms for key cuts, their height, and pitch follow IPUSIRON’s book ハッカーの学校 鍵開けの教科書, in the section on parts of a key.' : '鍵山・高さ・ピッチの呼び方は、IPUSIRON『ハッカーの学校 鍵開けの教科書』の「鍵の部分名称」を参考にしています。') + '</p>' +
      '<p class="small">' + (en ? 'In reference material, depth and cut depth can mean either dimension. Do not rely on the word alone. Check where the measurement starts.' : '資料のdepthやcut depthは、削る深さにも残る高さにも使われます。名称だけで判断せず、どこから測った寸法かを確かめてください。') + '</p>' +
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
      '<a href="https://en.wikipedia.org/wiki/Lock_bumping" target="_blank" rel="noopener noreferrer">Wikipedia: Lock bumping</a>' +
      '<a href="https://www.lockwiki.com/index.php/Bumping" target="_blank" rel="noopener noreferrer">LockWiki: Key bumping</a>' +
      '<a href="https://toool.nl/images/7/75/Bumping.pdf" target="_blank" rel="noopener noreferrer">TOOOL: Bumping locks (PDF)</a>' +
      '<a href="https://lockwiki.com/index.php/Security_pin" target="_blank" rel="noopener noreferrer">LockWiki: Security pin</a>' +
      '<a href="https://lockwiki.com/index.php/Pick_gun" target="_blank" rel="noopener noreferrer">LockWiki: Pick gun</a>' +
      '<a href="https://en.wikipedia.org/wiki/Pin_tumbler_lock" target="_blank" rel="noopener noreferrer">Wikipedia: Pin tumbler lock</a>' +
      '<a href="https://en.wikipedia.org/wiki/Lock_picking" target="_blank" rel="noopener noreferrer">Wikipedia: Lock picking</a>' +
      '<a href="https://www.mattblaze.org/papers/notes/picking/" target="_blank" rel="noopener noreferrer">Matt Blaze: Notes on Picking Pin Tumbler Locks</a>' +
      '<a href="https://www.mattblaze.org/photos/misc/mul-t-lock/" target="_blank" rel="noopener noreferrer">Matt Blaze: Notes on Mul-T-Lock Locks</a>' +
      '<a href="https://lysator.liu.se/mit-guide/chapter9.html" target="_blank" rel="noopener noreferrer">MIT Guide to Lock Picking, chapter 9</a>' +
      '<a href="https://locklab.com/locklab-university/anti-picking-design/" target="_blank" rel="noopener noreferrer">LockLab: Anti-picking design</a>' +
      '<a href="https://blackhat.com/presentations/bh-europe-08/Deviant_Ollam/Whitepaper/bh-eu-08-deviant_ollam-WP.pdf" target="_blank" rel="noopener noreferrer">Deviant Ollam: Ten Things Everyone Should Know About Lockpicking &amp; Physical Security (PDF)</a>' +
      '</div></section>';
  }

  // Each help section is a heading with paragraphs (strings) and lists (arrays).
  function help(lang) {
    const en = lang === 'en';
    const sections = en ? [
      ['What this tool shows',
        'A pin tumbler lock is a kind of lock widely used on house doors and elsewhere. With moving diagrams, you can see why it opens with the right key and why it can open with no key.',
        ['Open with a key: put a key in and turn the plug',
          'Open with tools: lift the pins one at a time with a pick, strike all five at once with a pick gun, let an electric pick gun keep shaking, or strike a bump key',
          'Compare keys: change one cut and compare with the matching key',
          'Learn: twenty-seven cards',
          'Quiz: twenty-two questions with three choices each, in four groups']],
      ['Moving the key and the pick',
        ['Key: drag the key in the diagram left or right. The “Insert key” button moves it too',
          'Plug: when the key is all the way in and all five pins are lined up, “Turn the plug” turns it. Press “Turn back” before pulling the key out',
          'Numbered circles in “Open with a key”: the diagram switches to that pin seen from the front',
          'Pick: select a numbered circle and the tip goes under that pin. Drag the pick up, down, left, or right. It drops when you let go',
          'Pin (with the pick only): choose Spool or Mushroom, and driver pin 2 becomes an anti-picking pin with a narrow waist',
          'Pick gun: choose it under “Tool” above the diagram in “Open with tools.” Choose a strength and press “Pull the trigger,” or press the pick gun in the diagram, and the needle strikes all five key pins from below',
          'Electric pick gun: choose “Electric” under “Tool.” Drag it right to put the tip in the lock (or press “Put the needle in”), then press “Switch on” or the red knob. Drag it up and down to change the height of the needle',
          'Bump key: choose “Bump key” under “Tool.” Drag it right to put it in (or press “Insert key”). It goes all the way in, and the springs push it back a little. Turn the key lightly with the “Turn the key lightly” switch, choose a strength, and press “Strike” or the head of the key or the bump hammer in the diagram. Under “Key,” compare the filed key with a key with a thick ring and a key with an unfiled tip',
          'Tension (the turning force): use the “Apply tension” switch above the diagram. When all five driver pins stay above the shear line, “Turn the plug” turns the plug',
          'Hint (with the pick only): the switch at the right end of the row above the diagram. Switched on, red-brown marks and the status text show the pin pinched right now. It is off at first. With no tension, no pin is pinched, so it marks none',
          'Compare keys: choose a number, then lower or raise that one cut',
          'Help: press × or the dimmed page around it to close'],
        'With a keyboard, the controls work as follows.',
        ['Key: press Tab until the key is selected, then press the left and right arrow keys to move it 5% at a time, or Home and End to go to either end',
          'Pick: select a numbered circle, then press the up and down arrow keys',
          'Tool, lock, key, and strength: in each row, the left and right arrow keys move to the next choice',
          'Electric pick gun: select it in the diagram. Left and right move it in and out, up and down change the needle height, Enter works the switch',
          'Bump key: select the key in the diagram. Left and right move it out and in, Enter strikes it',
          'Moving around: Tab goes to the next control. In the row of tabs, use the left and right arrow keys',
          'Help: Esc closes it']],
      ['Colors and words',
        ['Blue: driver pin (top pin)',
          'Orange: key pin (bottom pin)',
          'Gold: key',
          'Purple dashes: shear line (the boundary between the plug and the housing)',
          'Green: a pin that is lined up, or a driver pin that stayed up',
          'Red-brown × and arrow: a pin stopping the plug, the pin pinched right now, or a driver pin that fell short of the shear line',
          'Gray rod: pick. Gray tool with a grip, a trigger, and a flat rod: pick gun and its needle. Dark gray tube with red knobs: electric pick gun. Gold key whose cuts are all the deepest, with its shoulder and tip filed down and a dark ring on its shoulder: bump key and its rubber ring. Purple bar: tension wrench',
          'Plug: the inner cylinder that turns with the key. Housing: the outer cylinder that does not move',
          'Cut: the part of a tooth on the key where a pin rests',
          'Peak and ramp: on a bump key, the pointed part left between neighbouring cuts, and the slope on each side of it']],
      ['What this tool leaves out',
        'This is a fictional lock with five pairs of pins. Its dimensions do not come from any real product. How the pins touch and how the plug turns are drawn in a simplified way.',
        'It does not reproduce how strong the force is or friction. Anti-picking pins can be chosen only with the pick, only for driver pin 2, and only as a spool or a mushroom pin; how far they let the plug turn and go back is worked out from the shapes in this model. The three strengths of the pick gun only set how high the driver pins jump, the electric pick gun always shakes by the same amount, and the bump key uses the same jump heights as the pick gun. Of the two ways to strike a bump key, only the minimal-movement method is shown; the method of pulling the key back one pin is explained in Learn. It does not show how the door itself opens, and it does not teach techniques for opening a lock without a key.']
    ] : [
      ['このツールでわかること',
        'ピンタンブラー錠は、家のドアなどに広く使われている錠前です。合う鍵で開く理由と、鍵がなくても開く理由を、動く図で確かめられます。',
        ['鍵で開ける：鍵を入れて内筒を回す',
          '道具で開ける：ピックでピンを1本ずつ押し上げる。ピックガンで5本を一度にたたく。電動ピックガンで針を震わせ続ける。バンプキーをたたく',
          '鍵を比べる：鍵山を1か所だけ変えて、合う鍵と見比べる',
          '座学：27枚のカード',
          '確認問題：3つの中から選ぶ22問。4つの区分に分けてある']],
      ['鍵とピックの動かし方',
        ['鍵：図の鍵を左右にドラッグする。「鍵を入れる」のボタンでも動く',
          '内筒：鍵を奥まで入れてピンが5本そろうと、「内筒を回す」で回せる。鍵を抜く前に「元に戻す」を押す',
          '「鍵で開ける」の番号の丸：押した番号のピンを正面から見た図に替わる',
          'ピック：番号の丸を押すと、先がそのピンの下に入る。上下左右にドラッグでき、手を離すと下がる',
          'ピン（ピックのときだけ）：スプールかマッシュルームを選ぶと、2番の上ピンが、腰のくびれたアンチピッキングピンになる',
          'ピックガン：「道具で開ける」の図の上の「道具」で選ぶ。強さを選んで「引き金を引く」を押すか、図のピックガンを押すと、針が5本の下ピンを下からたたく',
          '電動ピックガン：「道具」で「電動」を選ぶ。右へドラッグして先を鍵穴に入れ（「鍵穴に入れる」でもよい）、「スイッチを入れる」か赤いつまみを押す。上下にドラッグして針の高さを変える',
          'バンプキー：「道具」で「バンプキー」を選ぶ。右へドラッグして入れる（「鍵を入れる」でもよい）と、奥まで入り、バネに押されて少しだけ戻る。「鍵を軽く回す」のスイッチで回す力をかけ、強さを選んで「たたく」か、図の鍵の頭かバンプハンマーを押す。「鍵」で、削った鍵と、ゴムの輪が厚い鍵、先を削っていない鍵を比べられる',
          'テンション（回す力）：図の上の「レンチで回す力をかける」のスイッチでかける。上ピンが5本ともシアラインの上に残ると、「内筒を回す」で回せる',
          'ヒント（ピックのときだけ）：図の上の列の右端のスイッチ。入れると、いま挟まれているピンを赤茶の印と状態の文で示す。最初は切ってある。テンションをかけていないときは、挟まれているピンがないので、何も示さない',
          '鍵を比べる：番号を選び、その鍵山を低くするか高くする',
          'ヘルプ：×か、まわりの暗い所を押して閉じる'],
        'キーボードでは、次のように動かします。',
        ['鍵：Tabキーで鍵を選び、左右の矢印キーで5%ずつ動かす。HomeとEndで端まで動く',
          'ピック：番号の丸を選び、上下の矢印キーで上げ下げする',
          '道具・ピン・鍵・強さ：それぞれの列で、左右の矢印キーで隣の選択肢に移る',
          '電動ピックガン：図の電動ピックガンを選び、左右の矢印キーで出し入れ、上下で針の高さ、Enterキーでスイッチ',
          'バンプキー：図の鍵を選び、左右の矢印キーで出し入れ、Enterキーでたたく',
          '画面の移動：Tabキーで次の部品へ移る。タブの列では左右の矢印キーを使う',
          'ヘルプ：Escキーで閉じる']],
      ['色と言葉',
        ['青：上ピン（トップピン）',
          '橙：下ピン（ボトムピン）',
          '金：鍵',
          '紫の点線：シアライン（内筒と外筒の境目）',
          '緑：そろったピン、または上に残った上ピン',
          '赤茶の×と矢印：内筒を止めているピン、いま挟まれているピン、またはシアラインまで届かなかった上ピン',
          '灰色の棒：ピック。握りと引き金のある灰色の道具と平たい棒：ピックガンと、その針。赤いつまみの付いた濃い灰色の筒：電動ピックガン。切り込みが全部いちばん深く、肩と先を少し削った金色の鍵と、その肩の黒っぽい輪：バンプキーと、そのゴムの輪。紫の棒：テンションレンチ',
          '内筒：鍵と一緒に回る内側の筒。外筒：動かない外側の筒',
          '鍵山：鍵のギザギザのうち、ピンが乗る所',
          'ピークと斜面：バンプキーの切り込みと切り込みの間に残ったとがった部分と、その両側の斜面']],
      ['扱わないこと',
        '5組のピンを持つ架空の錠前です。寸法は実在の製品のものではありません。ピンの当たり方と内筒の回り方は、簡単にして描いています。',
        '力の強さと摩擦は再現していません。アンチピッキングピンは、ピックのときに2番の上ピンだけで、スプールとマッシュルームの2つを選べます。内筒が回る量と戻る量は、この模型の形から導いたものです。ピックガンの強さは、上ピンが跳ねる高さを3通りに分けただけです。電動ピックガンの震えの幅は1通り、バンプキーの跳ね方はピックガンと同じです。バンプキーの2つのたたき方のうち、図で動かせるのはプッシュ型だけです。プル型は座学で説明します。扉が開くまでの動きと、鍵を使わずに開けるためのこつも扱いません。']
    ];
    return '<div class="help-sections">' + sections.map(function (section) {
      return '<section><h3>' + escape(section[0]) + '</h3>' + section.slice(1).map(function (part) {
        if (Array.isArray(part)) return '<ul>' + part.map(function (item) { return '<li>' + escape(item) + '</li>'; }).join('') + '</ul>';
        return '<p>' + escape(part) + '</p>';
      }).join('') + '</section>';
    }).join('') + '</div>';
  }

  if (cards.ja.length !== cards.en.length) throw new Error('Both languages need the same cards.');
  if (quizzes.ja.length !== quizzes.en.length) throw new Error('Both languages need the same questions.');
  root.PinContent = Object.freeze({ learning: learning, help: help, quiz: quiz, quizPage: quizPage, quizGroups: quizGroups, cardCount: cards.ja.length });
}(typeof globalThis === 'object' ? globalThis : this));
