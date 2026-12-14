const date = (x) =>
  typeof x === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x));
export function validJournal(j) {
  const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const all = (k, test) =>
    obj(j[k]) &&
    Object.entries(j[k]).every(([id, x]) => /^\d+(:.*)?$/s.test(id) && test(x));
  return (
    obj(j) &&
    obj(j.imports) &&
    (j.mastery === undefined ||
      all("mastery", (v) => ["待加强", "学习中", "已掌握"].includes(v))) &&
    all("notes", (v) => typeof v === "string") &&
    all("stars", (v) => typeof v === "boolean") &&
    all("resolved", (v) => typeof v === "boolean") &&
    all(
      "study",
      (v) =>
        obj(v) &&
        date(v.date) &&
        Array.isArray(v.reviews) &&
        v.reviews.every(date),
    ) &&
    all(
      "results",
      (v) =>
        obj(v) &&
        typeof v.answer === "string" &&
        typeof v.ok === "boolean" &&
        date(v.date),
    )
  );
}
