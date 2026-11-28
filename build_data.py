#!/usr/bin/env python3
"""把 data/ingredients.csv 与 data/pools.json 编译成运行时文件。

产物：
  data/ingredients.json  — Python CLI / 测试读取的规范数据
  web/data/bundle.js     — 网页直接 <script> 加载，避免 file:// 下 fetch 被拦截

用法：python scripts/build_data.py
"""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "ingredients.csv"
POOLS_PATH = ROOT / "data" / "pools.json"
BRIEFS_PATH = ROOT / "data" / "briefs.json"
JSON_PATH = ROOT / "data" / "ingredients.json"
JS_PATH = ROOT / "web" / "data" / "bundle.js"

FIELDS = [
    "id", "name", "en", "category", "region", "era", "form", "flavor",
    "texture", "color", "odd", "tags", "note", "risk",
]
FLAVOR_KEYS = ["sweet", "salty", "sour", "bitter", "umami", "spicy", "fat", "aroma"]


def split(value: str) -> list[str]:
    return [part.strip() for part in value.split("|") if part.strip()]


def load_csv() -> list[dict]:
    rows: list[dict] = []
    seen: set[str] = set()
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(
            (line for line in fh if not line.startswith("#") and not line.startswith("id,")),
            fieldnames=FIELDS,
        )
        for line_no, row in enumerate(reader, start=2):
            if not row.get("id"):
                continue
            missing = [key for key in FIELDS if row.get(key) is None]
            if missing:
                raise ValueError(f"第 {line_no} 行：缺少字段 {missing}（检查逗号分隔是否为 14 列）")
            item = {key: (row.get(key) or "").strip() for key in FIELDS}
            if item["id"] in seen:
                raise ValueError(f"第 {line_no} 行：重复 id {item['id']}")
            seen.add(item["id"])
            if not item["name"]:
                raise ValueError(f"第 {line_no} 行：name 为空")
            flavor = [int(v) for v in item["flavor"].split("|")]
            if len(flavor) != 8 or any(not 0 <= v <= 10 for v in flavor):
                raise ValueError(f"第 {line_no} 行：flavor 必须是 8 个 0-10 的整数")
            region = split(item["region"])
            tags = split(item["tags"])
            risk = split(item["risk"])
            if not region or not tags:
                raise ValueError(f"第 {line_no} 行：region / tags 不可为空")
            odd = int(item["odd"] or 0)
            if not 0 <= odd <= 5:
                raise ValueError(f"第 {line_no} 行：odd 必须在 0-5")
            rows.append({
                "id": item["id"], "name": item["name"], "en": item["en"],
                "category": item["category"], "region": region, "era": item["era"],
                "form": item["form"],
                "flavor": dict(zip(FLAVOR_KEYS, flavor)),
                "texture": item["texture"], "color": item["color"], "odd": odd,
                "tags": tags, "note": item["note"], "risk": risk,
            })
    return rows


def load_briefs(ingredients: list[dict]) -> None:
    """把一句话短说明并入食材；常见条目按 briefs.json 的 common 列表留空。"""
    doc = json.loads(BRIEFS_PATH.read_text(encoding="utf-8"))
    ids = {item["id"] for item in ingredients}
    common = set(doc.get("common", []))
    briefs = doc.get("briefs", {})
    unknown = sorted(set(briefs) - ids)
    if unknown:
        raise ValueError(f"briefs.json 引用了不存在的食材 id：{unknown}")
    unknown_common = sorted(common - ids)
    if unknown_common:
        raise ValueError(f"briefs.json 的 common 引用了不存在的食材 id：{unknown_common}")
    for item in ingredients:
        item["brief"] = "" if item["id"] in common else briefs.get(item["id"], "")
    missing = [item["name"] for item in ingredients if not item["brief"] and item["id"] not in common]
    if missing:
        raise ValueError(f"以下食材缺少短说明，也未列入 common：{missing}")


def main() -> int:
    ingredients = load_csv()
    load_briefs(ingredients)
    pools_doc = json.loads(POOLS_PATH.read_text(encoding="utf-8"))
    pools = pools_doc["pools"]
    names = {item["name"] for item in ingredients}
    pool_ids: set[str] = set()
    for pool in pools:
        if pool["id"] in pool_ids:
            raise ValueError(f"重复卡池 id: {pool['id']}")
        pool_ids.add(pool["id"])
        missing = sorted(set(pool["pool"]) - names)
        if missing:
            raise ValueError(f"卡池 {pool['id']} 引用了不存在的食材：{missing}")

    payload = {
        "meta": {
            "name": "黑暗食验室 · 全球食材与调料表",
            "version": "1.0.0",
            "updated": "2026-11-28",
            "license": "CC0-1.0",
            "count": len(ingredients),
            "note": "条目为本项目自写；风味向量为游戏化估计，不是营养或毒理数据。brief 为短说明，常见条目留空。",
        },
        "ingredients": ingredients,
    }
    # 始终写 LF：在 Windows 生成、Linux CI 重建时必须字节一致
    JSON_PATH.write_bytes((json.dumps(payload, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))

    bundle = (
        "// 由 scripts/build_data.py 生成，请勿手动编辑。\n"
        "window.DARKLAB_DATA = "
        + json.dumps(
            {"meta": payload["meta"], "ingredients": ingredients, "pools": pools},
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + ";\n"
    )
    JS_PATH.parent.mkdir(parents=True, exist_ok=True)
    JS_PATH.write_bytes(bundle.encode("utf-8"))

    categories: dict[str, int] = {}
    regions: set[str] = set()
    for item in ingredients:
        categories[item["category"]] = categories.get(item["category"], 0) + 1
        regions.update(item["region"])
    print(f"已生成 {len(ingredients)} 条食材 / {len(pools)} 个卡池 / {len(regions)} 个地域标签")
    print("分类分布：" + "，".join(f"{k} {v}" for k, v in sorted(categories.items())))
    print(f"输出：{JSON_PATH.relative_to(ROOT)}，{JS_PATH.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, KeyError) as exc:
        print(f"数据校验失败：{exc}", file=sys.stderr)
        sys.exit(1)
