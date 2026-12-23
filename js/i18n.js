// 表示言語（15言語）。端末の言語に合わせて自動で選び、はじめの画面と設定画面で切り替えもできる
const I18N = (() => {
  // 言語ごとの文言は js/lang/<言語>.js にある（読み込み順に I18N_LANGS に登録される）
  const LANGS = window.I18N_LANGS || {};
  const dict = {};
  Object.keys(LANGS).forEach((k) => { dict[k] = LANGS[k].t; });
  // Web 版だけの文言
  const WEB = {
    // web-only:start
    ja: { 'store.title': 'スマホアプリ版', 'store.note': 'アプリ版なら、ホーム画面からすぐに旅を続けられます。', 'store.android': '▶ Android アプリ（Google Play）' },
    en: { 'store.title': 'Get the app', 'store.note': 'With the app, you can pick up your trip right from your home screen.', 'store.android': '▶ Android app (Google Play)' },
    // web-only:end
  };
  Object.keys(WEB).forEach((k) => { if (dict[k]) Object.assign(dict[k], WEB[k]); });

  // 都道府県名の英語表記（観光地データの pref は日本語）
  const PREF_EN = {
    北海道: 'Hokkaido', 青森県: 'Aomori', 岩手県: 'Iwate', 宮城県: 'Miyagi', 秋田県: 'Akita', 山形県: 'Yamagata', 福島県: 'Fukushima',
    茨城県: 'Ibaraki', 栃木県: 'Tochigi', 群馬県: 'Gunma', 埼玉県: 'Saitama', 千葉県: 'Chiba', 東京都: 'Tokyo', 神奈川県: 'Kanagawa',
    新潟県: 'Niigata', 富山県: 'Toyama', 石川県: 'Ishikawa', 福井県: 'Fukui', 山梨県: 'Yamanashi', 長野県: 'Nagano', 岐阜県: 'Gifu',
    静岡県: 'Shizuoka', 愛知県: 'Aichi', 三重県: 'Mie', 滋賀県: 'Shiga', 京都府: 'Kyoto', 大阪府: 'Osaka', 兵庫県: 'Hyogo', 奈良県: 'Nara',
    和歌山県: 'Wakayama', 鳥取県: 'Tottori', 島根県: 'Shimane', 岡山県: 'Okayama', 広島県: 'Hiroshima', 山口県: 'Yamaguchi',
    徳島県: 'Tokushima', 香川県: 'Kagawa', 愛媛県: 'Ehime', 高知県: 'Kochi', 福岡県: 'Fukuoka', 佐賀県: 'Saga', 長崎県: 'Nagasaki',
    熊本県: 'Kumamoto', 大分県: 'Oita', 宮崎県: 'Miyazaki', 鹿児島県: 'Kagoshima', 沖縄県: 'Okinawa',
  };

  const STORE_KEY = 'clicktrip.lang';
  let saved = null;
  try { saved = localStorage.getItem(STORE_KEY); } catch (e) { /* 保存不可 */ }
  // 端末の言語（優先順）から、対応している言語を選ぶ。どれにも当たらなければ英語
  function detect() {
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
    for (const raw of list) {
      const l = String(raw).toLowerCase();
      if (l.startsWith('zh')) return 'zh-TW';
      const base = l.split('-')[0] === 'in' ? 'id' : l.split('-')[0];
      if (dict[base]) return base;
    }
    return 'en';
  }
  let lang = dict[saved] ? saved : detect();
  const listeners = [];

  // t('m.moved', { km: '1.2km' }) → '前回から 1.2km 移動しました！'
  function t(key, vars) {
    let s = dict[lang][key];
    if (s === undefined) s = dict.en[key];
    if (s === undefined) s = dict.ja[key];
    if (s === undefined) return key;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
  }

  // data-i18n（文字）/ data-i18n-html（タグを含む）/ data-i18n-href（リンク先）/ data-i18n-aria（読み上げ）の付いた要素を書き換える
  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGS[lang].dir || 'ltr';
    document.title = t('doc.title');
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = t('doc.desc');
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll('[data-i18n-href]').forEach((el) => { el.href = t(el.dataset.i18nHref); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('select.lang-sel').forEach((el) => { el.value = lang; });
  }

  function setLang(l) {
    if (!dict[l] || l === lang) return;
    lang = l;
    try { localStorage.setItem(STORE_KEY, l); } catch (e) { /* 保存不可 */ }
    apply();
    listeners.forEach((f) => f(l));
  }

  // 日本語以外では、観光地の名前・解説・クイズは英訳（name_en など）を使う
  const en = () => lang !== 'ja';

  // 観光地の表示用テキスト。英訳がなければ日本語のまま
  const spot = {
    name: (s) => (en() && s.name_en) || s.name,
    pref: (s) => (en() && PREF_EN[s.pref]) || s.pref,
    place: (s) => (en() ? [s.area_en, PREF_EN[s.pref] || s.pref].filter(Boolean).join(', ') : `${s.pref} ${s.addr && s.addr !== s.name ? s.addr : ''}`.trim()),
    desc: (s) => (en() ? s.desc_en : s.desc),
    quiz: (s) => (en() ? s.quiz_en : s.quiz),
  };

  // 言語を選ぶ <select> に選択肢を入れる（表示名はその言語自身の名前）
  function fillSelect(sel) {
    sel.innerHTML = Object.keys(LANGS).map((k) => `<option value="${k}">${LANGS[k].name}</option>`).join('');
    sel.value = lang;
  }

  return {
    t, apply, setLang, spot, fillSelect,
    get dirs() { return LANGS[lang].dirs || null; },
    get rtl() { return LANGS[lang].dir === 'rtl'; },
    prefName: (p) => (en() && PREF_EN[p]) || p,
    get lang() { return lang; },
    get locale() { return LANGS[lang].locale; },
    onChange(f) { listeners.push(f); },
  };
})();
