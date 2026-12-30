const $ = selector => document.querySelector(selector);

/* ---- メニュー ---- */
const menu = $('.menu');
function setMenu(open) {
  $('#nav').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? '閉じる ×' : 'メニュー ☰';
}
menu.onclick = () => setMenu(!$('#nav').classList.contains('open'));
$('#nav').onclick = () => setMenu(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#nav').classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

/* ---- 5匹のひつじ（名前・説明） ---- */
const sheep = [
  ['のんびりひつじ', 'ひと休みの天才。あなたの隣では、みんなの肩の力も抜けていく。'],
  ['考えすぎひつじ', '頭の中は毛糸玉。でも、誰かの小さな変化に一番に気づくのもあなた。'],
  ['はみだしひつじ', 'いつも群れの少し外。みんなが知らない抜け道を見つける名人。'],
  ['がんばりひつじ', '目標が決まれば一直線。休憩も予定に入れると、もっと遠くまで行けそう。'],
  ['マイペースひつじ', '寄り道も回り道も、自分のリズムで楽しめる。今日もいい波に乗ってるね。']
];

const INK = '#000', PAPER = '#efefea', PINK = '#ff4fa0', WHITE = '#fff';
const DISPLAY = '"Dela Gothic One", "Hiragino Sans", sans-serif';

// 毎回同じ並びになるドット（紙のざらつき）
function stipple(c, w, h, color, count, seed) {
  let s = seed;
  const rand = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  c.fillStyle = color;
  for (let i = 0; i < count; i++) {
    c.beginPath();
    c.arc(rand() * w, rand() * h, .6 + rand() * 2.2, 0, Math.PI * 2);
    c.fill();
  }
}

/*
  カードを描く（1080×1080）
  art：window.HITSUJI_ART のキー（plain / otoko / onna）を渡すとイラスト素材を、
       数字を渡すと 5匹のひつじ の場面（window.HITSUJI_SCENES）を描く
*/
function portrait(art, title, caption) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title + ' ' + caption);
  const c = canvas.getContext('2d');

  function render(img) {
    const scene = typeof art === 'number';
    c.fillStyle = PAPER;
    c.fillRect(0, 0, 1080, 1080);
    if (scene) {
      if (img) c.drawImage(img, 0, 0, 1080, 790);
      // 下の紙色の帯
      c.fillStyle = PAPER;
      c.fillRect(0, 790, 1080, 290);
      c.fillStyle = INK;
      c.fillRect(0, 786, 1080, 8);
    } else {
      stipple(c, 1080, 1080, 'rgba(0,0,0,.22)', 900, 11);
      c.fillStyle = INK;
      c.font = '40px ' + DISPLAY;
      c.textBaseline = 'top';
      c.textAlign = 'left';
      c.fillText('未年エトセトラ。', 64, 60);
      c.textAlign = 'right';
      c.fillText('2027', 1016, 60);
      if (img) {
        const hgt = 560, wid = hgt * img.width / img.height;
        c.drawImage(img, 540 - wid / 2, 150, wid, hgt);
      }
      // 下のピンク帯
      c.fillStyle = PINK;
      c.fillRect(0, 780, 1080, 300);
    }
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = (title.length > 6 ? 88 : 120) + 'px ' + DISPLAY;
    c.fillText(title, 540, 925, 980);
    c.font = '900 40px "Zen Kaku Gothic New", sans-serif';
    c.fillText(caption, 540, 1010, 980);
    if (scene) {
      c.font = '26px ' + DISPLAY;
      c.textAlign = 'left';
      c.fillText('未年エトセトラ。', 48, 1050);
      c.textAlign = 'right';
      c.fillText('2027', 1032, 1050);
    }
  }

  const img = new Image();
  img.onload = () => {
    render(img);
    document.fonts && document.fonts.ready.then(() => render(img));
  };
  img.src = typeof art === 'number' ? window.HITSUJI_SCENES[art] : window.HITSUJI_ART[art];
  render();
  return canvas;
}

function action(text, fn) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = text;
  b.onclick = fn;
  return b;
}

