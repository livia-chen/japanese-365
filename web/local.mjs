import { DatabaseSync } from "node:sqlite";
export function database() {
  const db = new DatabaseSync(":memory:");
  return {
    prepare(sql) {
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        first() {
          return db.prepare(sql).get(...args);
        },
        run() {
          return { meta: db.prepare(sql).run(...args) };
        },
      };
    },
  };
}
