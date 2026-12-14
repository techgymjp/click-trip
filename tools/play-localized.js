// Google Play 掲載用の多言語画像（キャプション付きスクリーンショット 6 枚＋フィーチャーグラフィック）を書き出す
// 使い方: FONTS=<@fontsource を入れた node_modules/@fontsource> node tools/play-localized.js
//   必要なフォント: noto-sans / noto-sans-jp / noto-sans-kr / noto-sans-tc / noto-sans-thai / noto-sans-arabic（npm の @fontsource/*）
//   出力: docs/store/play/<言語>/screenshots/*.jpg, docs/store/play/<言語>/feature-graphic.png（RGB・透過なし）
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const root = path.join(__dirname, '..');
const FONTS = process.env.FONTS;
if (!FONTS) throw new Error('FONTS=<node_modules/@fontsource のパス> を指定してください');
const css = (pkg, w) => `<link rel="stylesheet" href="file://${path.join(FONTS, pkg, w + '.css')}">`;
const FONT_LINKS = ['noto-sans', 'noto-sans-jp', 'noto-sans-kr', 'noto-sans-tc', 'noto-sans-thai', 'noto-sans-arabic']
  .flatMap((p) => [css(p, 400), css(p, 700)]).join('');
const FAMILY = {
  'ja-JP': '"Noto Sans JP"', 'ko-KR': '"Noto Sans KR"', 'zh-TW': '"Noto Sans TC"',
  th: '"Noto Sans Thai","Noto Sans"', ar: '"Noto Sans Arabic","Noto Sans"',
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
// 画面順: 1-start 2-radar 3-arrival 4-quiz 5-map 6-log（実在する機能だけを書く）
const CAP = {
  'ja-JP': ['歩いた距離だけ、日本を旅しよう', 'レーダーをスワイプして進む方角を決める', '全国2000の観光地をめざそう', '観光地ごとに解説とクイズ', '旅のルートを日本地図で確認', '訪れた観光地を都道府県ごとに記録'],
  'en-US': ['Travel Japan as far as you really walk', 'Swipe the radar to choose your direction', 'Aim for 2,000 sightseeing spots', 'A guide and a quiz at every spot', 'See your route on a map of Japan', 'Log your visits by prefecture'],
  'es-419': ['Recorre Japón según lo que camines', 'Desliza el radar para elegir la dirección', 'Llega a 2000 lugares turísticos', 'Una guía y un quiz en cada lugar', 'Mira tu ruta en el mapa de Japón', 'Registra tus visitas por prefectura'],
  'pt-BR': ['Viaje pelo Japão o quanto você andar', 'Deslize o radar para escolher a direção', 'Chegue a 2.000 pontos turísticos', 'Um guia e um quiz em cada lugar', 'Veja sua rota no mapa do Japão', 'Registre suas visitas por província'],
  'de-DE': ['Reise so weit durch Japan, wie du gehst', 'Wische über das Radar, um die Richtung zu wählen', 'Ziel: 2.000 Sehenswürdigkeiten', 'Infos und ein Quiz zu jedem Ort', 'Deine Route auf der Japan-Karte', 'Besuche nach Präfektur sammeln'],
  'fr-FR': ['Parcourez le Japon au rythme de vos pas', 'Glissez sur le radar pour choisir la direction', 'Visez 2 000 sites touristiques', 'Un guide et un quiz pour chaque site', 'Suivez votre trajet sur la carte du Japon', 'Vos visites classées par préfecture'],
  'it-IT': ['Viaggia in Giappone quanto cammini', 'Scorri il radar per scegliere la direzione', 'Raggiungi 2.000 luoghi turistici', 'Una guida e un quiz per ogni luogo', 'Il tuo percorso sulla mappa del Giappone', 'Le tue visite divise per prefettura'],
  'ko-KR': ['걸은 만큼 일본을 여행하자', '레이더를 스와이프해 방향을 정하자', '관광지 2,000곳을 목표로', '관광지마다 해설과 퀴즈', '일본 지도에서 여행 경로 확인', '방문한 관광지를 현별로 기록'],
  'zh-TW': ['走多遠，就在日本旅行多遠', '滑動雷達決定前進方向', '挑戰日本2,000個景點', '每個景點都有導覽和猜謎', '在日本地圖上查看旅行路線', '依都道府縣記錄造訪的景點'],
  id: ['Jelajahi Jepang sejauh kamu berjalan', 'Geser radar untuk memilih arah', 'Tuju 2.000 tempat wisata', 'Panduan dan kuis di setiap tempat', 'Lihat rutemu di peta Jepang', 'Catat kunjungan per prefektur'],
  'ru-RU': ['Путешествуйте по Японии столько, сколько прошли', 'Проведите по радару, чтобы выбрать направление', '2000 достопримечательностей ждут вас', 'Гид и викторина в каждом месте', 'Ваш маршрут на карте Японии', 'Посещения по префектурам'],
  vi: ['Đi bao xa, du lịch Nhật Bản bấy xa', 'Vuốt radar để chọn hướng đi', 'Chinh phục 2.000 điểm tham quan', 'Mỗi điểm có giới thiệu và câu đố', 'Xem lộ trình trên bản đồ Nhật Bản', 'Ghi lại nơi đã đến theo tỉnh'],
  'tr-TR': ["Yürüdüğün kadar Japonya'yı gez", 'Yönü seçmek için radarı kaydır', '2.000 turistik yeri hedefle', 'Her yerde rehber ve bilgi yarışması', 'Rotanı Japonya haritasında gör', 'Ziyaretlerini eyalete göre kaydet'],
  th: ['เดินได้ไกลแค่ไหน\nก็เที่ยวญี่ปุ่นได้ไกลแค่นั้น', 'ปัดเรดาร์เพื่อเลือกทิศทาง', 'พิชิตสถานที่ท่องเที่ยว 2,000 แห่ง', 'ทุกสถานที่มีคำอธิบายและคำถามชวนคิด', 'ดูเส้นทางบนแผนที่ญี่ปุ่น', 'บันทึกสถานที่ที่ไปตามจังหวัด'],
  ar: ['سافر في اليابان بقدر ما تمشي', 'اسحب على الرادار لتختار الاتجاه', 'استهدف 2000 معلم سياحي', 'دليل ولغز في كل معلم', 'شاهد مسارك على خريطة اليابان', 'سجّل زياراتك حسب المقاطعة'],
};
const SHOTS = ['1-start', '2-radar', '3-arrival', '4-quiz', '5-map', '6-log'];
const FG = fs.readFileSync(path.join(root, 'assets/icon-foreground.svg'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const BASE = `*{margin:0;padding:0;box-sizing:border-box}html,body{background:#04150f;overflow:hidden}
.logo{font-family:"Courier New",monospace;font-weight:800;letter-spacing:.14em;color:#43f59a;text-shadow:0 0 .4em rgba(67,245,154,.5)}.logo b{color:#ffd25a}`;

function screenshotHtml(lang, i) {
  const src = path.join(root, 'docs/store', `${lang === 'ja-JP' ? 'ja' : 'en'}-${SHOTS[i]}.png`);
  const rtl = lang === 'ar';
  return `<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">${FONT_LINKS}<style>${BASE}
  .w{width:1080px;height:1920px;position:relative;background:radial-gradient(ellipse at 50% 0%,#0f4a31 0%,#04150f 60%)}
  .cap{position:absolute;top:0;left:0;right:0;height:300px;display:flex;align-items:center;justify-content:center;padding:0 70px;
    text-align:center;color:#fff;font-family:${fam(lang)};font-weight:700;font-size:${lang === 'th' ? 64 : 66}px;line-height:1.3}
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
  <div class="t3" dir="${rtl ? 'rtl' : 'ltr'}">${esc(CAP[lang][0]).replace(/\n/g, ' ')}</div></div></div></body></html>`;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'playloc-'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  for (const lang of Object.keys(CAP).filter((l) => !only.length || only.includes(l))) {
    const out = path.join(root, 'docs/store/play', lang);
    fs.mkdirSync(path.join(out, 'screenshots'), { recursive: true });
    for (let i = 0; i < SHOTS.length; i++) {
      const f = path.join(tmp, 'p.html');
      fs.writeFileSync(f, screenshotHtml(lang, i));
      await page.setViewportSize({ width: 1080, height: 1920 });
      await page.goto('file://' + f);
      await page.waitForSelector('body[data-ok]');
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: path.join(out, 'screenshots', `${SHOTS[i]}.jpg`), type: 'jpeg', quality: 90 });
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
    console.log('done', lang);
  }
  await browser.close();
})();