// シェアする文章の最後に入れる、サイトのURL
const SITE_URL = 'https://zawazawagit.github.io/hitsuji-2027/';
function card(box, art, title, caption) {
  const wrap = document.createElement('div');
  wrap.className = 'card-box';
  const canvas = portrait(art, title, caption);
  const save = () => {
    const a = document.createElement('a');
    a.href = canvas.toDataURL();
    a.download = 'hitsuji-2027.png';
    a.click();
  };
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  wrap.append(canvas, action('画像を保存', save), action('シェア', async () => {
    const text = title + '｜' + caption + ' #未年エトセトラ ' + SITE_URL;
    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      const file = new File([blob], 'hitsuji.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ text, files: [file] });
      else if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        status.textContent = '投稿用の文をコピーしました。画像は「画像を保存」からどうぞ。';
      }
    } catch (e) {
      if (e.name !== 'AbortError') status.textContent = '画像を保存して、SNSで共有してね。';
    }
  }), status);
  box.append(wrap);
}

/* ---- ひつじ図鑑 ---- */
if ($('#types')) sheep.forEach(([name, desc], i) => {
  const item = document.createElement('article');
  item.append(portrait(i, name, 'HITSUJI  No. 0' + (i + 1)));
  item.insertAdjacentHTML('beforeend', '<h3>' + name + '</h3><p>' + desc + '</p>');
  $('#types').append(item);
});

function hop(node) {
  node.classList.remove('bounce');
  void node.offsetWidth;
  node.classList.add('bounce');
}

/* ---- 羊を集める（ヒーローの大きな羊） ---- */
function collect() {
  let n = 1;
  // 大きな羊のまわりに、重なりすぎないように置く場所
  const spots = [[2, 6], [84, 2], [0, 78], [88, 80], [44, -2], [62, 90], [-2, 42], [92, 40], [24, 92], [22, 0], [66, 0], [40, 94]];
  const press = () => {
    const fx = window.HitsujiFX;
    if (n === 12) {
      if (fx) fx.clear();
      $('.flock').replaceChildren();
      n = 1;
      $('.count').classList.remove('done');
    } else {
      if (fx) fx.drop();
      else {
        const lamb = $('#jump img').cloneNode();
        const [x, y] = spots[n - 1];
        lamb.style.left = x + '%';
        lamb.style.top = y + '%';
        $('.flock').append(lamb);
        hop(lamb);
      }
      n++;
    }
    if (fx) fx.squash();
    else hop($('#jump img'));
    $('.scene').classList.add('touched');
    $('.count').innerHTML = '羊をタップで集めよう！<span><b>' + n + '</b> / 12</span>';
    if (n === 12) {
      $('.count').innerHTML = '12匹！ 12年ぶりの主役、おめでとう！<span>もう一度押すと、はじめから ↻</span>';
      $('.count').classList.add('done');
      if (fx) fx.celebrate();
      $('.flock').querySelectorAll('img').forEach((img, i) => {
        img.style.animationDelay = i * 65 + 'ms';
        hop(img);
      });
    }
  };
  // マウスは押した瞬間に反応させる（離すのを待たない）。タッチとキーボードは click で受ける
  const jump = $('#jump');
  let byMouse = false;
  jump.addEventListener('pointerdown', e => {
    byMouse = e.pointerType === 'mouse' && e.button === 0;
    if (byMouse) press();
  });
  jump.addEventListener('click', () => {
    if (byMouse) { byMouse = false; return; }
    press();
  });
  // 大きな羊の上に積もった小さい羊を押したときも、同じように数える（anim.js から呼ぶ）
  window.hitsujiPress = press;
}

