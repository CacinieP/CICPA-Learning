# 2027 注会模拟练习

## 运行

在本仓库根目录运行以下命令，浏览器打开 [练习页面](http://127.0.0.1:3000/practice/)。

```bash
python3 -m http.server 3000 --bind 127.0.0.1
```

需要 Python 3 和现代浏览器，无需安装前端依赖。启动目录应是仓库根目录，页面的章节链接依赖于原有资料路径。端口已被使用时，改用空闲端口，并在浏览器地址中同步修改。

## 做题与复盘

- **练习首页**支持按科目和题型组卷。六科混合抽题时，先轮流从各有题目的科目抽取，再按题型排卷。
- **限时模拟**按选定时长倒计时，到时自动交卷。刷新后可从练习首页继续答题，倒计时仍按起始时间计算。
- **练习报告**统计客观题答对数。多选需要全选正确才记为答对。主观题交卷后对照参考要点自行核对。
- **错题本**收录答错或留空的客观题。再次答对后，该题移出错题本。**练习记录**保留每份试卷的作答和结果。
- 练习草稿和记录保存在当前浏览器的站点存储中。使用相同地址和端口可继续，换浏览器、换端口或清除站点数据会失去访问前一份记录的能力。

初始题库有 36 道原创题，适合章节测试和限时小卷。全科整卷训练可按当年大纲补充主观题、客观题和题量。程序的客观题正确率用于个人复习，计分以同一题一票统计。

## 增加题目

在 [questions.json](questions.json) 的数组内增加题目。以下示例的答案下标从 `0` 起算，`0` 对应选项 A。修改后刷新页面即可使用新增题目。

```json
{
  "id": "accounting-07",
  "subject": "accounting",
  "chapter": "存货",
  "source": "2026-CICPA-Accounting/02-存货/README.md",
  "type": "single",
  "prompt": "存货成本为 50 万元，可变现净值为 46 万元，此前未计提跌价准备。期末应计提多少万元？",
  "options": ["0", "4", "46", "50"],
  "answer": [1],
  "explanation": "按成本与可变现净值孰低计量，跌价准备为 50 − 46 = 4 万元。"
}
```

| 字段 | 内容 |
| --- | --- |
| `id` | 唯一且稳定的题目编号，由小写字母、数字和连字符组成。修改题意或正确答案时使用新编号，以保留历史作答的含义。 |
| `subject` | 会计 `accounting`、审计 `audit`、税法 `tax`、经济法 `law`、财管 `finance`、战略 `strategy`。 |
| `type` | `single` 填写一个答案下标，`multiple` 填写至少两个不同下标，`written` 填写字符串数组 `points`（参考要点），无需 `options` 或 `answer`。 |
| `chapter` / `source` | 章节名称和对应的仓库 Markdown 路径，路径相对于仓库根目录。 |
| `explanation` | 解题步骤、适用条件与常见失误，可附在题库同一个字段中。 |

新增税法或法规题时，在题干或解析写明依据、适用期间、假设与考试口径。资料入库方式见 [备考手册](../docs/2027/README.md#怎么补学习材料)。

如已安装 Node.js，可在仓库根目录检查题库结构：

```bash
node --input-type=module -e 'import { readFileSync } from "node:fs"; import { validateBank } from "./practice/quiz.mjs"; console.log(validateBank(JSON.parse(readFileSync("practice/questions.json", "utf8"))).length + " 题校验通过");'
```
