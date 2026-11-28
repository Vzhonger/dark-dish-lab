"""规则引擎：所有事实（分数、命中、安全标记）在这里计算，AI 不参与事实判定。

算法与 web/js/engine.js 保持一致；修改时两边同步。
"""
from __future__ import annotations

import json
from pathlib import Path

FLAVOR_KEYS = ("sweet", "salty", "sour", "bitter", "umami", "spicy", "fat", "aroma")
DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "ingredients.json"
POOLS_PATH = Path(__file__).resolve().parent.parent / "data" / "pools.json"


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def ingredients() -> list[dict]:
    return load_json(DATA_PATH)["ingredients"]


def pools() -> list[dict]:
    return load_json(POOLS_PATH)["pools"]


def by_name(name: str) -> dict | None:
    return next((i for i in ingredients() if i["name"] == name), None)


def rng(seed: int):
    x = (int(seed) or 1) & 0xFFFFFFFF

    def next_value() -> float:
        nonlocal x
        x = (x * 1664525 + 1013904223) & 0xFFFFFFFF
        return x / 4294967296

    return next_value


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def hash_string(text: str) -> int:
    h = 2166136261
    for ch in text:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def calc(items: list[dict], seed: int) -> dict:
    """计算黑暗度、五维雷达与风险标记。"""
    if not items:
        return {"score": 8, "parts": [4] * 5, "dims": [0] * 8, "regions": [],
                "eras": [], "flags": [], "blocked": False, "textures": 0, "colors": 0}
    n = len(items)
    r = rng(seed + n * 7)
    dims = [sum(item["flavor"].get(k, 0) for item in items) / n for k in FLAVOR_KEYS]
    spread = max(dims) - min(dims)
    clash = clamp(
        spread * 2.2
        + (8 if dims[0] > 6 and dims[1] > 6 else 0)
        + (6 if dims[3] > 5 and dims[0] > 6 else 0)
        + (5 if dims[5] > 6 and dims[0] > 6 else 0), 0, 32)
    textures = len({i["texture"] for i in items})
    texture = clamp(textures * 6.5, 0, 26)
    colors = {i["color"] for i in items}
    has = lambda c: c in colors
    visual = clamp(len(colors) * 4.5
                   + (8 if has("红") and has("绿") else 0)
                   + (7 if has("紫") and has("褐") else 0)
                   + (5 if has("黑") and has("白") else 0), 0, 26)
    regions = sorted({reg for i in items for reg in i["region"]})
    eras = sorted({i["era"] for i in items})
    odd_avg = sum(i["odd"] for i in items) / n
    expect = clamp(8 + r() * 12 + len(regions) * 2.4 + len(eras) * 1.8 + odd_avg * 1.6, 0, 30)
    tech = clamp(14 if n > 8 else 10 if n > 5 else 6 if n > 3 else 2, 0, 14)
    raw = clash + texture + visual + expect + tech
    score = int(clamp(round(raw * 0.72), 8, 96))
    parts = [int(clamp(round(v / 32 * 100), 4, 100)) for v in (clash, texture, visual, expect, tech)]
    flags = sorted({flag for i in items for flag in i["risk"]})
    return {
        "score": score, "parts": parts, "dims": [round(v, 2) for v in dims],
        "regions": regions, "eras": eras, "flags": flags,
        "blocked": any("不可食用" in f for f in flags),
        "textures": textures, "colors": len(colors),
    }


def tier(score: int) -> str:
    if score >= 85:
        return "传说"
    if score >= 68:
        return "地狱"
    if score >= 48:
        return "中暗"
    if score >= 28:
        return "微暗"
    return "温和"


def name_dish(items: list[dict], pool: dict, seed: int) -> str:
    r = rng(seed + len(items) * 13)
    pick = lambda a: a[int(r() * len(a))]
    main = items[0]["name"] if items else "空气"
    second = items[1]["name"] if len(items) > 1 else "未知"
    return pick(pool["pre"]) + second + pick(pool["mid"]) + main + pick(pool["suf"])


def share_code(items: list[dict], pool_id: str, seed: int) -> str:
    key = f"{pool_id}|{seed}|" + "|".join(i["name"] for i in items)
    suffix = format(hash_string(key), "x")[:6].upper()
    return f"DDL1-{(pool_id or 'lab')[:1].upper()}-{seed}-{suffix}"


def reverse(text: str) -> list[dict]:
    """案件逆转：按名字 / 英文名 / 标签 / 地域 / 时代给候选食材打分。"""
    t = (text or "").lower()
    if not t.strip():
        return []
    scored = []
    for item in ingredients():
        s = 0.0
        if item["name"].lower() in t:
            s += 4
        if item["en"] and item["en"].lower() in t:
            s += 3
        for tag in item["tags"]:
            if len(tag) > 1 and tag.lower() in t:
                s += 1
        for reg in item["region"]:
            if reg.lower() in t:
                s += 0.6
        if item["era"] and item["era"].lower() in t:
            s += 0.4
        if s > 0:
            scored.append((s, item))
    scored.sort(key=lambda x: -x[0])
    return [item for _, item in scored[:8]]


def culprit_of(items: list[dict]) -> dict | None:
    if not items:
        return None

    def weight(item: dict) -> float:
        base = item["odd"] * 2 + sum(abs(v - 3) for v in item["flavor"].values())
        return base + (20 if any("不可食用" in f for f in item["risk"]) else 0)

    return max(items, key=weight)
