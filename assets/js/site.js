// MAXIVA11 Hunters: the LED countdown, the index frame, and section entrances.
document.documentElement.classList.add("js");

// ---- LED counters: CVEs and bounty dollars, counted up from zero ----
const GLYPH = { // 5x7 dot matrix, rows top to bottom
  "0": ["01110","10001","10001","10001","10001","10001","01110"], "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00010","00100","01000","11111"], "3": ["11110","00001","00001","01110","00001","00001","11110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"], "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["00110","01000","10000","11110","10001","10001","01110"], "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"], "9": ["01110","10001","10001","01111","00001","00010","01100"],
  ":": ["0","0","1","0","1","0","0"],
  "$": ["00100","01111","10100","01110","00101","11110","00100"], ",": ["0","0","0","0","0","1","1"]
};
function ledText(svg, text) {
  const NS = "http://www.w3.org/2000/svg", P = 4, ON = 1.9, OFF = 1;
  let x = 0; const parts = [];
  for (const ch of text) {
    const g = GLYPH[ch]; if (!g) continue;
    g.forEach((row, y) => [...row].forEach((b, i) => parts.push(`<circle class="${b === "1" ? "on" : "off"}" cx="${x + i * P + 2}" cy="${y * P + 2}" r="${b === "1" ? ON : OFF}"/>`)));
    x += g[0].length * P + P;
  }
  svg.setAttribute("viewBox", `0 0 ${x - P} ${7 * P}`);
  svg.innerHTML = parts.join("");
}
const fmt = n => n.toLocaleString("en-US");
document.querySelectorAll(".led[data-count]").forEach(el => {
  const svg = el.querySelector("svg"), target = Number(el.dataset.count) || 0, pre = el.dataset.prefix || "";
  el.classList.add("live");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || target === 0) { ledText(svg, pre + fmt(target)); return; }
  const t0 = performance.now(), dur = 1400;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    ledText(svg, pre + fmt(Math.round(target * e)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

// ---- index: the active name shows its specimen ----
const names = [...document.querySelectorAll(".names a")];
const figs = [...document.querySelectorAll(".index > .frame figure")];
function activate(i) {
  names.forEach((a, j) => a.classList.toggle("on", i === j));
  figs.forEach((f, j) => f.classList.toggle("on", i === j));
}
names.forEach((a, i) => { a.addEventListener("mouseenter", () => activate(i)); a.addEventListener("focus", () => activate(i)); });

// ---- entrances: heading, then text, then picture ----
document.querySelectorAll(".prose > *").forEach(el => el.setAttribute("data-in", ""));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); }
}), { rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll("[data-in]").forEach(el => io.observe(el));
