// Google Play 掲載用の多言語画像（キャプション付きスクリーンショット 6 枚＋フィーチャーグラフィック）を書き出す
// 使い方: 先に各言語のゲーム画面を撮る（tools/store-screenshots.js を OUT=<RAW> で言語ごとに実行）。そのあと
//   RAW=<撮った画面のフォルダ> node tools/play-localized.js
//   必要なフォント: Noto Sans / Noto Sans CJK / Noto Sans Thai / Noto Sans Arabic（apt の fonts-noto-core と fonts-noto-cjk）
//   出力: docs/store/play/<言語>/screenshots/1.jpg〜6.jpg と feature-graphic.png（RGB・透過なし）、
//         fastlane/metadata/android/<言語>/images/ にも同じ画像（phoneScreenshots/1.png〜, featureGraphic.png）
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const root = path.join(__dirname, '..');
// フォントは端末に入っている Noto（apt の fonts-noto-core と fonts-noto-cjk）を使う
const FONT_LINKS = '';
const FAMILY = {
  'ja-JP': '"Noto Sans CJK JP"', 'ko-KR': '"Noto Sans CJK KR"', 'zh-TW': '"Noto Sans CJK TC"',
  th: '"Noto Sans Thai"', ar: '"Noto Sans Arabic"',
};
const fam = (l) => `${FAMILY[l] || '"Noto Sans"'},"Noto Sans",sans-serif`;

// Google Play に登録済みのタイトル（変更しない）
const TITLE = {
  'ja-JP': 'クリックトリップ：歩いて日本を旅する位置情報ゲーム', 'en-US': 'Click Trip: Walk Across Japan',
  'es-419': 'Click Trip: Recorre Japón', 'pt-BR': 'Click Trip: Ande pelo Japão', 'de-DE': 'Click Trip: Zu Fuß durch Japan',
  'fr-FR': 'Click Trip : le Japon à pied', 'it-IT': 'Click Trip: Giappone a piedi', 'ko-KR': '클릭트립: 걸어서 일본 여행',
  'zh-TW': 'Click Trip：用雙腳遊日本', id: 'Click Trip: Jelajah Jepang', 'ru-RU': 'Click Trip: Пешком по Японии',
  vi: 'Click Trip: Đi Bộ Khắp Nhật', 'tr-TR': 'Click Trip: Yürüyerek Japonya', th: 'Click Trip: เดินเที่ยวญี่ปุ่น',
  ar: 'Click Trip: اليابان سيرًا',
};
// ストアの言語 → ゲームの表示言語
const GAME = { 'ja-JP': 'ja', 'en-US': 'en', 'es-419': 'es', 'pt-BR': 'pt', 'de-DE': 'de', 'fr-FR': 'fr', 'it-IT': 'it', 'ko-KR': 'ko',
  'zh-TW': 'zh-TW', id: 'id', 'ru-RU': 'ru', vi: 'vi', 'tr-TR': 'tr', th: 'th', ar: 'ar' };
