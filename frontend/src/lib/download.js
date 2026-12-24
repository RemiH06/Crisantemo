import { sessionsToCsv } from "./store.js";

export function downloadCsv(sessions) {
  // El BOM hace que Excel lea bien los acentos.
  const url = URL.createObjectURL(new Blob(["\ufeff", sessionsToCsv(sessions)], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "crisantemo.csv" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