/* ---- 生まれ年チェック ---- */
function birthCheck() {
  for (let y = 2027; y >= 1900; y--) $('#birth').add(new Option(y + '年', y));
  const box = $('#answer');
  $('#birth').onchange = () => box.replaceChildren();
  $('form').onsubmit = e => {
    e.preventDefault();
    const year = Number($('#birth').value);
    const sign = '子丑寅卯辰巳午未申酉戌亥'[(year - 4) % 12];
    box.replaceChildren();
    if (sign !== '未') {
      const next = 2027 + (year - 2027) % 12 + 12;
      box.textContent = 'あなたは' + sign + '年生まれ。次の' + sign + '年は' + next + '年です。';
      box.append(document.createElement('br'));
      const a = document.createElement('a');
      a.href = '#quiz';
      a.className = 'more';
      a.textContent = '気分は何ひつじ？ 診断へ ↓';
      box.append(a);
      return;
    }
    box.innerHTML = '<h3>未年生まれ！ ' + (year === 1967 ? '還暦おめでとう！' : '2027年の主役です。') + '</h3><p>カードの見出しを選んでね。</p>';
    const preview = document.createElement('div');
    const art = { '年男': 'otoko', '年女': 'onna', '未年生まれ': 'plain' };
    const buttons = [];
    function show(title) {
      preview.replaceChildren();
      buttons.forEach(b => b.classList.toggle('on', b.textContent === title));
      card(preview, art[title], title, year === 1967 ? '祝・還暦　60年ぶりの丁未' : '12年に一度、主役になる。');
    }
    for (const title of ['年男', '年女', '未年生まれ']) {
      const b = action(title, () => show(title));
      buttons.push(b);
      box.append(b);
    }
    box.append(preview);
    show('未年生まれ');
  };
}

/* ---- グッズ（SUZURI）へのリンク。診断とおみくじの結果の下に出す ---- */
const GOODS_URL = 'https://suzuri.jp/takitakizawazawa';
function goodsLink(lead) {
  const p = document.createElement('p');
  p.className = 'goods';
  p.append(lead);
  const a = document.createElement('a');
  a.href = GOODS_URL;
  a.target = '_blank';
  a.rel = 'noopener';
  a.className = 'btn goods-btn';
  a.textContent = 'グッズを見る ↗';
  p.append(a);
  return p;
}

/* ---- ひつじ診断 ---- */
// 各選択肢の数字は図鑑の並び順。最多票が同じなら最後の回答を優先。
const quiz = [
  ['急に予定が空いた！ どうする？', [['二度寝でしょ', 0], ['やりたかったことを片づける', 3], ['知らない駅で降りてみる', 2]]],
  ['友達との旅行、あなたの役目は？', [['もしものために下調べ', 1], ['気になる横道を見つける', 2], ['気分で動く自由時間担当', 4]]],
  ['眠れない夜は、どう過ごす？', [['今日の会話を脳内再生', 1], ['明日の準備を済ませる', 3], ['好きな本を好きなだけ読む', 4], ['毛布にくるまってごろごろ', 0]]]
];
function question(votes = []) {
  const panel = $('#questions');
  const i = votes.length;
  if (i === quiz.length) {
    const score = t => votes.filter(v => v === t).length;
    const type = votes.reduce((a, b) => score(a) > score(b) ? a : b);
    const [name, desc] = sheep[type];
    panel.innerHTML = '<h3>' + name + '</h3><p>' + desc + '</p>';
    card(panel, type, name, 'あなたは何ひつじ？');
    panel.append(goodsLink('ひつじを、連れて帰る？'), action('もう一度', () => question()));
  } else {
    panel.innerHTML = '<small>Q ' + (i + 1) + ' / 3</small><h3>' + quiz[i][0] + '</h3>';
    for (const [label, type] of quiz[i][1]) {
      const b = action(label, () => question([...votes, type]));
      b.className = 'choice';
      panel.append(b);
    }
    if (i) panel.append(action('ひとつ戻る', () => question(votes.slice(0, -1))));
  }
}

if ($('#jump')) {
  collect();
  birthCheck();
  question();
  const luck = [['大吉', '今年は群れからはみ出しても大丈夫。'], ['中吉', 'もふもふした気持ちでいこう。'], ['小吉', '考えすぎる前に、まず一歩。'], ['羊吉', '何もしない日も、いい日だメェ。']];
  let previous;
  $('#draw').onclick = () => {
    const options = luck.filter(item => item !== previous);
    previous = options[Math.floor(Math.random() * options.length)];
    if (!window.HitsujiFX) hop($('#draw img'));
    $('#luck').innerHTML = '<b>' + previous[0] + '</b><span class="luck-text">' + previous[1] + '</span>';
    $('#luck').append(goodsLink('お守りに、ひつじをどうぞ。'));
  };
}
