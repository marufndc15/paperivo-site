"use strict";

// The colour, the language, the link that becomes a PDF, the page to try the pen on and the number of the newest version.

const root = document.documentElement;
const remembered = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Some browsers keep nothing for some sites.
  }
};
const remember = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch { /* It looks the same until the page is closed. */ }
};

const PALETTES = ["copper", "burgundy", "deep-purple", "sierra-blue", "pacific-blue", "alpine-green", "titanium"];
const scene = dotScenes(document.querySelector("#scene"), { isLamp: true, first: 0 });

function setPalette(name) {
  root.dataset.palette = PALETTES.includes(name) ? name : "copper";
  colorsChanged++;
  scene.redraw();
}

const languageButton = document.querySelector(".language");

function setLanguage(language) {
  root.lang = language;
  root.dataset.language = language;
  languageButton.setAttribute("aria-checked", String(language === "en"));
  languageButton.setAttribute("aria-label", language === "en" ? "Language: English" : "ভাষা: বাংলা");
  document.querySelector(".palette").setAttribute("aria-label", language === "en" ? "Change the colour" : "রং বদলান");
}

document.querySelector(".palette").addEventListener("click", () => {
  const next = PALETTES[(PALETTES.indexOf(root.dataset.palette) + 1) % PALETTES.length];
  remember("paperivo-palette", next);
  setPalette(next);
});
languageButton.addEventListener("click", () => {
  const next = root.dataset.language === "bn" ? "en" : "bn";
  remember("language", next);
  setLanguage(next);
});
setPalette(remembered("paperivo-palette"));
setLanguage(remembered("language") === "en" ? "en" : "bn");

const SVG = "http://www.w3.org/2000/svg";
function shape(name, attributes, parent) {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent?.append(element);
  return element;
}
const numeral = (value) => new Intl.NumberFormat(root.dataset.language === "bn" ? "bn-BD" : "en").format(value);

