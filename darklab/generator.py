"""三种玩法的编排层：卡池盲盒 / 自由炼成 / 案件逆转。"""
from __future__ import annotations

from . import engine


def _report(items, seed, pool_id="lab", pool=None):
    verdict = engine.calc(items, seed)
    culprit = engine.culprit_of(items)
    filler = "鸡蛋" if culprit and culprit["category"] == "主食" else "米饭"
    return {
        "items": [i["name"] for i in items],
        "score": verdict["score"],
        "tier": engine.tier(verdict["score"]),
        "parts": verdict["parts"],
        "regions": verdict["regions"],
        "eras": verdict["eras"],
        "flags": verdict["flags"],
        "blocked": verdict["blocked"],
        "culprit": culprit["name"] if culprit else None,
        "culprit_note": culprit["note"] if culprit else None,
        "wash": f"去掉{culprit['name']}，补一份{filler}与少量盐" if culprit else "先加几样食材",
        "share_code": engine.share_code(items, pool_id, seed),
        "name": engine.name_dish(items, pool, seed) if pool else None,
    }


def blind(pool_id: str, seed: int) -> dict:
    pool = next((p for p in engine.pools() if p["id"] == pool_id), None)
    if pool is None:
        raise ValueError(f"未知卡池：{pool_id}；可用：" + "、".join(p["id"] for p in engine.pools()))
    r = engine.rng(seed)
    count = 3 + int(r() * 4)
    items = []
    for _ in range(count):
        item = engine.by_name(pool["pool"][int(r() * len(pool["pool"]))])
        if item:
            items.append(item)
    report = _report(items, seed, pool["id"], pool)
    report["failure_point"] = (
        f"第 4 步，你同时加入了{items[3]['name']}和{items[4]['name']}。"
        if len(items) > 4 else
        f"第 2 步，{items[1]['name'] if len(items) > 1 else '空气'}与{items[0]['name']}的世界观发生了碰撞。"
    )
    return report


def brew(names: list[str], seed: int) -> dict:
    items = [engine.by_name(n) for n in names]
    missing = [n for n, i in zip(names, items) if i is None]
    if missing:
        raise ValueError("未知食材：" + "、".join(missing) + "。可用 ingredients --search 查询。")
    return _report(items, seed)


def reverse_case(text: str, seed: int) -> dict:
    items = engine.reverse(text)
    if not items:
        items = [engine.by_name(n) for n in ("番茄", "纳豆", "辣椒")]
    report = _report(items, seed + 9)
    report["failure_point"] = f"第 2 步。在加入{report['culprit']}之前，这道菜还有救。"
    return report
