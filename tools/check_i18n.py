#!/usr/bin/env python3
"""観光地データの翻訳（content/i18n/<lang>/）を全件確かめる。

使い方: python3 tools/check_i18n.py <lang> [<lang> ...]   （all で全13言語）
確かめること:
  - 件数・id が元データと一致していて、空欄が無い
  - 英語のままの文が残っていない
  - ほかの言語（かな、別の文字体系）が混じっていない
  - 記号やマークアップの消し忘れが無い
まだ無いファイルは「未作成」と出す（エラーにはしない）。--strict を付けると未作成もエラーにする。
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "content", "i18n", "_src")
LANGS = ["es", "pt", "de", "fr", "it", "ko", "zh-TW", "id", "ru", "vi", "tr", "th", "ar"]

KANA = re.compile(r"[\u3040-\u30ff\uff66-\uff9f]")
HANGUL = re.compile(r"[\uac00-\ud7af]")
HAN = re.compile(r"[\u4e00-\u9fff]")
CYR = re.compile(r"[\u0400-\u04ff]")
THAI = re.compile(r"[\u0e00-\u0e7f]")
ARAB = re.compile(r"[\u0600-\u06ff]")
LATIN_WORD = re.compile(r"[A-Za-z]{2,}")
# 日本の新字体（繁体字中国語に混じってはいけない字）。台湾でも標準の字（都・福・真・峰など）は除く
SHINJITAI = set("広沢駅県区気浜桜竜国関辺峡湾鉄売読発転円図団属戦払変恵栄営覚観歓権顕験剣険検径経軽継芸鶏渓穏価画会絵拡楽学巻勧陥帰犠旧拠挙狭尭暁駆勲薫茎掲蛍撃倹圏献厳効恒黄鉱号黒砕済斎剤雑参蚕惨賛残糸歯児辞湿実写釈寿収従渋獣縦粛処叙奨将称渉焼証乗剰条浄状畳譲醸嘱触寝晋尽粋酔随髄数枢瀬声静窃摂専浅践銭潜繊禅双壮争荘捜挿巣装総騒増蔵臓続堕対体帯滞滝択担単胆断弾遅昼虫鋳庁徴聴勅逓点伝灯当党盗稲闘徳独届縄弐悩脳覇拝廃麦髪抜蛮仏塀弁舗歩宝豊訳薬与誉揺様謡来頼乱覧両猟緑涙塁励礼霊齢暦歴恋炉労楼禄録")
# 英語が残っているかの目安（ラテン文字の言語用）
EN_WORDS = re.compile(r"\b(the|and|of|with|which|is|are|was|were|this|that|from|its|for|known|built|famous|visitors)\b", re.I)
JUNK = re.compile(r"\*\*|<[a-z/]|\\n|TODO|TBD|\[\[|\]\]|```|\{\{|\}\}|^\s|\s$|\s{2,}|\bundefined\b|\bnull\b|\bN/A\b")
SCRIPT = {"ko": HANGUL, "zh-TW": HAN, "ru": CYR, "th": THAI, "ar": ARAB}


def load(path):
    return json.load(open(path, encoding="utf-8"))


def check_text(lang, where, s, en, errs):
    if not isinstance(s, str) or not s.strip():
        errs.append(f"{where}: 空欄")
        return
    if JUNK.search(s):
        errs.append(f"{where}: 記号・空白の消し忘れ {JUNK.search(s).group(0)!r}")
    if KANA.search(s):
        errs.append(f"{where}: かなが混じっている")
    if en and s.strip() == en.strip() and len(en) > 25:
        errs.append(f"{where}: 英語のまま")
    if lang in SCRIPT:
        sc = SCRIPT[lang]
        letters = len(re.findall(r"\w", s))
        own = len(sc.findall(s))
        if letters > 15 and own / letters < 0.5:
            errs.append(f"{where}: {lang} の文字が少ない（英語のまま？）")
        if lang != "zh-TW" and HAN.search(s):
            errs.append(f"{where}: 漢字が混じっている")
        if lang != "ko" and HANGUL.search(s):
            errs.append(f"{where}: ハングルが混じっている")
        if lang == "zh-TW":
            bad = sorted({c for c in s if c in SHINJITAI})
            if bad:
                errs.append(f"{where}: 日本の新字体 {''.join(bad)}")
    else:
        if CYR.search(s) or THAI.search(s) or ARAB.search(s) or HANGUL.search(s) or HAN.search(s):
            errs.append(f"{where}: ほかの文字体系が混じっている")
        if len(s) > 80 and lang != "id":
            hits = len(EN_WORDS.findall(s))
            words = len(s.split())
            if words and hits / words > 0.12:
                errs.append(f"{where}: 英語が残っている疑い（{hits}語）")


def check(lang, strict):
    errs, missing = [], []
    base = os.path.join(ROOT, "content", "i18n", lang)
    names = load(os.path.join(SRC, "names.json"))
    for p in range(4):
        part = names[p * 500:(p + 1) * 500]
        f = os.path.join(base, f"names_{p}.json")
        if not os.path.exists(f):
            missing.append(f"names_{p}.json")
            continue
        try:
            got = load(f)
        except Exception as e:  # noqa: BLE001
            errs.append(f"names_{p}.json: JSON が読めない {e}")
            continue
        if [g.get("id") for g in got] != [n["id"] for n in part]:
            errs.append(f"names_{p}.json: id の並び・件数が元データと違う（{len(got)}件）")
        for g, n in zip(got, part):
            check_text(lang, f"{n['id']} name", g.get("name"), n["name_en"], errs) if (lang in SCRIPT or len(n["name_en"]) > 25) else (
                errs.append(f"{n['id']} name: 空欄") if not str(g.get("name", "")).strip() else
                errs.append(f"{n['id']} name: かなが混じっている") if KANA.search(g["name"]) else None)
            check_text(lang, f"{n['id']} area", g.get("area"), None, errs) if lang in SCRIPT else (
                errs.append(f"{n['id']} area: 空欄") if not str(g.get("area", "")).strip() else None)
            if lang == "zh-TW":
                for k in ("name", "area"):
                    bad = sorted({c for c in str(g.get(k, "")) if c in SHINJITAI})
                    if bad:
                        errs.append(f"{n['id']} {k}: 日本の新字体 {''.join(bad)}")
    f = os.path.join(base, "prefs.json")
    if not os.path.exists(f):
        missing.append("prefs.json")
    else:
        prefs = load(f)
        want = sorted({n["pref"] for n in names})
        if sorted(prefs) != want:
            errs.append("prefs.json: 47都道府県がそろっていない")
        for k, v in prefs.items():
            if not str(v).strip() or KANA.search(str(v)):
                errs.append(f"prefs.json {k}: 空欄かかな")
    for k in range(10):
        src = load(os.path.join(SRC, f"text_{k}.json"))
        f = os.path.join(base, f"text_{k}.json")
        if not os.path.exists(f):
            missing.append(f"text_{k}.json")
            continue
        try:
            got = load(f)
        except Exception as e:  # noqa: BLE001
            errs.append(f"text_{k}.json: JSON が読めない {e}")
            continue
        if [g.get("id") for g in got] != [s["id"] for s in src]:
            errs.append(f"text_{k}.json: id の並び・件数が元データと違う（{len(got)}件）")
        for g, s in zip(got, src):
            check_text(lang, f"{s['id']} desc", g.get("desc"), s["desc_en"], errs)
            check_text(lang, f"{s['id']} quiz", g.get("quiz"), s["quiz_en"], errs)
            d = g.get("desc") or ""
            # 漢字・ハングルの言語は英語より字数がずっと少ないので、日本語の字数と比べる
            short = len(d) < len(s["desc"]) * 0.4 if lang in ("zh-TW", "ko") else len(d) < len(s["desc_en"]) * 0.25
            if s["desc"] and short:
                errs.append(f"{s['id']} desc: 短すぎる（訳し落とし？）")
    if strict:
        errs += [f"未作成: {m}" for m in missing]
    return errs, missing


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    strict = "--strict" in sys.argv
    langs = LANGS if not args or args == ["all"] else args
    bad = 0
    for lang in langs:
        errs, missing = check(lang, strict)
        status = "OK" if not errs else f"{len(errs)} 件の問題"
        print(f"[{lang}] {status}" + (f"（未作成 {len(missing)}: {', '.join(missing)}）" if missing and not strict else ""))
        for e in errs[:60]:
            print("  " + e)
        if len(errs) > 60:
            print(f"  …ほか {len(errs) - 60} 件")
        bad += len(errs)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