/** A link is written, its photos jump out and fly into a PDF. A tap on a photo sends it at once, a tap beside them starts anew. */
function maker(svg) {
  const [sheet, lines, count, clip, photos, link, sparks] = ["#sheet", "#lines", "#count", "#clip", "#photos", "#link", "#sparks"].map((name) => svg.querySelector(name));
  const ADDRESS = "example.com/notes";
  const COLORS = [["#0b4a5c", "#17a2a6", "#d8f5f0"], ["#3a1c71", "#a45bd0", "#ecd9ff"], ["#a33a12", "#ffb55e", "#fff0dc"], ["#16245e", "#3f6be0", "#cfe0ff"], ["#7a1b38", "#e0678c", "#ffe1ea"]];
  const [JUMP, LEAVE, END] = [1.5, 3.7, 8.4];
  let start = -0.6;
  let sent = [];
  let look = 0;
  let tilt = 0;

  const cards = COLORS.map(([dark, light, hill], i) => {
    const fill = shape("linearGradient", { id: `photo${i}`, x1: 0, y1: 0, x2: 1, y2: 1 }, svg.querySelector("defs"));
    shape("stop", { offset: 0, "stop-color": dark }, fill);
    shape("stop", { offset: 1, "stop-color": light }, fill);
    const card = shape("g", { class: "photo" }, photos);
    shape("rect", { x: -9, y: -10.4, width: 18, height: 22, rx: 2.4, fill: "#000", opacity: 0.16 }, card);
    shape("rect", { x: -9, y: -11, width: 18, height: 22, rx: 2.4, fill: "#fff" }, card);
    shape("rect", { x: -7.4, y: -9.4, width: 14.8, height: 15, rx: 1.4, fill: `url(#photo${i})` }, card);
    shape("circle", { cx: 3.4, cy: -5.4, r: 1.7, fill: "#ffc94d" }, card);
    shape("path", { d: "M-7.4 2.4-3.2-2.8a.9.9 0 0 1 1.4 0L1.4 1.2 2.8-.4a.9.9 0 0 1 1.3 0L7.4 3.2v1a1.4 1.4 0 0 1-1.4 1.4H-6a1.4 1.4 0 0 1-1.4-1.4z", fill: hill }, card);
    shape("path", { d: "M-6.4 8.3H2", stroke: "#c9d3d0", "stroke-width": 1.5, "stroke-linecap": "round" }, card);
    card.addEventListener("click", (event) => {
      event.stopPropagation();
      const at = performance.now() / 1000 - start;
      if (at > JUMP + 0.9 && at < sent[i]) sent[i] = at;
    });
    return card;
  });
  const rows = cards.map((_, i) => shape("path", { d: `M39.5 ${68 + i * 4.6}h0`, stroke: i ? "#e5b59b" : "#ffb321" }, lines));
  const stars = Array.from({ length: 12 }, () => shape("circle", { r: 1, opacity: 0 }, sparks));
  const begin = (at) => { start = at; sent = cards.map((_, i) => LEAVE + i * 0.42); };
  const over = (value) => 1 + 2.7 * (value - 1) ** 3 + 1.7 * (value - 1) ** 2; // Shoots a little past its aim.

  function draw(time) {
    if (time - start > END) begin(time);
    const at = time - start;
    tilt += (look - tilt) * 0.07;
    const gone = soft(part(at, END - 0.5, END));
    link.querySelector("text").textContent = ADDRESS.slice(0, ceil(part(at, 0.2, 1.1) * ADDRESS.length)) + (at < 1.3 && at % 0.5 < 0.28 ? "|" : "");
    const press = thrown(part(at, 1.2, 1.5));
    link.setAttribute("transform", `translate(${(tilt * -1.2).toFixed(2)} ${(sin(time) * 0.6).toFixed(2)}) translate(50 11.5) scale(${(1 - press * 0.05).toFixed(3)}) translate(-50 -11.5)`);

    let landed = 0;
    cards.forEach((card, i) => {
      const angle = (i - 2) * 0.47;
      const out = over(part(at, JUMP + i * 0.1, JUMP + 0.8 + i * 0.1));
      const fly = soft(part(at, sent[i], sent[i] + 0.6));
      if (fly >= 1) landed++;
      const fanX = 50 + sin(angle) * 43 + tilt * (2 + i % 2);
      const fanY = 80 - cos(angle) * 44 + sin(time * 1.6 + i * 1.3) * 0.9;
      const x = (50 + (fanX - 50) * out) * (1 - fly) + 50 * fly;
      const y = (13 + (fanY - 13) * out) * (1 - fly) + 74 * fly - thrown(fly) * 9;
      const size = max(0, min(out, 1.15)) * (1 - fly * 0.5);
      card.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((angle * 26 + tilt * 3) * (1 - fly)).toFixed(2)}) scale(${size.toFixed(3)})`);
      card.setAttribute("opacity", (at < JUMP ? 0 : 1 - part(fly, 0.8, 1)).toFixed(2));
      card.style.pointerEvents = fly > 0 ? "none" : "";
    });

    const last = max(...sent) + 0.6;
    const done = part(at, last + 0.1, last + 0.5);
    const near = min(...sent.map((moment) => abs(at - moment - 0.62)));
    const bump = max(0, 1 - near * 6) * 0.04 + thrown(done) * 0.07;
    sheet.setAttribute("transform", `translate(${(50 + tilt * 1.5).toFixed(2)} ${(73 + gone * 14).toFixed(2)}) rotate(${(tilt * 2).toFixed(2)}) scale(${(1 + bump).toFixed(3)}) translate(-50 -73)`);
    sheet.setAttribute("opacity", (at < 0.5 ? soft(at / 0.5) : 1 - gone).toFixed(2));
    rows.forEach((row, i) => {
      const long = i < landed ? [18, 21, 15, 20, 11][i] : 0;
      row.setAttribute("d", `M39.5 ${68 + i * 4.6}h${long}`);
      row.setAttribute("opacity", i < landed ? 1 : 0);
    });
    count.setAttribute("opacity", landed ? 1 : 0);
    count.querySelector("text").textContent = done > 0 ? "" : numeral(landed);
    count.querySelector("path").setAttribute("opacity", done > 0 ? 1 : 0);
    // The clip out of the app's icon holds the finished pages together.
    const held = over(part(at, last, last + 0.45));
    clip.setAttribute("transform", `translate(37 ${(57 - (1 - held) * 26).toFixed(2)}) rotate(${((1 - held) * -30 - 5).toFixed(2)}) scale(.5) translate(-43 -52)`);
    clip.setAttribute("opacity", part(at, last, last + 0.15).toFixed(2));
    const burst = part(at, last + 0.1, last + 1.2);
    stars.forEach((star, i) => {
      const angle = i * TURN / stars.length;
      star.setAttribute("cx", (50 + cos(angle) * (20 + burst * 20)).toFixed(2));
      star.setAttribute("cy", (73 + sin(angle) * (22 + burst * 6)).toFixed(2));
      star.setAttribute("opacity", (burst > 0 && burst < 1 ? sin(burst * Math.PI) : 0).toFixed(2));
    });
  }

  addEventListener("pointermove", (event) => { look = (event.clientX / innerWidth - 0.5) * 2; }, { passive: true });
  svg.addEventListener("click", () => { if (!isStill) begin(performance.now() / 1000 - 0.9); });
  begin(performance.now() / 1000);
  if (isStill) draw(start + 3); else moving.add(draw);
}
maker(document.querySelector("#maker"));

// The folders lean towards the pointer.
for (const folder of document.querySelectorAll(".folders li")) {
  folder.addEventListener("pointermove", (event) => {
    const { left, width } = folder.getBoundingClientRect();
    folder.style.setProperty("--turn", `${(((event.clientX - left) / width - 0.5) * 12).toFixed(1)}deg`);
  }, { passive: true });
}

/** A page to try the highlighter, the pen and the notes on. Nothing of it is kept. */
function tryPage(section) {
  const paper = section.querySelector(".paper");
  const [marks, inks] = [section.querySelector(".marks"), section.querySelector(".inks")];
  const done = [];
  let tool = "marker";
  let color = "#ffd23f";
  let line = null;

  const choose = (button, name) => {
    for (const other of section.querySelectorAll(`[${name}][aria-pressed]`)) other.setAttribute("aria-pressed", String(other === button));
  };
  for (const button of section.querySelectorAll("button[data-tool]")) button.addEventListener("click", () => { tool = button.dataset.tool; choose(button, "data-tool"); });
  for (const button of section.querySelectorAll("button[data-color]")) button.addEventListener("click", () => { color = button.dataset.color; choose(button, "data-color"); });
  for (const button of section.querySelectorAll("button[data-theme]")) button.addEventListener("click", () => { paper.dataset.theme = button.dataset.theme; choose(button, "data-theme"); });
  section.querySelector("#undo").addEventListener("click", () => done.pop()?.remove());

  const place = (event) => {
    const { left, top } = paper.getBoundingClientRect();
    return [event.clientX - left, event.clientY - top];
  };
  const stroke = (isMarker) => shape("path", {
    fill: "none", stroke: isMarker ? color : `color-mix(in srgb, ${color} 62%, #14202e)`, "stroke-width": isMarker ? 22 : 3.4, "stroke-linecap": "round", "stroke-linejoin": "round",
  }, isMarker ? marks : inks);

  function note([x, y]) {
    const sticky = document.createElement("textarea");
    sticky.className = "sticky";
    sticky.rows = 2;
    sticky.placeholder = root.dataset.language === "bn" ? "এখানে লিখুন" : "Write here";
    sticky.setAttribute("aria-label", sticky.placeholder);
    sticky.style.background = color;
    sticky.style.left = `${max(8, min(x, paper.clientWidth - 178))}px`;
    sticky.style.top = `${max(8, min(y, paper.clientHeight - 84))}px`;
    paper.append(sticky);
    done.push(sticky);
    sticky.focus({ preventScroll: true });
  }

  paper.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".sticky") || event.button) return;
    event.preventDefault();
    if (document.activeElement?.closest(".paper")) document.activeElement.blur();
    if (tool === "note") { note(place(event)); return; }
    paper.setPointerCapture(event.pointerId);
    line = { id: event.pointerId, path: stroke(tool === "marker"), points: [place(event)] };
    done.push(line.path);
    line.path.setAttribute("d", `M${line.points[0].join(" ")}h.01`);
  });
  paper.addEventListener("pointermove", (event) => {
    if (line?.id !== event.pointerId) return;
    line.points.push(place(event));
    line.path.setAttribute("d", `M${line.points.map((point) => point.map((value) => value.toFixed(1)).join(" ")).join("L")}`);
  });
  for (const name of ["pointerup", "pointercancel"]) paper.addEventListener(name, () => { line = null; });

  // The first mark is drawn by itself as soon as the page is seen, to show what to do.
  function hint() {
    const text = [...paper.querySelectorAll("p")].find((p) => p.offsetParent);
    const height = parseFloat(getComputedStyle(text).lineHeight);
    const [x, y] = [text.offsetLeft + 4, text.offsetTop + height / 2];
    const path = stroke(true);
    done.push(path);
    const long = text.offsetWidth * 0.72;
    const began = performance.now() / 1000;
    const grow = (time) => {
      const share = isStill ? 1 : soft(part(time - began, 0.3, 1.5));
      path.setAttribute("d", `M${x} ${y}h${(long * share + 0.01).toFixed(1)}`);
      if (share >= 1) moving.delete(grow);
    };
    if (isStill) grow(0); else moving.add(grow);
  }
  let isSeen = false;
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    isSeen = true;
    if (!done.length) hint();
  }, { threshold: 0.5 }).observe(paper);

  // In the other language, or on a page of another width, the marks would lie beside their words.
  function renew() {
    for (const mark of done.splice(0)) mark.remove();
    if (isSeen) hint();
  }
  let width = paper.clientWidth;
  languageButton.addEventListener("click", renew);
  new ResizeObserver(() => {
    if (paper.clientWidth === width) return;
    width = paper.clientWidth;
    renew();
  }).observe(paper);
}
tryPage(document.querySelector(".try"));

// The number of the build is the version that people can compare: every newer one is higher.
// The page is complete without this line, so a failure needs no message.
fetch("https://api.github.com/repos/marufndc15/paperivo-site/releases/latest")
  .then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(String(answer.status)))))
  .then(({ tag_name: tag, assets }) => {
    const version = tag.replace(/^(v|paperivo-)/, "");
    const megabytes = (assets.find(({ name }) => name === "paperivo.apk").size / 1e6).toFixed(0);
    const line = document.querySelector("#release");
    line.querySelector("[lang=bn]").textContent = `ভার্সন ${version} · ${megabytes} MB · Android 10 বা নতুন`;
    line.querySelector("[lang=en]").textContent = `Version ${version} · ${megabytes} MB · Android 10 or newer`;
  })
  .catch(() => {});
