"""AI 表达层：默认离线模板，可选本地 Ollama（qwen3:8b）。

事实永远由 engine.py 计算；本模块只生成吐槽文案。联网失败自动回退离线模板。
网页版完整角色语料见 web/js/personas.js，两边角色 key 与人格保持一致。
"""
from __future__ import annotations

import json
import urllib.request

from .engine import hash_string

OLLAMA_URL = "http://127.0.0.1:11434/api/generate"
MODEL = "qwen3:8b"

PERSONAS = {
    "yuan": {
        "name": "清代食客 · 随园",
        "voice": "清代文人食客，文言夹白话，考据口吻，讲究清鲜雅正。",
        "lines": ["查《随园食单》，无此法。然奇思亦可备一格。", "味太杂矣。删去三物，或可成菜。",
                  "甜咸并下，非调剂之道，惜哉。", "此菜若成书，当列在「可疑」一门。"],
        "hits": {"发酵": "酱料本为提味，今反成主味，本末倒置。", "香料": "香料多则夺真味，古法只用一二味足矣。",
                 "酒": "以酒入菜尚可，酒气未散则失之粗。", "异星": "古籍未载，无法考据，姑且记之。"},
    },
    "beeton": {
        "name": "维多利亚主妇 · 贝顿",
        "voice": "十九世纪英国家政手册口吻，礼貌克制，讲究精确用量与体面。",
        "lines": ["糖与盐同下，实在不合家政之道。", "请用小碗盛上，并预备一句得体的解释。",
                  "菜谱应当精确，此锅却毫无章法。", "星期日晚餐若以此开场，管家恐怕要辞职。"],
        "hits": {"调味": "盐量须以汤匙计，不可凭手感，此乃家政第一戒。",
                 "甜": "甜品宜在最后一道呈现，置于主菜之前大不妥。",
                 "酒": "以酒入菜，须先煮去酒精，此乃基本礼节。"},
    },
    "cat": {
        "name": "实验室的猫",
        "voice": "猫的视角，短句与括号动作描写，好奇又嫌弃。",
        "lines": ["（嗅了嗅，耳朵向后）", "这气味让我重新考虑了一下饭盆的位置。",
                  "（跳上桌，又跳下去）", "如果你真要吃，我尊重你。但我会离开。"],
        "hits": {"香菜": "（打了个喷嚏）这个绿东西味道太大了。", "发酵": "（闻了很久）每层味道都奇怪。",
                 "鱼类": "（爪子伸了一下，又缩回去）鱼呢？哦，在这里面。", "异星": "（毛全部竖起来）这个不是食物。"},
    },
    "alien": {
        "name": "外星评委",
        "voice": "外星评委第三人称报告体，数据化、冷静。",
        "lines": ["检测到强烈矛盾信号：愉悦与惊恐同时触发。", "该碳基混合物在我的味觉图谱中无对应条目。",
                  "建议列入星际文化交流的负面案例。", "记录完毕。评委会建议不予打分。"],
        "hits": {"发酵": "检测到活的微生物代谢产物，样本状态标记为持续变化。",
                 "辣味": "检测到防御性化合物。该文明是否普遍自残式进食？",
                 "异星": "检测到同源物质。评委请求暂停本次评审。"},
    },
    "blogger": {
        "name": "美食区博主",
        "voice": "中文美食区博主，夸张口语，节奏快，爱造梗。",
        "lines": ["家人们，这一锅我先不定义它是菜。", "先别划走，这口下去我人有点懵。",
                  "不是黑暗料理，是料理对黑暗进行了反向采访。", "这个组合我给三分：一分给勇气，两分给收拾厨房的人。"],
        "hits": {"香菜": "香菜党与反香菜党在这口锅里正式开战。", "发酵": "这个味道有故事，故事的名字叫别开盖。",
                 "甜": "甜味先冲进来，咸味在后面追，场面一度失控。", "异星": "这个不属于任何菜系，属于文明实验事故。"},
    },
}


def offline_comment(key: str, name: str, item: dict | None, seed: int) -> str:
    persona = PERSONAS.get(key, PERSONAS["yuan"])
    hay = " ".join([name or ""] + (item or {}).get("tags", []) + (item or {}).get("risk", []))
    hits = [line for word, line in persona["hits"].items() if word in hay or word in (name or "")]
    pool = hits or persona["lines"]
    return pool[hash_string(f"{name}|{key}|{seed}") % len(pool)]


def ollama_comment(key: str, name: str, item: dict | None) -> str | None:
    """尝试调用本地 Ollama；任何失败返回 None，由调用方回退。"""
    persona = PERSONAS.get(key, PERSONAS["yuan"])
    facts = "、".join([name] + (item or {}).get("tags", []) + (item or {}).get("region", []))
    body = json.dumps({
        "model": MODEL,
        "system": persona["voice"] + "只输出一句中文吐槽，不超过50字，不要解释，不要markdown。",
        "prompt": f"料理台上刚加入：{facts}。以{persona['name']}的身份评论这一手。",
        "stream": False,
        "options": {"temperature": 0.9, "num_predict": 80},
    }).encode("utf-8")
    request = urllib.request.Request(OLLAMA_URL, data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=7) as response:
            data = json.loads(response.read().decode("utf-8"))
        text = str(data.get("response", "")).strip().replace("\r", " ").replace("\n", " ")
        return text if 0 < len(text) <= 160 else None
    except Exception:
        return None


def comment(key: str, name: str, item: dict | None, seed: int, use_ai: bool = False) -> str:
    if use_ai:
        generated = ollama_comment(key, name, item)
        if generated:
            return generated
    return offline_comment(key, name, item, seed)
