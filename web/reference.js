import {
  Clock3,
  BookText,
  Repeat2,
  Languages,
  SlidersHorizontal,
  BetweenHorizontalStart,
  ChevronRight,
} from "lucide";
import { normalize } from "./logic.js";
const labels = {
  form: "形式",
  dictionary: "辞书形",
  ending: "词尾",
  te: "て形",
  polite: "ます形",
  word: "词汇",
  meaning: "释义",
  i: "い形容词",
  na: "な形容词",
  ii: "例外 · いい",
  particle: "助词",
  usage: "用法",
  example: "例句",
  label: "时间",
  kana: "读法",
  alternatives: "其他读法",
  special: "特殊读法",
  group: "音变",
  note: "说明",
  pitch: "音调",
  ja: "日语",
  zh: "中文",
  value: "数值",
  text: "说明",
  title: "标题",
};
const groups = {
  fun: "ふん",
  pun: "ぷん",
  geminate: "っぷん · 促音",
  zero: "ふん · 整点",
};
const symbols = {
  time: Clock3,
  "verb-forms": Repeat2,
  adjectives: Languages,
  frequency: SlidersHorizontal,
  particles: BetweenHorizontalStart,
};
const rowsOf = (t) => t.sections.flatMap((s) => s.rows || []);
const fold = (x) =>
  String(x)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/时/g, "時")
    .replace(/\s/g, "");
