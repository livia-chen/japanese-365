import {
  BookOpen,
  Library,
  CalendarCheck,
  House,
  Settings,
  Star,
  Search,
  Check,
  CircleCheck,
  Bookmark,
  CloudCheck,
  CloudOff,
  Download,
  X,
  NotebookPen,
  Layers,
  GraduationCap,
  Clock3,
  RotateCcw,
  Flower2,
  ChevronRight,
  PenLine,
} from "lucide";
import { archive } from "./batch.js";
import { localRequest } from "./local-journal.js";
const pagesMode = typeof __PAGES__ !== "undefined" && __PAGES__;
import { handbook } from "./reference.js";
import landscape from "./mountain.svg";
import { schedule, questions, normalize, category } from "./logic.js";
import { card } from "./card.js";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  modal = $("dialog");
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const icon = (node, size = 19) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' +
  node
    .map(
      ([tag, a]) =>
        "<" +
        tag +
        " " +
        Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("") +
  "</svg>";
const b = (text, action, cls = "", title = "") =>
  '<button type="button" class="' +
  cls +
  '" data-go="' +
  esc(action) +
  '" ' +
  (title ? 'aria-label="' + title + '"' : "") +
  ">" +
  text +
  "</button>";
const pad = (n) => String(n).padStart(3, "0"),
  day = (n) => "Day " + pad(n);
const nav = [
  ["首页", House],
  ["课程", BookOpen],
  ["知识库", Library],
  ["复习", CalendarCheck],
  ["我的", Bookmark],
];
let noteDraft = {},
  S,
  J,
  T,
  lessons,
  historyMap,
  weak,
  due,
  studied,
  today,
  latest,
  active,
  failure = "",
  tab = "专题",
  filter = "",
  query = "",
  draft,
  quiz,
  idx,
  answers,
  timer,
  busy = false;
function toast(message) {
  clearTimeout(timer);
  $("output").hidden = false;
  $("output").textContent = message;
  timer = setTimeout(() => ($("output").hidden = true), 4000);
}
async function request(body) {
  if (pagesMode) return localRequest(body, S);
  let r = await fetch(
    "/api",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...body,
            revision: S.revision,
            version: S.version,
          }),
        }
      : {},
  );
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("请重新登录后刷新");
  let a = await r.json();
  if (!r.ok) throw Error(a);
  return a;
}
function derive() {
  J = S.data;
  T = S.theme;
  for (let k of ["ink", "accent", "background", "soft", "secondary"])
    document.documentElement.style.setProperty("--" + k, T[k]);
  today = new Intl.DateTimeFormat("sv-SE", { timeZone: T.timezone }).format(
    new Date(),
  );
  historyMap = Object.fromEntries(S.feedback.map((x) => [x.day, x]));
  lessons = Object.values({
    ...Object.fromEntries(S.lessons.map((x) => [x.day, x])),
    ...J.imports,
  }).sort((a, b) => b.day - a.day);
  latest =
    lessons.find((l) => l.date === today) ??
    lessons.find((l) => l.date <= today) ??
    lessons[0];
  studied = (l) =>
    J.study[l.day] ||
    (historyMap[l.day] ? { date: historyMap[l.day].date, reviews: [] } : null);
  due = [];
  weak = [];
  for (let l of lessons) {
    if (J.mastery?.[l.day] === "待加强")
      weak.push({ l, id: l.day, topic: l.title, personal: true });
    let d = schedule(studied(l), T.reviewOffsets);
    if (d) due.push({ l, d });
    let h = historyMap[l.day];
    for (let m of h?.quizResult?.missed || []) {
      let id = l.day + ":" + (m.question - 1);
      if (!J.results[id]?.ok && !J.resolved[id])
        weak.push({
          l,
          id,
          i: m.question - 1,
          topic: m.topic,
          answer: J.results[id]?.answer ?? m.submitted,
          expected: m.expected,
        });
    }
    for (let m of h?.selfAssessment || [])
      if (m.status === "review" && !J.resolved[l.day + ":" + m.skill])
        weak.push({ l, topic: m.skill, id: l.day + ":" + m.skill });
    questions(l).forEach((q, i) => {
      let id = l.day + ":" + i,
        r = J.results[id];
      if (r && !r.ok && !weak.some((w) => w.id === id))
        weak.push({
          l,
          id,
          i,
          topic: q.question,
          answer: r.answer,
          expected: q.answer,
        });
    });
  }
  due.sort((a, b) => a.d.localeCompare(b.d));
}
async function load(auto = false) {
  try {
    let next = await request();
    if (
      auto &&
      (Object.keys(noteDraft).length ||
        busy ||
        modal.open ||
        document.activeElement.matches("input,textarea") ||
        next.revision < S.revision)
    )
      return;
    if (
      auto &&
      next.version === S.version &&
      next.revision === S.revision &&
      !failure &&
      today ===
        new Intl.DateTimeFormat("sv-SE", { timeZone: T.timezone }).format(
          new Date(),
        )
    )
      return;
    S = next;
    failure = "";
    derive();
    render();
  } catch (e) {
    fail(e);
    if (!S)
      app.innerHTML =
        "<main>" + esc(e.message) + " " + b("重试", "refresh") + "</main>";
  }
}
function fail(e) {
  failure = e.message;
  toast(failure);
  if ($("#sync")) $("#sync").innerHTML = icon(CloudOff) + "同步异常";
}
async function save(key, id, value) {
  if (busy) throw Error("正在保存");
  busy = true;
  try {
    let r = await request({ key, id: String(id), value });
    Object.assign(S, r);
    failure = "";
    derive();
    render();
  } finally {
    busy = false;
  }
}
const status = (l) =>
  studied(l)
    ? '<span class="green">' + icon(CircleCheck, 16) + " 已学习</span>"
    : '<span class="muted">未学习</span>';
