import validLesson from "./generated/check.cjs";
import { validJournal } from "./journal.js";

const storageKey = "japanese-365:journal:v1";
function readJournal() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return { revision: 0, data: {
    notes: {}, stars: {}, study: {}, results: {}, resolved: {}, imports: {}, mastery: {},
  } };
  const entry = JSON.parse(raw);
  if (!Number.isSafeInteger(entry.revision) || !validJournal(entry.data))
    throw Error("浏览器中的记录格式异常");
  entry.data.mastery ??= {};
  return entry;
}

export async function localRequest(body, state) {
  if (!body) {
    const response = await fetch("./courses.json", { cache: "no-cache" });
    if (!response.ok) throw Error("课程载入失败，请刷新重试");
    return { ...await response.json(), ...readJournal() };
  }
  return navigator.locks.request(storageKey, () => {
    const entry = readJournal();
    if (entry.revision !== state.revision) throw Error("另一标签页已更新记录，请刷新后重试");
    const { key, value, id } = body;
    if (key === "restore" || key === "import") {
      if (key === "restore" && !validJournal(value)) throw Error("备份格式错误");
      const lessons = key === "restore" ? Object.values(value.imports) : value;
      if (!Array.isArray(lessons) || (!lessons.length && key === "import") ||
          !lessons.every(l => validLesson(l)) || new Set(lessons.map(l => l.day)).size !== lessons.length)
        throw Error("课程格式错误或 Day 重复");
      if (body.preview) return lessons.map(l => ({
        day: l.day, title: l.title,
        previous: (entry.data.imports[l.day] || state.lessons.find(x => x.day === l.day))?.title ?? null,
      }));
      if (key === "restore") entry.data = { ...value, mastery: value.mastery ?? {}, imports: {} };
      for (const l of lessons) entry.data.imports[l.day] = l;
    } else {
      if (!["notes","stars","study","results","resolved","mastery"].includes(key) || !/^\d+(:.*)?$/s.test(id))
        throw Error("记录格式错误");
      entry.data[key][id] = value;
      if (!validJournal(entry.data)) throw Error("记录格式错误");
    }
    entry.revision++;
    localStorage.setItem(storageKey, JSON.stringify(entry));
    return entry;
  });
}
