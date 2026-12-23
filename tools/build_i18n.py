#!/usr/bin/env python3
"""観光地データの訳（content/i18n/<lang>/）から、ゲームが読む data/i18n/<lang>.json を作る。

使い方: python3 tools/build_i18n.py [<lang> ...]   （省略すると、訳のある言語すべて）
形式: {"p": {都道府県名: 訳}, "s": {id: [名前, 所在地, 解説, クイズ]}}
訳の無い項目は空文字にする（ゲームは英語で出す）。
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "content", "i18n")
OUT = os.path.join(ROOT, "data", "i18n")
LANGS = ["es", "pt", "de", "fr", "it", "ko", "zh-TW", "id", "ru", "vi", "tr", "th", "ar"]


def read(path):
    return json.load(open(path, encoding="utf-8")) if os.path.exists(path) else None


def build(lang):
    base = os.path.join(SRC, lang)
    if not os.path.isdir(base):
        return None
    spots = {}
    for p in range(4):
        for e in read(os.path.join(base, f"names_{p}.json")) or []:
            spots.setdefault(e["id"], ["", "", "", ""])
            spots[e["id"]][0] = (e.get("name") or "").strip()
            spots[e["id"]][1] = (e.get("area") or "").strip()
    for k in range(10):
        for e in read(os.path.join(base, f"text_{k}.json")) or []:
            spots.setdefault(e["id"], ["", "", "", ""])
            spots[e["id"]][2] = (e.get("desc") or "").strip()
            spots[e["id"]][3] = (e.get("quiz") or "").strip()
    out = {"p": read(os.path.join(base, "prefs.json")) or {}, "s": spots}
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{lang}.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    full = sum(1 for v in spots.values() if all(v))
    return len(spots), full


def main():
    langs = sys.argv[1:] or LANGS
    for lang in langs:
        r = build(lang)
        print(f"{lang}: " + ("訳なし" if r is None else f"{r[0]} 件（全項目そろい {r[1]} 件）"))


if __name__ == "__main__":
    main()