const title = (t, more = "") =>
  '<div class="heading"><h2>' + t + "</h2>" + more + "</div>";
const tag = (s) => '<span class="tag">' + esc(s) + "</span>";
const empty = (s) => '<p class="empty">' + s + "</p>";
const book = handbook({ esc, b, day, icon, tag, $, title, empty });
let topic, exercise;
function startDrill(kind, next = false) {
  exercise = book.drill(topic, kind, next);
  open(
    "拓展练习",
    "<p>" +
      esc(exercise.prompt) +
      '</p><input id="practice" placeholder="输入日语答案"><div id="judgement">' +
      b("核对答案", "judge", "primary wide") +
      b("查看答案", "reveal", "wide") +
      "</div>",
  );
  $("#practice").focus();
}
function rows(list) {
  return (
    list
      .map((l) =>
        b(
          '<span class="num">' +
            pad(l.day) +
            '</span><span class="grow"><strong>' +
            esc(l.title) +
            "</strong><small>" +
            l.level +
            "　" +
            l.grammar.length +
            " 个语法点　" +
            l.vocabulary.length +
            " 个词汇</small></span>" +
            status(l) +
            icon(ChevronRight, 16),
          "day:" + l.day,
          "row",
        ),
      )
      .join("") || empty("没有匹配的课程")
  );
}
function reviewList(list) {
  return (
    list
      .map(
        ({ l, d }) =>
          '<div class="item">' +
          tag(day(l.day)) +
          " <small>" +
          (d === today ? "今天" : d) +
          " · 第 " +
          (studied(l).reviews.length + 1) +
          " 次复习</small><h3>" +
          esc(l.title) +
          "</h3>" +
          b(d <= today ? "开始复习" : "查看课程", "day:" + l.day, "soft wide") +
          "</div>",
      )
      .join("") || empty("暂无待复习课程")
  );
}
function weakList(full) {
  return (
    weak
      .slice(0, full ? undefined : 2)
      .map(
        (w) =>
          '<div class="item">' +
          b(
            '<span class="grow">' +
              esc(w.topic || "错题") +
              "<small>" +
              day(w.l.day) +
              (Number.isInteger(w.i)
                ? " · 第 " + (w.i + 1) + " 题"
                : " · 自评") +
              "</small></span>" +
              icon(RotateCcw, 17),
            questions(w.l)[w.i]
              ? "quiz:" + w.l.day + ":" + w.i
              : "day:" + w.l.day,
            "inline wide",
          ) +
          (full
            ? w.expected
              ? "<details><summary>查看上次答案</summary>" +
                esc(w.answer) +
                " 参考答案为 " +
                esc(w.expected) +
                "</details>"
              : b(
                  "标为掌握",
                  w.personal ? "master:" + w.id + ":已掌握" : "resolve:" + w.id,
                  "soft",
                )
            : "") +
          "</div>",
      )
      .join("") || empty("暂时没有错题")
  );
}
function home() {
  let count = lessons.filter(studied).length;
  return (
    '<div class="hero">' +
    landscape.replace("<svg ", '<svg class="art" ') +
    '<div class="copy"><div class="eyebrow">' +
    (latest.date === today ? "今日课程" : "最近课程") +
    "　 /　 DAY " +
    pad(latest.day) +
    "</div><h1>" +
    esc(latest.title.replace("：", "：\n")) +
    "</h1><p>" +
    latest.level +
    " 　 ·　 " +
    latest.grammar.length +
    " 个语法点　 ·　 " +
    latest.vocabulary.length +
    " 个词汇　 ·　 15–20 分钟</p>" +
    b(icon(BookOpen) + "进入课程", "day:" + latest.day, "primary") +
    b(icon(Layers) + "学习卡片", "card:" + latest.day, "glass") +
    "</div></div>" +
    '<div class="columns"><section>' +
    title(
      "每日课程",
      b("全部课程 " + icon(ChevronRight, 16), "nav:1", "link"),
    ) +
    '<div class="panel list">' +
    rows(lessons.slice(0, 6)) +
    "</div></section><aside>" +
    title("学习进度", b("学习记录", "nav:4", "link")) +
    '<div class="panel"><div class="spread"><strong class="count">' +
    count +
    " <small>/ " +
    lessons.length +
    " 课</small></strong><b>" +
    Math.round((count / lessons.length) * 100) +
    '%</b></div><progress max="' +
    lessons.length +
    '" value="' +
    count +
    '"></progress></div>' +
    title(
      "待复习 · " + due.filter((x) => x.d <= today).length,
      b("复习计划", "nav:3", "link"),
    ) +
    '<div class="panel">' +
    reviewList(due.filter((x) => x.d <= today).slice(0, 2)) +
    "</div>" +
    title("薄弱点", tag(weak.length)) +
    '<div class="panel">' +
    weakList(false) +
    "</div></aside></div>"
  );
}
function lesson(l) {
  const h = historyMap[l.day],
    score = h?.quizResult,
    s = studied(l),
    next = schedule(s, T.reviewOffsets),
    n = l.day;
  let extra = ["review", "reading", "assessment"]
    .map((k, i) =>
      l[k] ? "<h3>" + ["复习", "阅读", "评估"][i] + "</h3>" + show(l[k]) : "",
    )
    .join("");
  return (
    title(b(icon(BookOpen) + "每日课程", "nav:1", "link"), status(l)) +
    '<div class="columns detail"><section class="panel"><div class="spread">' +
    tag(
      day(n) +
        "　" +
        l.level +
        " · " +
        (l.completeness === "summary" ? "摘要" : "完整课程"),
    ) +
    b(icon(Star, 23), "star:" + n, J.stars[n] ? "gold" : "", "收藏课程") +
    "</div><h1>" +
    esc(l.title) +
    "</h1><small>" +
    esc(l.date) +
    "　·　建议 15–20 分钟</small>" +
    '<div class="related">' +
    S.reference
      .filter((t) => t.linkedDays.includes(n))
      .map((t) => b(icon(Library, 16) + esc(t.title), "ref:" + t.id, "soft"))
      .join("") +
    "</div>" +
    (l.goals.join() !== l.grammar.join()
      ? "<h2>学习目标</h2>" + show(l.goals)
      : "") +
    "<h2>语法要点</h2>" +
    l.grammar.map((g) => '<p class="rule">' + esc(g) + "</p>").join("") +
    "<h2>例句</h2>" +
    l.examples
      .map(
        (e) =>
          '<p><strong lang="ja">' +
          esc(e.ja) +
          '</strong><small lang="ja">' +
          esc(e.kana) +
          "</small>" +
          esc(e.zh) +
          "</p>",
      )
      .join("") +
    '<div class="hint">' +
    icon(Flower2) +
    esc(l.card.tip) +
    "</div><h2>词汇</h2>" +
    l.vocabulary.map(word).join("") +
    extra +
    "<small>" +
    esc(l.sourceNote) +
    '</small></section><aside><div class="panel actions">' +
    (questions(l).length
      ? b(
          icon(GraduationCap) + (l.quiz.length ? "课程测验" : "词汇练习"),
          "quiz:" + n,
          "primary wide",
        )
      : "") +
    b(icon(Layers) + "学习卡片", "card:" + n, "soft wide") +
    (!s
      ? '<label>实际学习日期<input id="date" type="date" max="' +
        today +
        '" value="' +
        today +
        '"></label>' +
        b("标记已学习", "study:" + n, "soft wide")
      : "<p>学习于 " +
        s.date +
        "<br>" +
        (next ? "下次复习 " + next : "已完成复习计划") +
        "</p>" +
        (next && next <= today
          ? b(icon(Check) + "完成本次复习", "review:" + n, "soft wide")
          : "") +
        "<small>" +
        s.reviews.join(" · ") +
        "</small>") +
    "</div>" +
    title("掌握程度", tag("自评")) +
    '<div class="panel mastery">' +
    ["待加强", "学习中", "已掌握"]
      .map((m) =>
        b(m, "master:" + n + ":" + m, J.mastery?.[n] === m ? "primary" : ""),
      )
      .join("") +
    "</div>" +
    title("个人笔记", icon(NotebookPen)) +
    '<div class="panel"><textarea id="note" placeholder="记录例句或易错点…">' +
    esc(noteDraft[n] ?? J.notes[n]) +
    "</textarea>" +
    b("保存笔记", "note:" + n, "soft wide") +
    "</div>" +
    title("学习记录") +
    '<div class="panel">' +
    (h
      ? "<b>历史测验　" +
        (score?.correct != null && score.total != null
          ? score.correct + " / " + score.total
          : "未知") +
        "</b><p>自我评估</p>" +
        h.selfAssessment
          .map(
            (m) =>
              "<small>" +
              esc(m.skill) +
              " · " +
              { mastered: "已掌握", review: "需复习", unknown: "未知" }[
                m.status
              ] +
              "</small>",
          )
          .join("")
      : "") +
    practice(l) +
    "</div></aside></div>"
  );
}
function practice(l) {
  let a = questions(l)
    .map((_, i) => J.results[l.day + ":" + i])
    .filter(Boolean);
  return (
    "<p>站内练习 · 已答 " +
    a.length +
    " 题，正确 " +
    a.filter((x) => x.ok).length +
    " 题</p>"
  );
}
function show(x) {
  return x && typeof x === "object"
    ? Object.entries(x)
        .map(
          ([k, v]) =>
            "<div>" +
            (Array.isArray(x) ? "" : esc(k) + "　") +
            show(v) +
            "</div>",
        )
        .join("")
    : esc(x);
}
function word(v) {
  return (
    '<div class="word"><b lang="ja">' +
    esc(v.word) +
    '</b><span lang="ja">' +
    esc(v.kana) +
    (v.pitch == null ? "" : " [" + v.pitch + "]") +
    "</span><span>" +
    esc(v.meaning) +
    "</span></div>"
  );
}
const matches = (x) =>
  JSON.stringify(x).toLowerCase().includes(query.trim().toLowerCase());
