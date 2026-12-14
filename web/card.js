export function card(l, t) {
  const canvas = document.createElement("canvas");
  canvas.width = t.export.width;
  canvas.height = t.export.height;
  const c = canvas.getContext("2d");
  const box = (x, y, w, h, color, r = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  box(0, 0, 1080, 1920, t.background);
  box(0, 0, 1080, 430, t.soft);
  box(76, 92, 68, 68, t.accent, 20);
  function line(s, x, y, size, color = t.ink, bold = false) {
    c.fillStyle = color;
    c.font =
      (bold ? "700 " : "400 ") +
      size +
      'px "Noto Sans CJK JP","PingFang SC","Yu Gothic",sans-serif';
    c.fillText(s, x, y, 966 - (x - 76));
  }
  line("日", 92, 140, 38, "white", true);
  line("Japanese 365", 169, 144, 44, t.accent, true);
  line("DAY  " + String(l.day).padStart(3, "0"), 790, 140, 39, t.accent, true);
  function wrap(
    s,
    y,
    size,
    max = 910,
    draw = true,
    color = t.ink,
    bold = false,
  ) {
    let buf = "";
    line("", 84, y, size, color, bold);
    for (let a of s) {
      if (c.measureText(buf + a).width > max) {
        if (draw) line(buf, 84, y, size, color, bold);
        y += size * 1.48;
        buf = "";
      }
      buf += a;
    }
    if (draw) line(buf, 84, y, size, color, bold);
    return y + size * 1.48;
  }
  let title = 68;
  while (wrap(l.title, 275, title, 910, false) > 465 && title > 22) title -= 2;
  wrap(l.title, 275, title, 910, true, t.ink, true);
  const pitch = l.vocabulary
    .filter((v) => v.pitch != null)
    .map((v) => v.word + " [" + v.pitch + "]")
    .join("　");
  function layout(size, draw) {
    let y = 524;
    function section(h, rows) {
      if (!rows.length) return;
      if (draw) line(h, 84, y, 35, t.accent, true);
      y += size * 1.65;
      for (let [s, f = 1, col = t.ink] of rows)
        y = wrap(s, y, f * size, 910, draw, col);
      y += size * 0.88;
    }
    section(
      "文法  /  核心规则",
      l.card.rules.map((x) => [x]),
    );
    section(
      "例文  /  例句",
      l.examples.flatMap((e) => [
        [e.ja],
        ...(e.kana ? [[e.kana, 0.76, t.accent]] : []),
        [e.zh, 0.82, "#506881"],
      ]),
    );
    if (pitch) section("音调", [[pitch, 0.8]]);
    section("覚え方  /  记忆提示", [[l.card.tip, 0.95]]);
    return y;
  }
  let size = 47;
  while (size > 1 && layout(size, false) > 1850) size--;
  layout(size, true);
  box(84, 1810, 910, 2, t.soft);
  line("日本語の勉強     /     " + l.level, 84, 1874, 32, t.accent);
  return canvas;
}
