"""命令行入口：python -m darklab <command> [options]"""
from __future__ import annotations

import argparse
import json
import random
import sys

from . import ai, engine, generator

RADAR_LABELS = ("冲突", "质地", "视觉", "认知", "工艺")


def _bar(value: int, width: int = 18) -> str:
    filled = int(value / 100 * width)
    return "█" * filled + "·" * (width - filled)


def print_report(report: dict, seed: int, use_ai: bool) -> None:
    print(f"【{report['name'] or '自由炼成'}】{report['tier']}级 · 黑暗度 {report['score']}/100")
    print("材料：" + "、".join(report["items"]))
    print("雷达：" + "  ".join(f"{label} {report['parts'][i]:3d}" for i, label in enumerate(RADAR_LABELS)))
    print("      " + "  ".join(_bar(v, 8) for v in report["parts"]))
    print(f"跨越地域：{'、'.join(report['regions']) or '未知'}（{len(report['regions'])} 个）")
    print(f"时代层次：{'、'.join(report['eras']) or '未知'}（{len(report['eras'])} 个）")
    if report.get("failure_point"):
        print("失控点：" + report["failure_point"])
    if report.get("culprit"):
        print(f"罪魁祸首：{report['culprit']}——{report['culprit_note']}")
        print("洗白方案：" + report["wash"])
    if report["flags"]:
        print("安全提示：" + " / ".join(report["flags"]))
    print("分享码：" + report["share_code"])
    if use_ai:
        print("旁观者：")
        for key in ai.PERSONAS:
            item = engine.by_name(report["items"][0]) if report["items"] else None
            print(f"  · {ai.PERSONAS[key]['name']}：{ai.comment(key, report['items'][0] if report['items'] else '空气', item, seed, True)}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="darklab", description="黑暗食验室 · 生成式风味沙盒命令行版")
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--seed", type=int, default=None, help="随机种子；同种子可复现同一盒")
    common.add_argument("--ai", action="store_true", help="调用本地 Ollama 生成吐槽（失败自动回退离线文案）")
    common.add_argument("--json", action="store_true", help="输出 JSON 便于脚本处理")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("pools", parents=[common], help="列出所有卡池")

    ing = sub.add_parser("ingredients", parents=[common], help="检索食材与调料")
    ing.add_argument("--search", default="", help="关键词：名字 / 英文名 / 标签 / 地域")
    ing.add_argument("--category", default="", help="分类，如 香料、发酵腌渍")
    ing.add_argument("--region", default="", help="地域标签，如 西非、安第斯")
    ing.add_argument("--era", default="", help="时代：史前 / 古代 / 中古 / 近代 / 现代 / 未来")
    ing.add_argument("--limit", type=int, default=30)

    blind = sub.add_parser("blind", parents=[common], help="从卡池摇一个盲盒")
    blind.add_argument("--pool", default="qing", help="卡池 id，见 pools 命令")

    brew = sub.add_parser("brew", parents=[common], help="自由炼成：任意加食材")
    brew.add_argument("names", nargs="*", help="食材名，可写任意多个")

    reverse = sub.add_parser("reverse", parents=[common], help="案件逆转：从描述反推配方")
    reverse.add_argument("text", help="对诡异成品的描述")

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    seed = args.seed if args.seed is not None else random.randint(1000, 9999)

    try:
        if args.command == "pools":
            data = [{"id": p["id"], "name": p["name"], "era": p["era"],
                     "desc": p["desc"], "count": len(p["pool"])} for p in engine.pools()]
            if args.json:
                print(json.dumps(data, ensure_ascii=False, indent=2))
            else:
                for p in data:
                    print(f"{p['id']:<12} {p['name']}（{p['era']}）· {p['count']} 种材料")
                    print(f"             {p['desc']}")
            return 0

        if args.command == "ingredients":
            q = args.search.lower()
            result = [i for i in engine.ingredients()
                      if (not q or q in " ".join([i["name"], i["en"], i["note"]] + i["tags"] + i["region"]).lower())
                      and (not args.category or i["category"] == args.category)
                      and (not args.region or args.region in i["region"])
                      and (not args.era or i["era"] == args.era)]
            if args.json:
                print(json.dumps(result[:args.limit], ensure_ascii=False, indent=2))
            else:
                print(f"命中 {len(result)} 条，显示前 {min(args.limit, len(result))} 条：")
                for i in result[:args.limit]:
                    risk = " ⚠ " + "/".join(i["risk"]) if i["risk"] else ""
                    print(f"  {i['name']}｜{i['category']}｜{'/'.join(i['region'])}｜{i['era']}{risk}")
            return 0

        if args.command == "blind":
            report = generator.blind(args.pool, seed)
        elif args.command == "brew":
            report = generator.brew(args.names, seed)
        else:
            report = generator.reverse_case(args.text, seed)

        if args.json:
            print(json.dumps(report, ensure_ascii=False, indent=2))
        else:
            print_report(report, seed, args.ai)
        return 0
    except ValueError as exc:
        print(f"错误：{exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