// 画面順: 到着（いちばんの見どころ）→ レーダー → クイズ → 日本地図 → 旅の記録 → はじめの画面
// 見出しは、その言語でこの種のゲームを探すときの語（歩く・位置情報・旅・クイズ など）を入れた短い文。実在する機能だけを書く
const CAP = {
  'ja-JP': ['歩いて日本を旅する\n位置情報ゲーム', 'スワイプした方角へ、\n歩いた距離だけ進む', '観光地ごとに\n解説とご当地クイズ', '日本地図に旅の足あとを記録', '全国2000の観光地を集めよう', '毎日の散歩が日本を巡る旅に'],
  'en-US': ['Walking game: travel Japan on foot', 'Swipe to move as far as you walked', 'A travel trivia quiz at every spot', 'Track your journey on a Japan map', 'Collect 2,000 sightseeing spots', 'Turn your daily walk into a trip'],
  'es-419': ['Juego de caminar: viaja por Japón', 'Desliza y avanza lo que caminaste', 'Trivia de viaje en cada lugar', 'Tu ruta en el mapa de Japón', 'Colecciona 2000 lugares turísticos', 'Convierte tu caminata en un viaje'],
  'pt-BR': ['Jogo de caminhada: viaje pelo Japão', 'Deslize e avance o quanto andou', 'Quiz de viagem em cada ponto turístico', 'Sua rota no mapa do Japão', 'Colecione 2.000 pontos turísticos', 'Sua caminhada vira uma viagem'],
  'de-DE': ['Laufspiel: Japan zu Fuß entdecken', 'Wische und reise so weit, wie du gehst', 'Ein Reise-Quiz an jedem Ort', 'Deine Reiseroute auf der Japan-Karte', 'Sammle 2.000 Sehenswürdigkeiten', 'Dein Spaziergang wird zur Reise'],
  'fr-FR': ['Jeu de marche : le Japon à pied', 'Glissez et avancez autant que vous marchez', 'Un quiz de voyage à chaque site', 'Votre trajet sur la carte du Japon', 'Collectionnez 2 000 sites touristiques', 'Votre balade devient un voyage'],
  'it-IT': ['Gioco di camminata: il Giappone a piedi', 'Scorri e avanza quanto hai camminato', 'Un quiz di viaggio in ogni luogo', 'Il tuo percorso sulla mappa del Giappone', 'Colleziona 2.000 luoghi turistici', 'La passeggiata diventa un viaggio'],
  'ko-KR': ['걸어서 일본 여행하는 위치 기반 게임', '걸은 만큼 스와이프한 방향으로 이동', '관광지마다 여행 퀴즈', '일본 지도에 여행 경로 기록', '관광지 2,000곳을 모아 보자', '매일 산책이 일본 여행으로'],
  'zh-TW': ['走路遊日本的定位遊戲', '滑動選方向，走多遠就前進多遠', '每個景點都有旅遊猜謎', '在日本地圖上記錄旅程', '收集全日本2,000個景點', '每天散步變成日本旅行'],
  id: ['Game jalan kaki: jelajahi Jepang', 'Geser dan maju sejauh kamu berjalan', 'Kuis wisata di setiap tempat', 'Rute perjalanan di peta Jepang', 'Kumpulkan 2.000 tempat wisata', 'Jalan kaki harian jadi perjalanan'],
  'ru-RU': ['Игра для прогулок: Япония пешком', 'Свайп — и вперёд на пройденные километры', 'Викторина о путешествиях в каждом месте', 'Ваш маршрут на карте Японии', 'Соберите 2000 достопримечательностей', 'Прогулка становится путешествием'],
  vi: ['Game đi bộ du lịch khắp Nhật Bản', 'Vuốt và tiến xa bằng quãng đường đã đi', 'Câu đố du lịch ở mỗi điểm đến', 'Lưu hành trình trên bản đồ Nhật Bản', 'Sưu tầm 2.000 điểm tham quan', 'Đi bộ mỗi ngày thành chuyến du lịch'],
  'tr-TR': ["Yürüyüş oyunu: Japonya'yı yürüyerek gez", 'Kaydır, yürüdüğün kadar ilerle', 'Her yerde gezi bilgi yarışması', 'Rotanı Japonya haritasında kaydet', '2.000 turistik yeri topla', 'Günlük yürüyüşün yolculuğa dönüşsün'],
  th: ['เกมเดินเที่ยวญี่ปุ่นด้วยการเดินจริง', 'ปัดเลือกทิศ เดินได้เท่าไรก็ไปได้เท่านั้น', 'ควิซท่องเที่ยวทุกสถานที่', 'บันทึกเส้นทางบนแผนที่ญี่ปุ่น', 'สะสมสถานที่ท่องเที่ยว 2,000 แห่ง', 'เดินเล่นทุกวันกลายเป็นทริปญี่ปุ่น'],
  ar: ['لعبة مشي: سافر في اليابان سيرًا', 'اسحب وتقدّم بقدر ما مشيت', 'لغز سياحي في كل معلم', 'سجّل رحلتك على خريطة اليابان', 'اجمع 2000 معلم سياحي', 'مشيك اليومي يصبح رحلة'],
};
const SHOTS = ['3-arrival', '2-radar', '4-quiz', '5-map', '6-log', '1-start'];
const RAW = process.env.RAW;
if (!RAW) throw new Error('RAW=<撮ったゲーム画面のフォルダ> を指定してください');
const FG = fs.readFileSync(path.join(root, 'assets/icon-foreground.svg'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const BASE = `*{margin:0;padding:0;box-sizing:border-box}html,body{background:#04150f;overflow:hidden}
.logo{font-family:"Courier New",monospace;font-weight:800;letter-spacing:.14em;color:#43f59a;text-shadow:0 0 .4em rgba(67,245,154,.5)}.logo b{color:#ffd25a}`;

function screenshotHtml(lang, i) {
  const src = path.join(RAW, `${GAME[lang]}-${SHOTS[i]}.png`);
  const rtl = lang === 'ar';
  return `<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">${FONT_LINKS}<style>${BASE}
  .w{width:1080px;height:1920px;position:relative;background:radial-gradient(ellipse at 50% 0%,#0f4a31 0%,#04150f 60%)}
  .cap{position:absolute;top:0;left:0;right:0;height:300px;display:flex;align-items:center;justify-content:center;padding:0 70px;
    text-align:center;color:#fff;font-family:${fam(lang)};font-weight:700;font-size:${i === 0 ? 80 : lang === 'th' ? 64 : 66}px;line-height:1.3}
  .cap span{display:block;text-wrap:balance;word-break:${lang === 'ko-KR' ? 'keep-all' : 'normal'}}
  .bar{position:absolute;top:270px;left:50%;width:120px;height:6px;margin-left:-60px;border-radius:3px;background:#43f59a}
  .ph{position:absolute;top:300px;left:50%;transform:translateX(-50%);height:1580px;border-radius:36px;border:4px solid #1f6b48;
    box-shadow:0 0 60px rgba(67,245,154,.25)}</style></head><body><div class="w">
  <div class="cap" id="cap"><span>${esc(CAP[lang][i]).replace(/\n/g, '<br>')}</span></div><div class="bar"></div><img class="ph" src="file://${src}"></div>
  <script>const c=document.querySelector('#cap span');document.fonts.ready.then(()=>{let f=parseFloat(getComputedStyle(c).fontSize);
  while(c.getBoundingClientRect().height>parseFloat(getComputedStyle(c).lineHeight)*2+4&&f>40){f-=2;c.style.fontSize=f+'px';}document.body.dataset.ok=1;});</script></body></html>`;
}

function featureHtml(lang) {
  const t = TITLE[lang];
  const m = t.match(/^(.*?)\s?[:：]\s?(.*)$/);
  const [head, tail] = m ? [m[1], m[2]] : [t, ''];
  const rtl = lang === 'ar';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">${FONT_LINKS}<style>${BASE}
  .w{width:1024px;height:500px;display:flex;align-items:center;gap:52px;padding-left:72px;background:#04150f}
  .r{width:310px;height:310px;flex:none;position:relative}.r svg{width:100%;height:100%;display:block}
  .tx{flex:1;min-width:0;padding-right:48px;text-align:${rtl ? 'right' : 'left'}}
  .t1{font-family:${fam(lang)};font-weight:700;color:#e6fff1;font-size:${lang === 'ja-JP' ? 40 : 36}px;margin-top:14px}
  .t2{font-family:${fam(lang)};font-weight:700;color:#e6fff1;font-size:${lang === 'ja-JP' ? 34 : 40}px;line-height:1.35;margin-top:6px}
  .t3{font-family:${fam(lang)};color:#8fb8a3;font-size:23px;line-height:1.4;margin-top:18px}</style></head><body><div class="w">
  <div class="r">${FG}</div><div class="tx"><div class="logo" style="font-size:72px">CLICK<b>TRIP</b></div>
  <div class="t1">${esc(head)}</div>${tail ? `<div class="t2" dir="${rtl ? 'rtl' : 'auto'}">${esc(tail)}</div>` : ''}
  <div class="t3" dir="${rtl ? 'rtl' : 'ltr'}">${esc(CAP[lang][5]).replace(/\n/g, ' ')}</div></div></div></body></html>`;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'playloc-'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  for (const lang of Object.keys(CAP).filter((l) => !only.length || only.includes(l))) {
    const out = path.join(root, 'docs/store/play', lang);
    const fl = path.join(root, 'fastlane/metadata/android', lang, 'images');
    fs.rmSync(path.join(out, 'screenshots'), { recursive: true, force: true });
    fs.rmSync(path.join(fl, 'phoneScreenshots'), { recursive: true, force: true });
    fs.mkdirSync(path.join(out, 'screenshots'), { recursive: true });
    fs.mkdirSync(path.join(fl, 'phoneScreenshots'), { recursive: true });
    for (let i = 0; i < SHOTS.length; i++) {
      const f = path.join(tmp, 'p.html');
      fs.writeFileSync(f, screenshotHtml(lang, i));
      await page.setViewportSize({ width: 1080, height: 1920 });
      await page.goto('file://' + f);
      await page.waitForSelector('body[data-ok]');
      await page.waitForLoadState('networkidle');
      const jpg = path.join(out, 'screenshots', `${i + 1}.jpg`);
      await page.screenshot({ path: jpg, type: 'jpeg', quality: 90 });
      execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],optimize=True)', jpg, path.join(fl, 'phoneScreenshots', `${i + 1}.png`)]);
    }
    const f = path.join(tmp, 'f.html');
    fs.writeFileSync(f, featureHtml(lang));
    await page.setViewportSize({ width: 1024, height: 500 });
    await page.goto('file://' + f);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');
    const fg = path.join(out, 'feature-graphic.png');
    await page.screenshot({ path: fg });
    // 透過なし（RGB）にする
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[1],optimize=True)', fg]);
    fs.copyFileSync(fg, path.join(fl, 'featureGraphic.png'));
    console.log('done', lang);
  }
  await browser.close();
})();
