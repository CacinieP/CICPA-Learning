export const subjects = {
  accounting: { name: "会计", mark: "会", topics: "确认计量 · 分录 · 报表", folder: "Accounting" },
  audit: { name: "审计", mark: "审", topics: "认定 · 审计证据 · 审计意见", folder: "Auditing" },
  tax: { name: "税法", mark: "税", topics: "增值税 · 所得税 · 税会差异", folder: "Tax" },
  law: { name: "经济法", mark: "法", topics: "代理 · 物权 · 合同", folder: "Law" },
  finance: { name: "财务成本管理", mark: "财", topics: "现金流 · 资本成本 · 本量利", folder: "Financial Management" },
  strategy: { name: "公司战略与风险管理", mark: "策", topics: "战略选择 · 治理 · 风险应对", folder: "Corporate Strategy" },
};

export const types = { single: "单选题", multiple: "多选题", written: "主观题" };
const typeOrder = Object.keys(types);
const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const textList = (value, length) => Array.isArray(value) && value.length >= length && value.every(hasText);

export function validateBank(bank) {
  if (!Array.isArray(bank) || bank.length === 0) throw new Error("题库必须是非空的 JSON 数组。");
  const ids = new Set();

  bank.forEach((question, index) => {
    function require(valid, message) {
      if (!valid) throw new Error(`第 ${index + 1} 题（${question?.id || "无 ID"}）${message}`);
    }

    require(typeof question?.id === "string" && /^[a-z0-9][a-z0-9-]*$/.test(question.id), "需要小写字母、数字或连字符组成的 ID。");
    require(!ids.has(question.id), "的 ID 与另一题重复。");
    ids.add(question.id);
    require(Object.hasOwn(subjects, question.subject) && Object.hasOwn(types, question.type), "的科目或题型无效。");
    require([question.prompt, question.chapter, question.explanation].every(hasText), "缺少题干、章节或解析。");
    require(
      hasText(question.source) && /^(docs\/2027\/|(?:2026-)?CICPA-)[^?#\\]+\.md$/.test(question.source)
        && question.source.split("/").every((segment) => segment && segment !== "." && segment !== ".."),
      "需要填写仓库内的 Markdown 资料路径。",
    );

    if (question.type === "written") {
      require(textList(question.points, 1), "需要至少一个主观题参考要点。");
      return;
    }

    require(textList(question.options, 2) && question.options.length <= 8, "需要 2 至 8 个选项。");
    const answer = question.answer;
    require(
      Array.isArray(answer) && (question.type === "single" ? answer.length === 1 : answer.length >= 2)
        && new Set(answer).size === answer.length
        && answer.every((choice) => Number.isInteger(choice) && choice >= 0 && choice < question.options.length),
      "的参考答案需由有效且不重复的选项下标组成。",
    );
  });

  return bank;
}

export function chooseQuestions(pool, count = pool.length, random = Math.random) {
  function shuffle(items) {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return shuffled;
  }

  const groups = shuffle(Object.keys(subjects))
    .map((subject) => shuffle(pool.filter((question) => question.subject === subject)));
  const selected = [];
  while (selected.length < Math.min(count, pool.length)) {
    for (const group of groups) {
      if (group.length && selected.length < count) selected.push(group.pop());
    }
  }

  return selected.sort((first, second) => typeOrder.indexOf(first.type) - typeOrder.indexOf(second.type));
}

export function answered(question, response) {
  return question.type === "written" ? hasText(response) : Array.isArray(response) && response.length > 0;
}

export function grade(question, response) {
  if (!answered(question, response)) return "blank";
  if (question.type === "written") return "written";
  return response.length === question.answer.length
    && question.answer.every((choice) => response.includes(choice)) ? "correct" : "incorrect";
}

export function summarize(paper) {
  const result = { correct: 0, objective: 0, written: 0, writtenAnswered: 0 };
  for (const question of paper.questions) {
    const status = grade(question, paper.answers[question.id]);
    if (question.type === "written") {
      result.written++;
      if (status === "written") result.writtenAnswered++;
    } else {
      result.objective++;
      if (status === "correct") result.correct++;
    }
  }
  return result;
}
