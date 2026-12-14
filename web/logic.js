export function add(date, n) {
  let d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function schedule(s, offsets) {
  if (!s) return;
  return offsets
    .map((n) => add(s.date, n))
    .find((d) => !s.reviews.some((r) => r >= d));
}
export const questions = (l) =>
  l.quiz.length
    ? l.quiz
    : l.vocabulary.map((v) => ({
        question: v.word + " 的假名读音",
        answer: v.kana,
        explanation: v.meaning,
      }));
export const normalize = (x) =>
  x.normalize("NFKC").replace(/[\s、。,.，・/]/g, "");
export function category(t, grammar) {
  let rules = grammar
    ? {
        综合应用: /综合|复习/,
        动词活用: /动词|ます形|て形/,
        形容词: /形容词/,
        存在与位置: /存在|位置/,
        时间与频率: /时间|频率/,
        助词与句型: /助词|は・が/,
      }
    : {
        时间与频率:
          /^(何時|週末|毎日|今日|明日|昨日|今|朝|昼|夜|午前|午後|いつも|よく|時々|あまり|全然)$/,
        地点与方位:
          /^(駅|会社|学校|図書館|公園|鎌倉|上|下|中|前|後ろ|隣|近く|間)$/,
        性质与感受: /^(大きい|小さい|新しい|古い|いい|静か|きれい|好き)$/,
        动作与状态: /[うくぐすつぬぶむる]$/,
      };
  return (
    Object.keys(rules).find((k) => rules[k].test(t)) ||
    (grammar ? "其他语法" : "人物与事物")
  );
}
