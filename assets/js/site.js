// MAXIVA11 Hunters: the LED countdown, the index frame, and section entrances.
document.documentElement.classList.add("js");

// ---- LED board: time to the next hunt (03:00 and 15:00, Israel time) ----
const GLYPH = { // 5x7 dot matrix, rows top to bottom
  "0": ["01110","10001","10011","10101","11001","10001","01110"], "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00010","00100","01000","11111"], "3": ["11110","00001","00001","01110","00001","00001","11110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"], "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["00110","01000","10000","11110","10001","10001","01110"], "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"], "9": ["01110","10001","10001","01111","00001","00010","01100"],
  ":": ["0","0","1","0","1","0","0"]
};
function ledText(svg, text) {
  const NS = "http://www.w3.org/2000/svg", P = 4, R = 1.6;
  let x = 0; const parts = [];
  for (const ch of text) {
    const g = GLYPH[ch]; if (!g) continue;
    g.forEach((row, y) => [...row].forEach((b, i) => parts.push(`<circle class="${b === "1" ? "on" : "off"}" cx="${x + i * P + 2}" cy="${y * P + 2}" r="${R}"/>`)));
    x += g[0].length * P + P;
  }
  svg.setAttribute("viewBox", `0 0 ${x - P} ${7 * P}`);
  svg.innerHTML = parts.join("");
}
function nextHunt() {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const [h, m, s] = f.format(new Date()).split(":").map(Number);
  const now = h * 3600 + m * 60 + s;
  const targets = [3 * 3600, 15 * 3600, 27 * 3600];
  const left = targets.find(t => t > now) - now;
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60];
}
const led = document.querySelector(".led");
if (led) {
  const svg = led.querySelector("svg"), live = led.querySelector(".sr");
  const pad = n => String(n).padStart(2, "0");
  const tick = () => {
    const [h, m, s] = nextHunt();
    ledText(svg, `${pad(h)}:${pad(m)}:${pad(s)}`);
    if (s === 0 || !live.textContent) live.textContent = `Next hunt in ${h} hours ${m} minutes`;
  };
  led.hidden = false; tick(); setInterval(tick, 1000);
}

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
