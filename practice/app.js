import { answered, chooseQuestions, grade, subjects, summarize, types, validateBank } from "./quiz.mjs";

const storageKey = "cicpa-practice-2027-v1";
const main = document.querySelector("main");
const dialog = document.querySelector("#confirm-dialog");
const timerFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Shanghai" });
const labels = { home: "练习首页", wrong: "错题本", history: "练习记录", materials: "学习资料", quiz: "正在作答", result: "练习报告" };
const letter = (index) => String.fromCharCode(65 + index);
const html = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
const repoLink = (path) => "../" + path.split("/").map(encodeURIComponent).join("/");
const config = { subject: "all", mode: "practice", type: "all", count: "12", minutes: 15 };
let bank = [];
let view = "home";
let selectedRecord;
let confirmAction;
let state = readState();

function readState() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored && Array.isArray(stored.history) && stored.missed) return stored;
  } catch {
    document.querySelector("#storage-warning").hidden = false;
  }
  return { history: [], missed: {}, draft: null };
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    document.querySelector("#storage-warning").hidden = false;
  }
}

function navigate(destination, focus = true) {
  view = destination;
  render();
  if (focus) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function render() {
  document.querySelector("#section-title").textContent = labels[view];
  document.querySelectorAll("nav button").forEach((button) => {
    if (button.dataset.action === view || (button.dataset.action === "home" && view === "quiz")) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  const badge = document.querySelector("#wrong-badge");
  badge.textContent = wrongQuestions().length;
  badge.hidden = !wrongQuestions().length;

  const pages = { home: homePage, wrong: wrongPage, history: historyPage, materials: materialsPage, quiz: quizPage, result: resultPage };
  main.innerHTML = pages[view]();
  updateTimer();
}

function wrongQuestions() {
  return bank.filter((question) => Object.hasOwn(state.missed, question.id));
}

function availableQuestions() {
  return bank.filter((question) => (config.subject === "all" || question.subject === config.subject)
    && (config.type === "all" || (config.type === "objective" ? question.type !== "written" : question.type === "written")));
}

function options(entries, selected) {
  return entries.map(([value, label]) => `<option value="${value}"${String(value) === String(selected) ? " selected" : ""}>${label}</option>`).join("");
}

function homePage() {
  const latest = state.history.find((paper) => paper.questions.some((question) => question.type !== "written"));
  const score = latest ? summarize(latest) : null;
  const latestScore = score?.objective ? Math.round(score.correct / score.objective * 100) + "%" : "—";
  const pool = availableQuestions();
  const counts = [6, 12, 24].filter((count) => count < pool.length).map((count) => [count, count + " 题"]);
  counts.push(["all", `全部 ${pool.length} 题`]);
  if (!counts.some(([count]) => String(count) === config.count)) config.count = "all";

  const cards = Object.entries(subjects).map(([id, subject]) => `
    <button class="subject-card" type="button" data-action="subject" data-value="${id}" aria-pressed="${config.subject === id}">
      <span class="subject-mark ${id}" aria-hidden="true">${subject.mark}</span>
      <span class="subject-text"><strong>${subject.name}</strong><small>${subject.topics}</small></span>
      <span class="subject-count">${bank.filter((question) => question.subject === id).length} 题</span>
    </button>`).join("");

  return `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow"><span></span> 注册会计师全国统一考试</p>
        <h1>2027 注会模拟练习</h1>
        <p>按科目抽题、限时作答，交卷后按章节回看解析。</p>
        <button type="button" class="button hero-button" data-action="${state.draft ? "resume" : "configure"}">${state.draft ? "继续上次练习" : "配置练习"} <span aria-hidden="true">→</span></button>
      </div>
      <div class="hero-total"><strong>${bank.length}</strong><span>原创练习题<br>覆盖 ${new Set(bank.map((question) => question.subject)).size} 科</span></div>
    </section>
    <section class="metrics" aria-label="练习概况">
      <button class="metric" type="button" data-action="history"><span>已完成练习</span><strong>${state.history.length}<small> 次</small></strong><i aria-hidden="true">↗</i></button>
      <div class="metric"><span>最近一次客观题正确率</span><strong>${latestScore}</strong></div>
      <button class="metric" type="button" data-action="wrong"><span>待复习错题</span><strong>${wrongQuestions().length}<small> 道</small></strong><i aria-hidden="true">↗</i></button>
    </section>
    <div class="setup-grid" id="setup">
      <section aria-labelledby="subject-heading">
        <div class="section-head"><h2 id="subject-heading">练习科目</h2><button class="pill" type="button" data-action="subject" data-value="all" aria-pressed="${config.subject === "all"}">六科混合</button></div>
        <div class="subjects">${cards}</div>
      </section>
      <section class="settings panel" aria-labelledby="settings-heading">
        <h2 id="settings-heading" tabindex="-1">练习设置</h2>
        <div class="mode" role="group" aria-label="练习模式">
          <button type="button" data-action="mode" data-value="practice" aria-pressed="${config.mode === "practice"}">自由练习</button>
          <button type="button" data-action="mode" data-value="timed" aria-pressed="${config.mode === "timed"}">限时模拟</button>
        </div>
        <label class="field"><span>题型</span><select data-config="type">${options([["all", "全部题型"], ["objective", "仅客观题"], ["written", "仅主观题"]], config.type)}</select></label>
        <label class="field"><span>题量</span><select data-config="count">${options(counts, config.count)}</select></label>
        ${config.mode === "timed" ? `<label class="field"><span>时长</span><select data-config="minutes">${options([1, 5, 10, 15, 30, 60].map((minutes) => [minutes, minutes + " 分钟"]), config.minutes)}</select></label>` : ""}
        <div class="setup-start">
          <button class="button primary" type="button" data-action="${state.draft ? "resume" : "start"}"${!state.draft && !pool.length ? " disabled" : ""}>${state.draft ? "继续作答" : "开始练习"} <span aria-hidden="true">→</span></button>
          <p>${state.draft ? "交卷或结束当前练习后，可重新组卷。" : config.mode === "timed" ? "到时自动交卷。交卷后查看解析。" : "交卷后查看解析与主观题参考要点。"}</p>
        </div>
      </section>
    </div>`;
}

function start(redo = false) {
  if (state.draft) return navigate("quiz");
  const pool = redo ? wrongQuestions() : availableQuestions();
  const questions = chooseQuestions(pool, redo || config.count === "all" ? pool.length : Number(config.count));
  if (!questions.length) return;

  const now = Date.now();
  state.draft = {
    id: globalThis.crypto?.randomUUID?.() ?? String(now),
    title: redo ? "错题重练" : config.subject === "all" ? "六科混合" : subjects[config.subject].name,
    mode: redo ? "review" : config.mode,
    startedAt: now,
    deadline: !redo && config.mode === "timed" ? now + Number(config.minutes) * 60_000 : null,
    questions,
    answers: {},
    position: 0,
  };
  saveState();
  navigate("quiz");
}

function quizPage() {
  const paper = state.draft;
  if (!paper) return '<section class="panel empty"><h1>暂时没有进行中的练习</h1><button class="button primary" data-action="home">返回练习首页</button></section>';

  const question = paper.questions[paper.position];
  const response = paper.answers[question.id];
  const answeredCount = paper.questions.filter((item) => answered(item, paper.answers[item.id])).length;
  return `
    <div class="page-head quiz-head">
      <div><p class="kicker">${paper.mode === "timed" ? "限时模拟" : paper.mode === "review" ? "错题本" : "自由练习"}</p><h1>${html(paper.title)}</h1></div>
      <div class="quiz-actions">${paper.deadline ? '<span class="timer" id="timer" aria-label="剩余时间"></span>' : ""}
      <button type="button" class="button secondary" data-action="discard">结束练习</button></div>
    </div>
    <div class="quiz-grid">
      <section class="panel question" aria-labelledby="question-title">
        <div class="question-meta"><span class="tag">${types[question.type]}</span><span>${html(question.chapter)}</span></div>
        <h2 id="question-title" tabindex="-1"><span>${paper.position + 1}.</span> ${html(question.prompt)}</h2>
        ${question.type === "written" ? `
          <label class="written">你的作答<textarea rows="8" placeholder="写下结论、依据和计算过程" data-written>${html(response ?? "")}</textarea></label>`
          : `<fieldset class="choices"><legend class="sr-only">选择答案</legend>
            ${question.options.map((choice, index) => `
              <label class="choice"><input type="${question.type === "single" ? "radio" : "checkbox"}" name="answer" value="${index}" data-choice${response?.includes(index) ? " checked" : ""}>
              <span class="choice-letter" aria-hidden="true">${letter(index)}</span><span>${html(choice)}</span></label>`).join("")}
          </fieldset>`}
        <div class="quiz-navigation">
          <button type="button" class="button secondary" data-action="position" data-value="${paper.position - 1}"${paper.position === 0 ? " disabled" : ""}>上一题</button>
          ${paper.position < paper.questions.length - 1
            ? `<button type="button" class="button primary" data-action="position" data-value="${paper.position + 1}">下一题 <span aria-hidden="true">→</span></button>`
            : '<button type="button" class="button primary" data-action="submit">交卷</button>'}
        </div>
      </section>
      <aside class="panel answer-panel" aria-label="答题卡">
        <h2>答题卡</h2>
        <p class="muted" id="answer-progress">已答 ${answeredCount} / ${paper.questions.length} 题</p>
        <div class="answer-grid">${paper.questions.map((item, index) => `
          <button class="answer-cell${answered(item, paper.answers[item.id]) ? " done" : ""}" type="button"
            data-action="position" data-value="${index}"${paper.position === index ? ' aria-current="step"' : ""}
            aria-label="第 ${index + 1} 题，${answered(item, paper.answers[item.id]) ? "已答" : "未答"}">${index + 1}</button>`).join("")}</div>
        <button type="button" class="button primary" data-action="submit">交卷并查看解析</button>
      </aside>
    </div>`;
}

function updateAnswer(response) {
  if (!state.draft || finishExpired()) return;
  const { questions, position, answers } = state.draft;
  const question = questions[position];
  answers[question.id] = response;
  saveState();

  const cell = main.querySelector('.answer-cell[aria-current="step"]');
  const done = answered(question, response);
  cell.classList.toggle("done", done);
  cell.setAttribute("aria-label", `第 ${position + 1} 题，${done ? "已答" : "未答"}`);
  main.querySelector("#answer-progress").textContent =
    `已答 ${questions.filter((item) => answered(item, answers[item.id])).length} / ${questions.length} 题`;
}

function elapsedLabel(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function updateTimer() {
  if (view !== "quiz" || !state.draft?.deadline) return;
  const timer = main.querySelector("#timer");
  if (timer) {
    timer.textContent = elapsedLabel(state.draft.deadline - Date.now() + 999);
    timer.classList.toggle("ending", state.draft.deadline - Date.now() <= 60_000);
  }
}

function finishExpired() {
  if (!state.draft?.deadline || Date.now() < state.draft.deadline) return false;
  if (dialog.open) dialog.close();
  submit(true, view === "quiz" || view === "home");
  return true;
}

function submit(expired, showResult = true) {
  if (!state.draft) return;
  const paper = {
    ...state.draft,
    finishedAt: expired ? state.draft.deadline : Date.now(),
    expired,
  };
  for (const question of paper.questions) {
    if (question.type === "written") continue;
    if (grade(question, paper.answers[question.id]) === "correct") {
      delete state.missed[question.id];
    } else {
      state.missed[question.id] = paper.finishedAt;
    }
  }
  state.history.unshift(paper);
  state.draft = null;
  saveState();
  if (showResult) {
    selectedRecord = paper.id;
    navigate("result", !expired || view === "quiz");
  } else {
    render();
  }
}

function resultPage() {
  const paper = state.history.find((record) => record.id === selectedRecord);
  if (!paper) return historyPage();
  const score = summarize(paper);
  const statusLabels = { correct: "答对", incorrect: "答错", blank: "未作答", written: "自行核对" };
  const results = paper.questions.map((question, index) => {
    const response = paper.answers[question.id];
    const status = grade(question, response);
    const answers = (entries) => entries.map((choice) => `${letter(choice)}. ${html(question.options[choice])}`).join("；");
    return `<details class="panel review-item">
      <summary><span class="review-number">${index + 1}</span><span class="review-prompt"><small>${types[question.type]} · ${html(question.chapter)}</small><strong>${html(question.prompt)}</strong></span><span class="tag ${status}">${statusLabels[status]}</span></summary>
      <div class="review-body">
        <p class="response"><strong>你的作答</strong>${status === "blank" ? "未作答" : question.type === "written" ? html(response) : answers(response)}</p>
        ${question.type === "written"
          ? `<strong>参考要点</strong><ol>${question.points.map((point) => `<li>${html(point)}</li>`).join("")}</ol>`
          : `<p><strong>正确答案</strong> ${answers(question.answer)}</p>`}
        <p><strong>解析</strong> ${html(question.explanation)}</p>
        <a href="${repoLink(question.source)}" target="_blank" rel="noopener">回看章节资料 ↗</a>
      </div>
    </details>`;
  }).join("");

  return `<div class="page-head"><div><p class="kicker">${paper.expired ? "时间到 · 已自动交卷" : "练习报告"}</p><h1>${html(paper.title)}</h1></div><button type="button" data-action="home" class="button secondary">返回练习首页</button></div>
    <section class="metrics" aria-label="本次练习数据">
      <div class="metric"><span>客观题答对</span><strong>${score.objective ? `${score.correct}<small> / ${score.objective} 题</small>` : "—"}</strong></div>
      <div class="metric"><span>主观题已作答</span><strong>${score.written ? `${score.writtenAnswered}<small> / ${score.written} 题</small>` : "—"}</strong></div>
      <div class="metric"><span>练习用时</span><strong>${elapsedLabel(paper.finishedAt - paper.startedAt)}</strong></div>
    </section>
    <div class="section-head review-head"><h2>逐题解析</h2><span class="muted">多选全对才计为答对，主观题按参考要点自评。</span></div>
    <div class="review-list">${results}</div>`;
}

function wrongPage() {
  const questions = wrongQuestions().sort((first, second) => state.missed[second.id] - state.missed[first.id]);
  return `
    <div class="page-head"><div><h1>错题本</h1><p>收录答错或留空的客观题，重做答对后自动移出。</p></div>
      ${questions.length ? `<button type="button" class="button primary" data-action="retry">${state.draft ? "继续当前练习" : "重练全部错题"}</button>` : ""}</div>
    ${questions.length ? `<div class="list panel">${questions.map((question) => `
       <div class="list-row"><span class="subject-mark ${question.subject}" aria-hidden="true">${subjects[question.subject].mark}</span><div><small>${subjects[question.subject].name} · ${html(question.chapter)}</small><strong>${html(question.prompt)}</strong></div>
       <a href="${repoLink(question.source)}" target="_blank" rel="noopener">复习章节 ↗</a></div>`).join("")}</div>`
     : '<div class="panel empty"><h2>暂无待复习错题</h2><button class="button secondary" type="button" data-action="home">去做练习</button></div>'}`;
}

function historyPage() {
  return `<div class="page-head"><div><h1>练习记录</h1><p>按交卷时间查看作答和解析。</p></div></div>
    ${state.history.length ? `<div class="panel list">${state.history.map((paper) => {
      const score = summarize(paper);
      return `<button type="button" class="list-row history-row" data-action="record" data-value="${html(paper.id)}"><div><strong>${html(paper.title)}</strong>
        <small>${timerFormat.format(paper.finishedAt)} · ${paper.questions.length} 题</small></div><span>${score.objective ? `客观题 ${score.correct}/${score.objective}` : "主观题练习"}</span><span aria-hidden="true">→</span></button>`;
    }).join("")}</div>` : '<div class="panel empty"><h2>暂无练习记录</h2><button class="button secondary" type="button" data-action="home">去做练习</button></div>'}`;
}

function materialsPage() {
  const resources = [
    ["2027 备考手册", "选科、每周安排、资料记录模板", "docs/2027/README.md"],
    ["专题复习笔记", "收入截止、税会差异、公司治理与风险管理", "docs/2027/专题复习.md"],
    ["79 章笔记索引", "从 2026 归档定位三层笔记与大纲", "PROGRESS.md"],
  ];
  return `<div class="page-head"><div><h1>学习资料</h1><p>按 2026 归档预习，按 2027 正式大纲核对考点。</p></div></div>
    <div class="panel list">${resources.map(([title, detail, path]) =>
      `<div class="list-row"><div><strong>${title}</strong><small>${detail}</small></div><a href="${repoLink(path)}" target="_blank" rel="noopener">打开资料 ↗</a></div>`).join("")}
      <div class="list-row"><div><strong>中注协考试专题页</strong><small>报名公告、考试大纲与官方通知</small></div><a href="https://www.cicpa.org.cn/ztzl1/exam" target="_blank" rel="noopener">打开官网 ↗</a></div>
    </div>
    <div class="section-head review-head"><h2>六科大纲与索引</h2></div>
    <div class="panel list">${Object.entries(subjects).map(([id, subject]) =>
      `<div class="list-row"><span class="subject-mark ${id}" aria-hidden="true">${subject.mark}</span><div><strong>${subject.name}</strong></div>
      <a href="${repoLink("CICPA-" + subject.folder + "/README.md")}" target="_blank" rel="noopener">2027 索引 ↗</a>
      <a href="${repoLink("2026-CICPA-" + subject.folder + "/考试大纲.md")}" target="_blank" rel="noopener">2026 大纲 ↗</a></div>`).join("")}</div>`;
}

function ask(title, detail, label, action) {
  document.querySelector("#confirm-title").textContent = title;
  document.querySelector("#confirm-detail").textContent = detail;
  document.querySelector("#confirm-button").textContent = label;
  confirmAction = action;
  dialog.returnValue = "cancel";
  dialog.showModal();
}

function restoreSettingFocus(selector) {
  render();
  main.querySelector(selector)?.focus({ preventScroll: true });
}

dialog.addEventListener("close", () => {
  const action = confirmAction;
  confirmAction = null;
  if (dialog.returnValue === "confirm" && !finishExpired()) action?.();
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !bank.length) return;
  const { action, value } = button.dataset;

  if (finishExpired()) return;
  if (["home", "wrong", "history", "materials"].includes(action)) return navigate(action);

  switch (action) {
    case "configure":
      main.querySelector("#settings-heading").focus();
      main.querySelector("#setup").scrollIntoView({ block: "nearest" });
      break;
    case "subject":
      config.subject = value;
      restoreSettingFocus(`[data-action="subject"][data-value="${value}"]`);
      break;
    case "mode":
      config.mode = value;
      restoreSettingFocus(`[data-action="mode"][data-value="${value}"]`);
      break;
    case "resume":
      navigate("quiz");
      break;
    case "start":
    case "retry":
      start(action === "retry");
      break;
    case "position":
      state.draft.position = Number(value);
      saveState();
      render();
      main.querySelector("#question-title").focus();
      break;
    case "submit": {
      const { questions, answers } = state.draft;
      const blank = questions.filter((question) => !answered(question, answers[question.id])).length;
      ask("确认交卷", blank ? `还有 ${blank} 道题未作答。交卷后可以回看解析。` : "交卷后即可查看客观题结果和主观题参考要点。", "确认交卷", () => submit(false));
      break;
    }
    case "discard":
      ask("结束当前练习？", "本次作答将被丢弃，也可以取消后继续作答。", "结束练习", () => {
        state.draft = null;
        saveState();
        navigate("home");
      });
      break;
    case "record":
      selectedRecord = value;
      navigate("result");
      break;
  }
});

main.addEventListener("change", (event) => {
  const { config: field } = event.target.dataset;
  if (field) {
    config[field] = event.target.value;
    restoreSettingFocus(`[data-config="${field}"]`);
  } else if (event.target.matches("[data-choice]")) {
    updateAnswer([...main.querySelectorAll("[data-choice]:checked")].map((choice) => Number(choice.value)));
  }
});

main.addEventListener("input", (event) => {
  if (event.target.matches("[data-written]")) updateAnswer(event.target.value);
});

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey || !bank.length) return;
  state = readState();
  if (dialog.open) dialog.close();
  if (view === "quiz" && !state.draft) return navigate("home", false);
  render();
});

try {
  const response = await fetch("./questions.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`无法读取题库（HTTP ${response.status}）。`);
  bank = validateBank(await response.json());
  if (!finishExpired()) render();
  window.setInterval(() => {
    if (!finishExpired()) updateTimer();
  }, 250);
} catch (error) {
  main.innerHTML = `<section class="panel empty"><h1>题库加载失败</h1><p>${html(error.message)}</p>
    <p>在仓库根目录启动本地服务，再打开练习页面。</p><a href="./README.md">查看运行说明 ↗</a></section>`;
}