function contains(value, term) {
  if (Array.isArray(value)) return value.some((v) => contains(v, term));
  if (value && typeof value === "object")
    return Object.values(value).some((v) => contains(v, term));
  return value != null && fold(value).includes(fold(term));
}
export function clockReadings(hour, minute) {
  const hours = [hour.kana, ...hour.alternatives];
  const minutes =
    minute.value === 0 ? [""] : [minute.kana, ...minute.alternatives];
  if (minute.value === 30) minutes.push("はん");
  return hours.flatMap((h) => minutes.map((m) => h + m));
}
export function handbook({ esc, b, day, icon, tag, $, title, empty }) {
  function value(k, v) {
    if (v == null) return k === "pitch" ? "未核验" : "—";
    if (k === "group") return tag(groups[v] ?? v);
    if (typeof v === "boolean") return v ? tag("特殊") : "—";
    if (Array.isArray(v)) {
      if (!v.length) return "—";
      const text = v.map((x) => value("", x)).join("、");
      return k === "alternatives"
        ? "<details><summary>异读</summary>" + text + "</details>"
        : text;
    }
    if (typeof v === "object")
      return Object.entries(v)
        .map(
          ([k, x]) =>
            esc(Object.hasOwn(labels, k) ? labels[k] : k) + "　" + value(k, x),
        )
        .join("<br>");
    return esc(v);
  }
  function table(s, rows, term) {
    const keys = [
      ...new Set([
        ...(s.columns || []),
        ...s.rows.flatMap((r) => Object.keys(r)),
      ]),
    ].filter((k) => {
      if (s.columns?.includes(k)) return true;
      if (
        ["value", "special"].includes(k) &&
        ["hours", "minutes"].includes(s.id)
      )
        return false;
      return s.rows.some((r) => r[k] != null && r[k] !== "");
    });
    return (
      '<div class="scroll-table" tabindex="0"><table><thead><tr>' +
      keys
        .map(
          (k) =>
            "<th>" + esc(Object.hasOwn(labels, k) ? labels[k] : k) + "</th>",
        )
        .join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (r) =>
            '<tr class="' +
            (r.special ? "exception" : "") +
            '">' +
            keys.map((k) => "<td>" + value(k, r[k]) + "</td>").join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table></div>"
    );
  }
  function list(refs, q) {
    return (
      '<div class="topics">' +
      refs
        .filter((t) =>
          contains([t.title, t.sections, t.examples, t.linkedDays], q),
        )
        .sort((a, b) => Number(b.id === "time") - Number(a.id === "time"))
        .map((t) => {
          const matched = t.sections
            .flatMap((s) => [...(s.rows || []), ...(s.items || [])])
            .find((v) => contains(v, q));
          return b(
            '<span class="topic-icon">' +
              icon(
                Object.hasOwn(symbols, t.id) ? symbols[t.id] : BookText,
                25,
              ) +
              '</span><span class="grow"><strong>' +
              esc(t.title) +
              "</strong><small>" +
              esc(
                q && matched
                  ? Object.values(matched)
                      .filter((v) => typeof v === "string")
                      .slice(0, 3)
                      .join(" · ")
                  : t.sections.map((s) => s.title).join("　"),
              ) +
              "</small></span>" +
              icon(ChevronRight),
            "ref:" + t.id,
            "topic panel",
          );
        })
        .join("") +
      "</div>" +
      (!refs.some((t) =>
        contains([t.title, t.sections, t.examples, t.linkedDays], q),
      )
        ? empty("未找到相关专题")
        : "")
    );
  }
  function contents(t, q = "", filter = "") {
    const blocks = t.sections
      .map((s) => {
        const hit = !/[0-9]/.test(fold(q)) && contains([s.title, t.title], q);
        const rows = (s.rows || []).filter(
          (r) =>
            (hit || contains([r, groups[r.group]], q)) &&
            (!filter ||
              (filter === "special" ? r.special : filter === r.group)),
        );
        const items = filter
          ? []
          : (s.items || []).filter((r) => hit || contains(r, q));
        if (!rows.length && !items.length) return "";
        return (
          '<section class="ref-section">' +
          title(esc(s.title), tag(rows.length + items.length + " 项")) +
          (rows.length ? table(s, rows, q) : "") +
          items
            .map(
              (x) =>
                '<details class="rulebox" ' +
                (q ? "open" : "") +
                "><summary>" +
                esc(x?.title || "用法") +
                "</summary><div>" +
                value(
                  "",
                  typeof x === "object" && x
                    ? Object.fromEntries(
                        Object.entries(x).filter(([k]) => k !== "title"),
                      )
                    : x,
                ) +
                "</div></details>",
            )
            .join("") +
          "</section>"
        );
      })
      .join("");
    const examples = filter
      ? []
      : (t.examples || []).filter((x) => contains(x, q));
    return (
      (blocks || examples.length
        ? blocks
        : empty("没有匹配项，请更换筛选条件")) +
      (examples.length
        ? title("例句") +
          '<div class="panel">' +
          examples
            .map(
              (x) =>
                '<div class="item"><b lang="ja">' +
                esc(x.ja) +
                '</b><small lang="ja">' +
                esc(x.kana) +
                "</small>" +
                esc(x.zh) +
                "</div>",
            )
            .join("") +
          "</div>"
        : "")
    );
  }
  function selector(label, id, items, initial) {
    return (
      "<label>" +
      label +
      '<select id="' +
      id +
      '">' +
      items
        .map(
          ([v, name]) =>
            '<option value="' +
            esc(v) +
            '" ' +
            (initial === v ? "selected" : "") +
            ">" +
            esc(name) +
            "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  const clockRows = (t) =>
    ["hours", "minutes"].map((id) => t.sections.find((s) => s.id === id).rows);
  function clock(t, h, m) {
    const [hours, minutes] = clockRows(t);
    const [first, ...rest] = clockReadings(hours[h], minutes[m]);
    return (
      '<strong lang="ja">' +
      esc(first) +
      "</strong><small>" +
      esc(
        h + "時" + (m ? m + "分" : "") + (m === 30 ? " ＝ " + h + "時半" : ""),
      ) +
      (rest.length ? "　也可读 " + esc(rest.join("、")) : "") +
      "</small>"
    );
  }
  function verb(t, i, form) {
    const row = rowsOf(t).filter((r) => r.dictionary && r.te && r.polite)[i];
    return {
      prompt: row.dictionary + " 的 " + labels[form],
      answer: row[form],
      options: [row[form], ...row[form].split(/[（）]/).filter(Boolean)],
    };
  }
  const tools = {
    time(t) {
      return (
        '<div class="panel lab">' +
        title("时间组合器", icon(Clock3)) +
        '<div class="picker">' +
        clockRows(t)
          .map((rows, i) =>
            selector(
              ["小时", "分钟"][i],
              ["hour", "minute"][i],
              rows.map((x) => [x.value, x.label]),
              [7, 30][i],
            ),
          )
          .join("") +
        '</div><div id="reading" aria-live="polite">' +
        clock(t, 7, 30) +
        "</div>" +
        b("练习特殊读法", "drill:time", "soft wide") +
        "</div>"
      );
    },
    "verb-forms"(t) {
      return (
        '<div class="panel lab">' +
        title("动词变形练习", icon(Repeat2)) +
        selector(
          "动词",
          "verb",
          rowsOf(t)
            .filter((r) => r.dictionary && r.te && r.polite)
            .map((r, i) => [i, r.dictionary]),
          0,
        ) +
        selector(
          "变形",
          "form",
          [
            ["te", "て形"],
            ["polite", "ます形"],
          ],
          "te",
        ) +
        b("开始练习", "drill:verb", "primary wide") +
        "</div>"
      );
    },
  };
  function drill(t, kind, next = false) {
    if (kind === "time") {
      const rows = rowsOf(t).filter((x) => x.special);
      const r = rows[Math.floor(Math.random() * rows.length)];
      return {
        prompt: r.label + " 的假名读音",
        answer: [r.kana, ...r.alternatives].join("、"),
        options: [r.kana, ...r.alternatives],
      };
    }
    if (next)
      $("#verb").selectedIndex =
        ($("#verb").selectedIndex + 1) % $("#verb").options.length;
    return verb(t, +$("#verb").value, $("#form").value);
  }
  function page(t) {
    const sources = (t.sources || [])
      .filter((s) => /^https:\/\//.test(s.url))
      .map(
        (s) =>
          '<p><a rel="noopener noreferrer" target="_blank" href="' +
          esc(s.url) +
          '">' +
          esc(s.title) +
          "</a></p>",
      )
      .join("");
    const lab = Object.hasOwn(tools, t.id) ? tools[t.id](t) : "";
    return (
      '<div class="ref">' +
      b("知识库  /  专题手册", "nav:2", "link") +
      "<h1>" +
      esc(t.title) +
      "</h1>" +
      tag((t.level || "") + " 拓展") +
      '　<span class="muted">查阅与练习不计入课程掌握度</span><div class="ref-grid"><aside>' +
      lab +
      '<div class="panel">' +
      title("关联课程") +
      '<div class="related">' +
      t.linkedDays.map((n) => b(day(n), "day:" + n, "soft")).join("") +
      '</div></div></aside><section><div class="filters"><input type="search" id="refquery" placeholder="查读法、数字、例句或规则" aria-label="查阅专题">' +
      (t.id === "time"
        ? selector(
            "筛选",
            "sound",
            [
              ["", "全部"],
              ["special", "特殊读法"],
              ["geminate", "促音"],
              ["fun", "ふん组"],
              ["pun", "ぷん组"],
            ],
            "",
          )
        : "") +
      '</div><div id="tables">' +
      contents(t) +
      '</div><p class="muted">' +
      esc(t.pitchNote) +
      "</p>" +
      (sources
        ? '<details class="rulebox"><summary>参考资料</summary>' +
          sources +
          "</details>"
        : "") +
      "</section></div></div>"
    );
  }
  return { list, page, contents, clock, drill };
}
