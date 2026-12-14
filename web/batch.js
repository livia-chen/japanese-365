import { zipSync } from "fflate";
import { card } from "./card.js";
export async function archive(lessons, theme, onProgress) {
  const files = {};
  for (const [i, l] of lessons.entries()) {
    onProgress(i + 1, lessons.length);
    const canvas = card(l, theme);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    canvas.width = canvas.height = 0;
    if (!blob) throw Error("图片生成失败，请缩小选择范围后重试");
    files["Japanese365-" + String(l.day).padStart(3, "0") + ".png"] =
      new Uint8Array(await blob.arrayBuffer());
  }
  return new Blob([zipSync(files, { level: 0 })], { type: "application/zip" });
}
