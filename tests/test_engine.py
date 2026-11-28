import json
from pathlib import Path

import pytest

from darklab import ai, engine, generator

ROOT = Path(__file__).resolve().parent.parent


def test_dataset_scale_and_integrity():
    items = engine.ingredients()
    assert len(items) >= 250
    assert len({i["id"] for i in items}) == len(items)
    assert len({i["name"] for i in items}) == len(items)
    for item in items:
        assert item["region"] and item["tags"]
        assert len(item["flavor"]) == 8
        assert all(0 <= v <= 10 for v in item["flavor"].values())
        assert 0 <= item["odd"] <= 5
    categories = {i["category"] for i in items}
    assert len(categories) >= 12
    regions = {reg for i in items for reg in i["region"]}
    assert len(regions) >= 18
    assert any(i["era"] == "史前" for i in items)
    assert any(i["era"] == "未来" for i in items)


def test_all_pools_reference_real_ingredients():
    names = {i["name"] for i in engine.ingredients()}
    for pool in engine.pools():
        assert pool["pool"]
        assert set(pool["pool"]) <= names


def test_generated_artifacts_exist_and_match():
    data = json.loads((ROOT / "data" / "ingredients.json").read_text(encoding="utf-8"))
    assert data["meta"]["count"] == len(engine.ingredients())
    bundle = (ROOT / "web" / "data" / "bundle.js").read_text(encoding="utf-8")
    assert "window.DARKLAB_DATA" in bundle
    assert str(data["meta"]["count"]) in bundle


def test_calc_is_deterministic_and_bounded():
    items = [engine.by_name("米饭"), engine.by_name("苹果")]
    a = engine.calc(items, 42)
    b = engine.calc(items, 42)
    assert a == b
    assert 8 <= a["score"] <= 96
    assert all(4 <= p <= 100 for p in a["parts"])
    assert engine.calc([], 42)["score"] == 8
    assert engine.calc(items, 1)["parts"] != a["parts"]


def test_safety_flags():
    risky = [engine.by_name("河豚肝"), engine.by_name("虾酱")]
    verdict = engine.calc(risky, 7)
    assert verdict["blocked"] is True
    assert any("不可食用" in f for f in verdict["flags"])
    assert any("甲壳" in f for f in verdict["flags"])


def test_share_code_reproducibility():
    items = [engine.by_name("豆腐"), engine.by_name("味噌")]
    assert engine.share_code(items, "qing", 42) == engine.share_code(items, "qing", 42)
    assert engine.share_code(items, "qing", 42) != engine.share_code(items, "qing", 43)


def test_blind_is_reproducible():
    a = generator.blind("rome", 1234)
    b = generator.blind("rome", 1234)
    assert a == b
    assert a["name"] and a["share_code"] and a["items"]
    with pytest.raises(ValueError):
        generator.blind("no-such-pool", 1)


def test_brew_and_culprit():
    report = generator.brew(["米饭", "盐"], 5)
    assert report["culprit"] in ("米饭", "盐")
    assert report["score"] < generator.brew(["米饭", "盐", "纳豆", "蓝纹奶酪", "时间胡椒"], 5)["score"]
    with pytest.raises(ValueError):
        generator.brew(["不存在的食材"], 5)


def test_reverse_finds_cross_cultural_clues():
    found = engine.reverse("西非发酵虾酱配苔麸和埃塞俄比亚香料")
    names = {i["name"] for i in found}
    assert "虾酱" in names
    assert "苔麸" in names
    assert generator.reverse_case("完全无法理解的味道", 9)["items"]


def test_offline_personas_are_distinct_and_deterministic():
    item = engine.by_name("香菜")
    line = ai.offline_comment("yuan", "香菜", item, 12)
    assert line == ai.offline_comment("yuan", "香菜", item, 12)
    assert line in ai.PERSONAS["yuan"]["lines"] + list(ai.PERSONAS["yuan"]["hits"].values())
    assert set(ai.PERSONAS) == {"yuan", "beeton", "cat", "alien", "blogger"}