function index() {
  let g = tab === "语法",
    groups = new Map(),
    seen = new Map();
  for (let l of lessons)
    for (let v of g ? l.grammar : l.vocabulary) {
      if (!matches([v, l.title, l.level, day(l.day)])) continue;
      let key = JSON.stringify(v);
      if (!seen.has(key)) {
        let c = category(g ? l.title : v.word, g);
        if (!groups.has(c)) groups.set(c, []);
        let o = { v, days: [] };
        groups.get(c).push(o);
        seen.set(key, o);
      }
      seen.get(key).days.push(l.day);
    }
  return (
    '<div class="chips">' +
    ["", ...groups.keys()]
      .map((c) =>
        b(esc(c || "全部"), "filter:" + c, c === filter ? "soft" : ""),
      )
      .join("") +
    "</div>" +
    ([...groups]
      .filter(([c]) => !filter || filter === c)
      .map(
        ([c, items]) =>
          title(c, tag(items.length)) +
          '<div class="panel">' +
          items
            .map(
              ({ v, days }) =>
                '<div class="entry">' +
                (g ? "<b>" + esc(v) + "</b>" : word(v)) +
                "<div>" +
                days.map((n) => b(day(n), "day:" + n, "link")).join(" ") +
                "</div></div>",
            )
            .join("") +
          "</div>",
      )
      .join("") || empty("没有找到相关知识点"))
  );
}
function results() {
  return active === 2
    ? tab === "专题"
      ? book.list(S.reference, query)
      : index()
    : '<div class="panel list">' +
        rows(lessons.filter((l) => matches([l, day(l.day), J.notes[l.day]]))) +
        "</div>";
}
function page() {
  if (topic) return book.page(topic);
  if (active === 0) return home();
  if (active === 3)
    return (
      title("间隔复习") +
      "<p>从实际学习日算起，第 " +
      T.reviewOffsets.join("、") +
      ' 天复习。逾期合并为一次。</p><div class="columns"><section>' +
      title("错题与薄弱点", tag(weak.length)) +
      '<div class="panel">' +
      weakList(true) +
      "</div>" +
      title("即将复习") +
      '<div class="panel">' +
      reviewList(due.filter((x) => x.d > today)) +
      "</div></section><aside>" +
      title("今日待复习") +
      '<div class="panel">' +
      reviewList(due.filter((x) => x.d <= today)) +
      "</div></aside></div>"
    );
  if (active === 4)
    return (
      title("我的学习", b(icon(Settings) + "数据管理", "settings", "soft")) +
      title("收藏与笔记") +
      '<div class="panel list">' +
      rows(lessons.filter((l) => J.stars[l.day] || J.notes[l.day])) +
      "</div>" +
      title("学习记录") +
      '<div class="panel">' +
      (lessons
        .filter(
          (l) =>
            studied(l) ||
            J.mastery?.[l.day] ||
            questions(l).some((_, i) => J.results[l.day + ":" + i]),
        )
        .map(
          (l) =>
            '<div class="item">' +
            b(day(l.day) + "　" + esc(l.title), "day:" + l.day, "link") +
            "<small>" +
            esc(studied(l)?.date || "尚未标记学习") +
            "　" +
            esc(J.mastery?.[l.day] || "") +
            "　已复习 " +
            (studied(l)?.reviews.length || 0) +
            " 次</small>" +
            practice(l) +
            "</div>",
        )
        .join("") || empty("暂无记录")) +
      "</div>"
    );
  return (
    title(
      active === 1 ? "每日课程" : "知识库",
      active === 2
        ? '<div class="tabs">' +
            ["专题", "语法", "词汇"]
              .map((t) => b(t, "tab:" + t, t === tab ? "primary" : ""))
              .join("") +
            "</div>"
        : b(icon(Download) + "批量导出", "batch", "soft"),
    ) +
    '<label class="search">' +
    icon(Search) +
    '<input id="query" placeholder="搜索日语、假名、释义或课程…" value="' +
    esc(query) +
    '"></label><div id="results">' +
    results() +
    "</div>"
  );
}
function render() {
  let l =
    location.hash.startsWith("#day-") &&
    lessons.find((l) => l.day === Number(location.hash.slice(5)));
  topic = S.reference.find(
    (t) => location.hash === "#ref-" + encodeURIComponent(t.id),
  );
  active = topic ? 2 : l ? 1 : Number(location.hash.slice(1)) || 0;
  app.innerHTML =
    '<header><div class="bar">' +
    b('<span class="logo">日</span> Japanese <em>365</em>', "nav:0", "brand") +
    "<nav>" +
    nav
      .map(([t, i], n) =>
        b(icon(i) + t, "nav:" + n, n === active ? "active" : ""),
      )
      .join("") +
    '</nav><div class="tools">' +
    b(icon(Search, 21), "search", "", "搜索") +
    '<button id="sync" data-go="settings" aria-label="同步和数据管理">' +
    icon(failure ? CloudOff : CloudCheck, 21) +
    (failure ? "读写异常" : pagesMode ? "本机记录" : "已同步") +
    "</button></div></div></header><main>" +
    (l ? lesson(l) : page()) +
    "</main>";
}
function open(t, html) {
  modal.innerHTML = title(t, b(icon(X), "close", "", "关闭")) + html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function ask() {
  let q = quiz[idx];
  open(
    "第 " + (idx + 1) + " / " + quiz.length + " 题",
    '<progress value="' +
      idx +
      '" max="' +
      quiz.length +
      '"></progress><h2>' +
      esc(q.question) +
      '</h2><input id="answer" placeholder="输入答案，多个答案用 / 分隔"><div id="reveal">' +
      b("提交答案", "answer", "primary wide") +
      b("直接看答案", "skip", "wide") +
      "</div>",
  );
  $("#answer").focus();
}
function settings() {
  draft = null;
  open(
    "数据管理",
    (pagesMode ? "<p>学习记录保存在此浏览器。清理网站数据前请下载备份。" : "<p>仅本人可见 · ") +
      (failure ? esc(failure) : pagesMode ? "" : "已同步") +
      "</p><small>GitHub " +
      esc(S.commit) +
      " · 数据版本 " +
      esc(S.version) +
      " · 记录 v" +
      S.revision +
      "</small>" +
      b("重新同步", "refresh", "link") +
      "<h3>备份与恢复</h3><p>备份包含私人笔记、练习、学习进度和导入的课程，请妥善保存。</p>" +
      b(icon(Download) + "下载备份", "backup", "soft") +
      '<h3>导入课程或恢复备份</h3><p>同一天的导入内容优先于 GitHub 课程。恢复备份会替换个人记录。</p><input id="file" type="file" accept=".json"><textarea id="json" placeholder="粘贴课程 JSON、课程数组或备份"></textarea>' +
      b("校验并预览", "preview", "primary wide") +
      '<div id="preview"></div>',
  );
}
function download(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function go(target) {
  modal.close();
  query = filter = "";
  location.hash = target;
  render();
  scrollTo(0, 0);
}
async function action(target) {
  let [op, arg, i] = target.split(":"),
    l = lessons.find((x) => x.day === +arg),
    n = l?.day;
  switch (op) {
    case "close":
      modal.close();
      break;
    case "nav":
      if (arg === "2") tab = "专题";
      go(arg);
      break;
    case "search":
      tab = "专题";
      go(2);
      $("#query").focus();
      break;
    case "day":
      go("day-" + arg);
      break;
    case "filter":
      filter = arg;
      $("#results").innerHTML = results();
      break;
    case "tab":
      filter = "";
      tab = arg;
      render();
      break;
    case "ref":
      go("ref-" + encodeURIComponent(arg));
      break;
    case "drill":
      startDrill(arg);
      break;
    case "again":
      startDrill(topic.id, true);
      break;
    case "judge":
    case "reveal": {
      const correct = exercise.options.some(
        (v) => normalize(v) === normalize($("#practice").value),
      );
      $("#practice").disabled = true;
      $("#judgement").innerHTML =
        "<strong>" +
        (op === "reveal" ? "参考答案" : correct ? "回答正确" : "再记一次") +
        '</strong><p lang="ja">' +
        esc(exercise.answer) +
        "</p>" +
        b("下一题", "again", "primary wide");
      break;
    }
    case "master":
      await save("mastery", n, i);
      toast("自评已保存");
      break;
    case "batch":
      open(
        "批量导出学习卡片",
        "<small>每课一张 1080 × 1920 PNG，合并为 ZIP。</small>" +
          b("全选 / 取消全选", "all", "link") +
          '<div id="checks">' +
          lessons
            .map(
              (l) =>
                '<label><input checked type="checkbox" value="' +
                l.day +
                '">' +
                day(l.day) +
                "　" +
                esc(l.title) +
                "</label>",
            )
            .join("") +
          "</div>" +
          b(icon(Download) + "生成压缩包", "pack", "primary wide"),
      );
      break;
    case "all": {
      const boxes = [...document.querySelectorAll("#checks input")],
        checked = !boxes.every((x) => x.checked);
      boxes.forEach((x) => (x.checked = checked));
      break;
    }
    case "pack": {
      const selected = lessons.filter(
        (l) => $('#checks input[value="' + l.day + '"]').checked,
      );
      const btn = $('[data-go="pack"]');
      if (!selected.length) {
        btn.textContent = "请至少选择一课";
        break;
      }
      btn.disabled = true;
      try {
        download(
          await archive(
            selected,
            T,
            (i, total) => (btn.textContent = "生成中 " + i + " / " + total),
          ),
          "Japanese365-cards.zip",
        );
        btn.textContent = "再次下载 ZIP";
      } finally {
        btn.disabled = false;
      }
      break;
    }
    case "star":
      await save("stars", n, !J.stars[n]);
      break;
    case "resolve":
      await save("resolved", target.slice(8), true);
      break;
    case "note":
      await save("notes", n, $("#note").value);
      delete noteDraft[n];
      toast("笔记已保存");
      break;
    case "study": {
      let date = $("#date").value;
      if (!date || date > today) return toast("请选择有效学习日期");
      await save("study", n, { date, reviews: [] });
      toast("已加入复习计划");
      break;
    }
    case "review":
      await save("study", n, {
        date: studied(l).date,
        reviews: [...studied(l).reviews, today],
      });
      toast("已完成本次复习");
      break;
    case "card":
      open(
        day(n) + " · 学习卡片",
        '<div id="card"></div>' +
          b(
            icon(Download) + "导出 PNG · 1080 × 1920",
            "png:" + n,
            "primary wide",
          ),
      );
      $("#card").append(card(l, T));
      break;
    case "png":
      $("canvas").toBlob((blob) =>
        download(blob, "Japanese365-" + pad(n) + ".png"),
      );
      break;
    case "quiz":
      quiz = questions(l)
        .map((q, k) => ({ ...q, id: n + ":" + k }))
        .filter((q, k) => i === undefined || k === +i);
      idx = 0;
      answers = [];
      ask();
      break;
    case "skip":
    case "answer": {
      let q = quiz[idx],
        answer = $("#answer").value.trim();
      if (op === "answer" && !answer) return toast("请先输入答案");
      let ok = op === "answer" && normalize(answer) === normalize(q.answer);
      await save("results", q.id, { answer, ok, date: today });
      answers.push(ok);
      $("#answer").disabled = true;
      $("#reveal").innerHTML =
        "<h3>" +
        (ok ? "回答正确" : "已加入错题") +
        "</h3><p>参考答案　" +
        esc(q.answer) +
        "</p><p>" +
        esc(q.explanation) +
        "</p>" +
        (!ok && answer ? b("我的答案也正确", "accept", "soft") : "") +
        b(
          idx + 1 === quiz.length ? "查看结果" : "下一题",
          "next",
          "primary wide",
        );
      break;
    }
    case "accept": {
      let id = quiz[idx].id;
      await save("results", id, { ...J.results[id], ok: true });
      answers[idx] = true;
      return action("next");
    }
    case "next":
      if (++idx < quiz.length) ask();
      else
        open(
          "练习完成",
          "<h1>答对 " +
            answers.filter(Boolean).length +
            " / " +
            answers.length +
            " 题</h1>" +
            b("查看错题", "nav:3", "primary wide"),
        );
      break;
    case "settings":
      settings();
      break;
    case "refresh":
      modal.close();
      await load();
      break;
    case "backup":
      download(
        new Blob([JSON.stringify({ backup365: 1, data: J })], {
          type: "application/json",
        }),
        "Japanese365-" + today + ".json",
      );
      break;
    case "preview": {
      let x;
      try {
        x = JSON.parse($("#json").value);
      } catch {
        return ($("#preview").textContent = "JSON 格式有误");
      }
      draft =
        x?.backup365 === 1
          ? { key: "restore", value: x.data }
          : { key: "import", value: Array.isArray(x) ? x : [x] };
      let items = await request({ ...draft, preview: true });
      $("#preview").innerHTML =
        items
          .map(
            (m) =>
              "<p>" +
              day(m.day) +
              " " +
              (m.previous === null
                ? "新增"
                : "覆盖「" + esc(m.previous) + "」") +
              " " +
              esc(m.title) +
              "</p>",
          )
          .join("") +
        b(
          draft.key === "restore" ? "确认替换全部个人记录" : "确认导入",
          "apply",
          "primary wide",
        );
      break;
    }
    case "apply":
      if (draft) {
        await save(draft.key, 0, draft.value);
        modal.close();
        toast("同步成功");
      }
      break;
  }
}
document.onclick = (e) => {
  let a = e.target.closest("[data-go]");
  if (a && !busy)
    action(a.dataset.go).catch((e) => {
      if (modal.open) {
        let p = $("#preview") || modal.appendChild(document.createElement("p"));
        p.textContent = e.message;
      } else fail(e);
    });
};
document.oninput = (e) => {
  if (e.target.id === "refquery")
    $("#tables").innerHTML = book.contents(
      topic,
      e.target.value,
      $("#sound")?.value,
    );

  if (e.target.id === "note")
    noteDraft[Number(location.hash.slice(5))] = e.target.value;
  if (e.target.id === "query") {
    query = e.target.value;
    filter = "";
    $("#results").innerHTML = results();
  }
  if (e.target.id === "json") {
    $("#preview").innerHTML = "";
    draft = null;
  }
};
document.onchange = async (e) => {
  if (e.target.id === "sound")
    $("#tables").innerHTML = book.contents(
      topic,
      $("#refquery").value,
      e.target.value,
    );
  if (["hour", "minute"].includes(e.target.id))
    $("#reading").innerHTML = book.clock(
      topic,
      +$("#hour").value,
      +$("#minute").value,
    );

  if (e.target.id === "file" && e.target.files[0]) {
    $("#json").value = await e.target.files[0].text();
    $("#preview").innerHTML = "";
    draft = null;
  }
};
document.onkeydown = (e) => {
  if (!e.isComposing && e.key === "Enter" && e.target.id === "practice")
    $('[data-go="judge"]')?.click();

  if (
    !e.isComposing &&
    e.key === "Enter" &&
    e.target.id === "answer" &&
    !e.target.disabled
  )
    $('[data-go="answer"]')?.click();
};
window.onhashchange = () => {
  if (S) render();
};
load();
setInterval(() => {
  if (S && !document.hidden) load(true);
}, 60000);
document.onvisibilitychange = () => {
  if (S && !document.hidden) load(true);
};
