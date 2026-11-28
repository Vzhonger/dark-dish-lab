# 黑暗食验室 · The Dark Dish Lab

> 生成式风味沙盒 + 叙事盲盒。把古今中外的食材扔进一个锅，看规则引擎如何解释这场"事故"。
> **315 种食材与调料、8 个时代卡池、5 位性格各异的旁观者。**

用户不需要写 prompt、不需要懂菜谱、不需要联网：点选食材即可，AI 只在需要时递上一句吐槽。
网页版与命令行版共用同一套规则引擎，**同种子可复现同一盒**。

## 玩法

| 模式 | 你做什么 | 系统给你什么 |
|---|---|---|
| 卡池盲盒 | 选时代卡池 → 摇一摇 | 菜名 → 食材清单 → **做法步骤** → **视觉/味觉/嗅觉档案** → 失控点与安全提示 → 黑暗度与五维雷达 → 报告下方五人旁白 → 分享码 |
| 自由炼成 | 不限个数地加食材/调料 | 实时风味漂移与色泽；封盒后自动生成感官档案、鉴定结论，五位评审同时开麦（弹幕式依次浮现，可重播） |
| 案件逆转 | 描述吃到的诡异成品 | 反推配方骨架、罪魁祸首、失控步骤、感官档案与洗白方案 |

旁观者分别是：清代食客·随园（文言考据）、维多利亚主妇·贝顿（克制礼貌）、实验室的猫（短句动作）、外星评委（报告体）、美食区博主（夸张口语）。
卡池盲盒在他们之外保持一份干净的档案；自由炼成则在封盒后由五人自动吐槽，不需要玩家逐个点按钮。
食材库里不常见的材料会在名字后附一句轻松的风味/气味/功能短说明；常见中式食材与调料留空。

## 快速开始

### 网页版（零安装）

直接用浏览器打开 `web/index.html`。纯静态、无需构建、无需联网。也可以把 `web/` 目录部署到 GitHub Pages。

### 命令行版（Python 3.10+，仅标准库）

```bash
python -m darklab pools
python -m darklab blind --pool rome --seed 42
python -m darklab brew 豆腐 纳豆 蓝纹奶酪 时间胡椒 --seed 7
python -m darklab reverse "西非发酵虾酱配苔麸，甜得像蛋糕" --seed 7
python -m darklab ingredients --region 安第斯 --limit 20
```

加 `--json` 输出结构化结果，加 `--ai` 调用本地 Ollama 生成吐槽。

### 本地 AI（可选，免费）

```bash
ollama pull qwen3:8b
```

开启方式：网页版点"本地 AI：开启"（仅在本地文件或 localhost 下可用）；命令行加 `--ai`。
未安装 Ollama、模型不存在或请求超时时，自动回退到离线文案，**核心玩法不受影响**。
默认不接任何云端 API，你输入的食材不会离开本机。

## 数据与许可

| 内容 | 许可 | 说明 |
|---|---|---|
| 代码 | MIT | 见 `LICENSE` |
| `data/ingredients.csv` / `data/pools.json` / `data/briefs.json` 及生成物 | CC0 1.0 | 本项目自写，可自由复用 |
| 时代气质参考 | 公有领域常识 | 未复制任何食谱原文，见 `SOURCES.md` |

**没有使用 RecipeNLG。** 该数据集仅限非商业研究教育用途，不能随本项目再分发。
同样排除 Recipe1M、RecipeDB、FlavorDB、FooDB 以及许可不明的抓取语料。
详见 [`SOURCES.md`](SOURCES.md)。

食材条目跨越 23 个地域标签（东亚、西非、安第斯、波利尼西亚、北极圈风格食材等）、6 个时代标签，
包含香料、发酵品、药食同源材料、昆虫蛋白与 4 种明确标注"不可食用"的虚构异星食材。
每条都带风味向量、质地、色泽、文化注释与风险标记（过敏、酒精、需熟制、不可食用）。
风险标记是**娱乐性提示，不是食品安全建议**。

## 目录结构

```text
dark-dish-lab/
├── data/                # ingredients.csv / pools.json / briefs.json（CC0）与生成脚本
├── web/                 # 纯静态网页版，可直接 GitHub Pages
│   ├── index.html
│   ├── css/
│   ├── js/              # engine / personas / ai / app
│   └── data/bundle.js   # 由脚本生成，避免 file:// 下 fetch 限制
├── darklab/             # Python 包：engine / generator / ai / cli
├── scripts/build_data.py
├── tests/
└── docs/                # 设计快照与角色设定
```

## 修改食材库

1. 编辑 `data/ingredients.csv`（一行一味，字段说明见文件头部）。
2. 非常见食材在 `data/briefs.json` 里补一句短说明；常见中式食材与调料写进 `common` 列表即可留空。
3. `python scripts/build_data.py` 重新生成 JSON 与网页 bundle，脚本会校验重复 id、风味范围、短说明覆盖与卡池引用。
4. `python -m pytest` 跑测试。

卡池在 `data/pools.json`，菜名词素与来源说明也在那里。感官描述与做法步骤由 `web/js/engine.js` 按固定种子生成，不需要手写文案。

## 上传到 GitHub

```bash
cd dark-dish-lab
git init
git add .
git commit -m "Initial release: 黑暗食验室"
git remote add origin https://github.com/<你的用户名>/dark-dish-lab.git
git branch -M main
git push -u origin main
```

在仓库 Settings → Pages → Source 选 `main` 分支的 `/web` 目录，即可得到公开演示页。
HTTPS 页面不能直接请求本机 Ollama，公开演示默认走离线文案，这是预期行为。

## 免责声明

本项目是娱乐与写作玩具。黑暗度、风味向量、洗白建议都是规则模拟，不构成营养学、毒理学或烹饪建议。
请勿真的混合未知食材食用；对过敏、酒精、生食、保护动物与虚构食材的标记请认真对待。

## 状态

- [x] 全球食材库与卡池
- [x] 三模式规则引擎（网页 + CLI）
- [x] 五角色旁观者：盲盒五人旁白 + 封盒后自动弹幕（可重播）
- [x] 菜谱步骤与视觉/味觉/嗅觉档案（同种子可复现）
- [x] 食材一句话短说明（常见条目留空）
- [x] 深夜霓虹实验室视觉风格
- [x] 本地 Ollama 可选接入与离线兜底
- [ ] 图鉴收集与社区盲评投票
- [ ] 开放食谱卡池（Wikibooks / 公版书，分层许可）
