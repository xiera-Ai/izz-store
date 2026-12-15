(() => {
"use strict";
const T = window.IZZ_T, BASE = window.IZZ_PRODUCTS || [];
const SIZES = ["S", "M", "L", "XL", "XXL"];
const CATS = [
  { slug: "offers" },
  { slug: "tshirts", type: "تيشيرت" },
  { slug: "polo", type: "بولو" },
  { slug: "hoodies", type: "هودي" },
  { slug: "sweatshirts", type: "سويت شيرت" },
  { slug: "pants", type: "بنطلون" },
  { slug: "jackets", type: "جاكيت" }
];
const OFFER4 = "four-offer";
let WA = "905380718076";
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("izz:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("izz:" + k, JSON.stringify(v)); } catch {} }
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- state ---------- */
let lang = store.get("lang", null);
if (!T[lang]) lang = (navigator.language || "ar").slice(0, 2) === "tr" ? "tr" : (navigator.language || "").startsWith("en") ? "en" : "ar";
let theme = store.get("theme", "light");
let list = store.get("list", []);
let products = BASE.map(p => ({ ...p }));
const t = k => T[lang][k] ?? T.ar[k] ?? k;
const L = o => (o && (o[lang] || o.ar || o.en)) || "";
const count = (n, key) => {
  if (lang === "ar") { const f = { colors: ["لون واحد", "لونان", "ألوان", "لونًا"], items: ["قطعة واحدة", "قطعتان", "قطع", "قطعة"], models: ["موديل واحد", "موديلان", "موديلات", "موديلًا"] }[key];
    if (!f) return n.toLocaleString("ar-EG") + " " + t(key);
    return n === 1 ? f[0] : n === 2 ? f[1] : n.toLocaleString("ar-EG") + " " + (n <= 10 ? f[2] : f[3]); }
  const one = { en: { colors: "colour", items: "piece", models: "style" }, tr: { colors: "renk", items: "ürün", models: "model" } }[lang][key];
  return n + " " + (n === 1 ? one : t(key));
};
const N = n => lang === "ar" ? Number(n).toLocaleString("ar-EG") : String(n);
const fmt = n => (lang === "ar" ? Number(n).toLocaleString("ar-EG") : Number(n).toLocaleString(lang === "tr" ? "tr-TR" : "en-US")) + " ₺";
const visible = () => products.filter(p => !p.hidden && !p.deleted).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const byId = id => products.find(p => String(p.id) === String(id));
const groupsOf = arr => { const m = new Map(); arr.forEach(p => { if (!m.has(p.group)) m.set(p.group, []); m.get(p.group).push(p); }); return [...m.values()]; };
const inCat = (p, slug) => slug === "offers" ? (p.group === OFFER4 || (p.old && p.old > p.price)) : CATS.find(c => c.slug === slug)?.type === p.type;
const catOf = p => CATS.find(c => c.type === p.type)?.slug || "tshirts";

/* ---------- offers (same rules as the old store) ---------- */
function calc(lines) {
  let subtotal = 0; const summer = [], four = [];
  for (const { p, qty } of lines) {
    subtotal += p.price * qty;
    const target = p.group === OFFER4 ? four : ["تيشيرت", "بولو"].includes(p.type) ? summer : null;
    if (target) for (let i = 0; i < qty; i++) target.push(p.price);
  }
  const bundle = (prices, n, price) => { prices.sort((a, b) => b - a); let d = 0; for (let i = 0; i + n <= prices.length; i += n) { const s = prices.slice(i, i + n).reduce((a, b) => a + b, 0) - price; if (s > 0) d += s; } return d; };
  const discount = bundle(summer, 3, 1000) + bundle(four, 4, 999);
  return { subtotal, discount, total: subtotal - discount };
}

/* ---------- shell ---------- */
const app = $("#app");
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = t("dir");
  document.title = lang === "ar" ? "عز | IZZ متجر ملابس في تركيا" : lang === "tr" ? "IZZ | Türkiye'de giyim mağazası" : "IZZ | Clothing store in Türkiye";
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-t-label]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.tLabel)); });
  const logoSrc = lang === "ar" ? "logo/izz-ar-sticker.svg" : "logo/izz-la-sticker.svg";
  const logoW = lang === "ar" ? "logo/izz-ar-sticker-reversed.svg" : "logo/izz-la-sticker-reversed.svg";
  document.querySelectorAll(".logo-main").forEach(i => i.src = logoSrc);
  document.querySelectorAll(".logo-rev").forEach(i => i.src = logoW);
  document.querySelectorAll("#langMenu button").forEach(b => b.setAttribute("aria-checked", b.dataset.lang === lang));
  buildNav(); updateBadge();
}
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  $('meta[name="theme-color"]').content = theme === "dark" ? "#111111" : "#FFFFFF";
  $("#themeBtn").setAttribute("aria-label", t(theme === "dark" ? "themeLight" : "themeDark"));
}
function waPretty() {
  const d = String(WA);
  return d.startsWith("90") && d.length === 12 ? `+90 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : "+" + d;
}
function buildNav() {
  const counts = Object.fromEntries(CATS.map(c => [c.slug, visible().filter(p => inCat(p, c.slug)).length]));
  const cur = location.hash.split("/")[2];
  $("#drawerNav").innerHTML = `<ul>
    <li><a href="#/" style="transition-delay:.05s">${esc(t("home"))}</a></li>
    ${CATS.map((c, i) => `<li><a href="#/c/${c.slug}" ${cur === c.slug ? 'aria-current="page"' : ""} style="transition-delay:${.08 + i * .045}s">${esc(t(c.slug))}${c.slug === "offers" ? `<span class="tag">٤ بـ ٩٩٩ ₺</span>` : `<small class="num">${N(counts[c.slug])}</small>`}</a></li>`).join("")}
    <li><details class="d-contact" style="transition-delay:.42s"><summary>${esc(t("contact"))}</summary>
      <a class="d-link" href="https://www.instagram.com/izzstore.tr/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg><span><small>Instagram</small><b dir="ltr">@izzstore.tr</b></span></a>
      <a class="d-link" href="${waLink(t("waHello"))}" target="_blank" rel="noopener">${ICON_WA}<span><small>WhatsApp</small><b dir="ltr">${esc(waPretty())}</b></span></a>
    </details></li>
    <li><a href="#/orders" ${location.hash === "#/orders" ? 'aria-current="page"' : ""} style="transition-delay:.46s">${esc(t("myOrders"))}${myOrders.length ? `<small class="num">${N(myOrders.length)}</small>` : ""}</a></li></ul>
    <details class="d-how"><summary>${esc(t("stepsH"))}</summary><ol>${[1, 2, 3, 4].map(n => `<li><b class="num">${lang === "ar" ? "١٢٣٤"[n - 1] : n}</b><div><h3>${esc(t("s" + n + "h"))}</h3><p>${esc(t("s" + n + "p"))}</p></div></li>`).join("")}</ol></details>`;
  if (lang !== "ar") $("#drawerNav .tag") && ($("#drawerNav .tag").textContent = lang === "tr" ? "4 = 999 ₺" : "4 for 999 ₺");
}
const drawer = $("#drawer"), scrim = $("#scrim"), burger = $("#burger");
function setDrawer(open) {
  drawer.classList.toggle("open", open); scrim.classList.toggle("on", open);
  burger.setAttribute("aria-expanded", open); drawer.setAttribute("aria-hidden", !open); drawer.inert = !open;
  document.body.style.overflow = open ? "hidden" : "";
  if (open) setTimeout(() => $("#drawerClose").focus(), 60); else burger.focus({ preventScroll: true });
}
burger.addEventListener("click", () => setDrawer(!drawer.classList.contains("open")));
$("#drawerClose").addEventListener("click", () => setDrawer(false));
scrim.addEventListener("click", () => setDrawer(false));
drawer.addEventListener("click", e => { if (e.target.closest("a")) setDrawer(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (drawer.classList.contains("open")) setDrawer(false); closeLang(); } });

const langBtn = $("#langBtn"), langMenu = $("#langMenu");
function closeLang() { langMenu.classList.remove("open"); langBtn.setAttribute("aria-expanded", "false"); }
langBtn.addEventListener("click", e => { e.stopPropagation(); const o = !langMenu.classList.contains("open"); langMenu.classList.toggle("open", o); langBtn.setAttribute("aria-expanded", o); if (o) langMenu.querySelector('[aria-checked="true"]')?.focus(); });
document.addEventListener("click", e => { if (!e.target.closest(".lang")) closeLang(); });
document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => { lang = b.dataset.lang; store.set("lang", lang); closeLang(); applyLang(); applyTheme(); route(true); }));
$("#themeBtn").addEventListener("click", () => { theme = theme === "dark" ? "light" : "dark"; store.set("theme", theme); applyTheme(); });
document.querySelectorAll("[data-theme-toggle]").forEach(b => b.addEventListener("click", () => $("#themeBtn").click()));
{ const hdr = $(".hdr"); let ly = scrollY, tick = 0;
  const hs = () => { tick = 0; const y = Math.max(0, scrollY); hdr.classList.toggle("scrolled", y > 8);
    if (y <= 30 || $("#drawer").classList.contains("open")) { hdr.classList.remove("hide"); ly = y; return; }
    const d = y - ly; if (Math.abs(d) < 8) return; hdr.classList.toggle("hide", d > 0); ly = y; };
  addEventListener("scroll", () => { if (!tick) tick = requestAnimationFrame(hs); }, { passive: true }); }

/* ---------- list ---------- */
const listQty = () => list.reduce((a, l) => a + l.qty, 0);
function updateBadge(bump) {
  const b = $("#listBadge"), n = listQty();
  b.textContent = lang === "ar" ? n.toLocaleString("ar-EG") : n; b.classList.toggle("on", n > 0);
  if (bump) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
  $("#listBtn").setAttribute("aria-label", t("list") + " (" + n + ")");
}
function addToList(id, size, qty, fromImg) {
  const ex = list.find(l => String(l.id) === String(id) && l.size === size);
  if (ex) ex.qty += qty; else list.push({ id, size, qty });
  store.set("list", list);
  if (fromImg && !reduced) flyTo(fromImg);
  setTimeout(() => updateBadge(true), reduced ? 0 : 650);
  toast(`${t("added")} · <a href="#/list">${esc(t("view"))}</a>`);
}
function flyTo(img) {
  const r = img.getBoundingClientRect(), d = $("#listBtn").getBoundingClientRect();
  const f = document.createElement("img"); f.src = img.currentSrc || img.src; f.className = "fly"; f.alt = "";
  f.style.left = r.left + r.width / 2 - 35 + "px"; f.style.top = r.top + r.height / 2 - 44 + "px"; document.body.append(f);
  requestAnimationFrame(() => { f.style.transform = `translate(${d.left - r.left - r.width / 2 + 35}px,${d.top - r.top - r.height / 2 + 30}px) scale(.25) rotate(-20deg)`; f.style.opacity = ".2"; });
  setTimeout(() => f.remove(), 760);
}
let toastT;
function toast(html) { const el = $("#toast"); el.innerHTML = html; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 3200); }

/* ---------- components ---------- */
function priceHTML(p) { return `<div class="price"><span class="now num">${fmt(p.price)}</span>${p.old && p.old > p.price ? `<s class="num">${fmt(p.old)}</s>` : ""}</div>`; }
function offPct(p) { return p.old && p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0; }
function card(group, i = 0, sel) {
  const p = sel || group.find(x => !x.soldOut && !x.soon) || group[0], pct = offPct(p);
  const sws = group.slice(0, 6).map(v => `<button class="sw" type="button" data-sw="${esc(v.id)}" aria-label="${esc(L(v.c))}" aria-pressed="${v === p}"><img src="${esc(v.img)}" alt="" loading="lazy"></button>`).join("");
  const more = "";
  const flag = p.group === OFFER4 ? `<span class="flag">${lang === "ar" ? "٤ بـ ٩٩٩ ₺" : lang === "tr" ? "4 = 999 ₺" : "4 for 999 ₺"}</span>` : p.soon ? `<span class="flag">${esc(t("soon"))}</span>` : "";
  return `<article class="card rv rv-d${i % 4}" data-group="${esc(p.group)}">
    <div class="card-media">${pct && !flag ? `<span class="off num">−${N(pct)}%</span>` : ""}${flag}<img src="${esc(p.img)}" alt="${esc(L(p.g) + " — " + L(p.c))}" loading="lazy"></div>
    <div class="card-body"><h3 class="card-title">${esc(L(p.g))}</h3>${priceHTML(p)}
    <div class="swatches">${sws}${more}</div></div>
    <a class="cover" href="#/p/${esc(p.id)}" aria-label="${esc(L(p.g) + " — " + L(p.c))}"></a>
    ${group.some(v => !v.soldOut && !v.soon) ? `<button type="button" class="qa-btn" data-qa="${esc(p.group)}" aria-label="${esc(t("quickAdd") + ": " + L(p.g))}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4h2.6v6.6H20v2.6h-6.4V20H11v-6.8H4v-2.6h7z" fill="currentColor"/></svg></button>` : ""}</article>`;
}
/* ---------- quick add: colour, then size ---------- */
let qaLast = null;
function quickAdd(groupId, opener) {
  const group = visible().filter(p => p.group === groupId).sort((x, y) => (x.order || 0) - (y.order || 0));
  if (!group.length) return;
  qaLast = opener;
  const sh = $("#qa"), box = sh.querySelector(".qa-box");
  let pick = group.find(v => !v.soldOut && !v.soon) || null, size = null;
  const render = step => {
    const p = pick || group[0];
    box.innerHTML = `
      <div class="qa-head">
        <img src="${esc(p.img)}" alt="">
        <div><h2 id="qaT">${esc(L(p.g))}</h2>${priceHTML(p)}</div>
        <button type="button" class="qa-x" aria-label="${esc(t("close"))}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
      </div>
      <ol class="qa-steps" aria-label="${esc(t("quickAdd"))}"><li class="${step === 1 ? "on" : "done"}">${esc(t("color"))}</li><li class="${step === 2 ? "on" : ""}">${esc(t("size"))}</li></ol>
      ${step === 1 ? `
        <div class="qa-colors" role="radiogroup" aria-label="${esc(t("color"))}">${group.map(v => {
          const off = v.soldOut || v.soon;
          return `<button type="button" role="radio" class="qa-c" data-id="${esc(v.id)}" aria-checked="${v === pick}" ${off ? "disabled" : ""}><span class="qa-img"><img src="${esc(v.img)}" alt="" loading="lazy"></span><span>${esc(L(v.c))}</span>${off ? `<small>${esc(t(v.soon ? "soon" : "soldOut"))}</small>` : ""}</button>`;
        }).join("")}</div>
        <button type="button" class="btn qa-go" ${pick ? "" : "disabled"}>${esc(t("next"))}</button>` : `
        <div class="qa-picked"><span>${esc(t("color"))}:</span> <b>${esc(L(pick.c))}</b> <button type="button" class="link qa-back">${esc(t("change"))}</button></div>
        <div class="sizes qa-sizes" role="radiogroup" aria-label="${esc(t("size"))}">${SIZES.map(s => `<button type="button" role="radio" class="size" data-size="${s}" aria-checked="${s === size}" ${(pick.soldSizes || []).includes(s) ? "disabled" : ""}>${s}</button>`).join("")}</div>
        <p class="qa-msg" role="status"></p>
        <button type="button" class="btn qa-add" ${size ? "" : "disabled"}>${esc(t("add"))}</button>`}`;
    box.querySelector(".qa-x").onclick = closeQA;
    if (step === 1) {
      box.querySelectorAll(".qa-c").forEach(b => b.onclick = () => { pick = byId(b.dataset.id); size = null; render(2); });
      box.querySelector(".qa-go").onclick = () => pick && render(2);
      (box.querySelector(".qa-c[aria-checked=true]") || box.querySelector(".qa-c:not([disabled])"))?.focus();
    } else {
      box.querySelector(".qa-back").onclick = () => render(1);
      box.querySelectorAll(".size").forEach(b => b.onclick = () => {
        size = b.dataset.size;
        box.querySelectorAll(".size").forEach(x => x.setAttribute("aria-checked", x === b));
        box.querySelector(".qa-add").disabled = false;
      });
      box.querySelector(".qa-add").onclick = () => {
        if (!size) { box.querySelector(".qa-msg").textContent = t("sizeNeeded"); return; }
        const img = opener?.closest(".card")?.querySelector(".card-media img");
        closeQA(); addToList(pick.id, size, 1, img);
      };
      box.querySelector(".size:not([disabled])")?.focus();
    }
  };
  render(1);
  sh.hidden = false; requestAnimationFrame(() => sh.classList.add("open"));
  $("#app").inert = true; document.body.classList.add("lock");
}
function closeQA() {
  const sh = $("#qa"); if (sh.hidden) return;
  sh.classList.remove("open"); $("#app").inert = false; document.body.classList.remove("lock");
  setTimeout(() => { sh.hidden = true; }, reduced ? 0 : 320);
  qaLast?.focus?.();
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeQA(); });
document.addEventListener("click", e => { if (e.target.matches?.("[data-qa-close]")) closeQA(); });

function wireCards(root) {
  root.querySelectorAll(".qa-btn").forEach(b => b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); quickAdd(b.dataset.qa, b); }));
  root.querySelectorAll(".card").forEach(c => c.querySelectorAll(".sw").forEach(sw => sw.addEventListener("click", e => {
    e.preventDefault(); const p = byId(sw.dataset.sw); if (!p) return;
    c.querySelectorAll(".sw").forEach(s => s.setAttribute("aria-pressed", s === sw));
    const img = c.querySelector(".card-media img"); img.style.opacity = 0;
    setTimeout(() => { img.src = p.img; img.alt = L(p.g) + " — " + L(p.c); img.style.opacity = 1; }, 160);
    c.querySelector("a.cover").href = "#/p/" + p.id;
    c.querySelector(".price").outerHTML = priceHTML(p);
  })));
}
let io;
function reveal(root) {
  io?.disconnect();
  const els = root.querySelectorAll(".rv,.assemble");
  if (reduced || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
  io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: .12 });
  els.forEach(e => io.observe(e));
}
const ICON_WA = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.7-.3z"/></svg>`;
const waLink = text => `https://wa.me/${WA}${text ? "?text=" + encodeURIComponent(text) : ""}`;

/* ---------- views ---------- */
function home() {
  const pick = (ids, fb) => { const r = ids.map(byId).filter(p => p && !p.hidden && !p.deleted); return r.length >= 3 ? r.slice(0, 4) : visible().filter(fb).slice(0, 4); };
  let scenes = [
    { k: "h", items: pick([421, 423, 430, 422], p => p.type === "هودي"), href: "#/c/hoodies" },
    { k: "t", items: pick([102, 221, 104, 127], p => p.group === OFFER4), href: "#/c/offers" },
    { k: "s", items: pick([401, 402, 403, 405], p => p.type === "سويت شيرت"), href: "#/c/sweatshirts" }
  ];
  const st = (k, key) => {
    if (k === "t") return t(k + key);
    const type = k === "h" ? "هودي" : "سويت شيرت", items = visible().filter(p => p.type === type && !p.soon);
    if (!items.length) return t(k + key).replace(/\{\w+\}/g, "");
    const low = items.reduce((m, p) => p.price < m.price ? p : m), pct = Math.max(...items.map(offPct));
    const sale = low.old && low.old > low.price;
    const raw = sale ? t(k + key) : (T[lang][k + key + "N"] ?? T.ar[k + key + "N"] ?? t(k + key));
    const pctS = lang === "ar" ? N(pct) + "٪" : lang === "tr" ? "%" + pct : pct + "%";
    return raw.replace("{p}", fmt(low.price)).replace("{o}", sale ? fmt(low.old) : "").replace("{pct}", pctS);
  };
  const groups = groupsOf(visible());
  groups.sort((a, b) => (b[0].group === OFFER4) - (a[0].group === OFFER4));
  const band = t("band").concat(t("band")).map(s => `<span>${esc(s)}</span>`).join("");
  return `
  <section class="hero" aria-labelledby="h1" aria-roledescription="carousel">
    <div class="wrap">
      <div class="hc-stack" aria-live="polite">
        ${scenes.map((s, i) => `<div class="hero-copy hc${i === 0 ? " on" : ""}" data-i="${i}" ${i ? 'aria-hidden="true"' : ""}>
          <span class="chip">${esc(t(s.k + "Chip"))}</span>
          ${i === 0 ? `<h1 id="h1">` : `<p class="h1" role="heading" aria-level="2">`}<span class="big">${esc(t(s.k + "Big"))}</span><span class="sm">${esc(st(s.k, "Sm"))}</span>${i === 0 ? "</h1>" : "</p>"}
          <p>${esc(st(s.k, "P"))}</p>
          <div class="hero-ctas"><a class="btn" href="${s.href}" ${i ? 'tabindex="-1"' : ""}>${esc(t(s.k + "Cta"))}</a><a class="link" href="#collection" ${i ? 'tabindex="-1"' : ""}>${esc(t("heroCta2"))}</a></div>
        </div>`).join("")}
        <div class="hero-ctrl"><div class="dots">${scenes.map((s, i) => `<button type="button" class="dot" data-go="${i}" aria-label="${esc(t(s.k + "Big"))}" aria-pressed="${i === 0}"><i></i></button>`).join("")}</div>
        <button type="button" class="pause" id="heroPause" aria-label="${esc(t("pause"))}" aria-pressed="false"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path class="ps" d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor"/><path class="pl" d="M8 5l11 7-11 7z" fill="currentColor"/></svg></button></div>
      </div>
      <div class="hero-stage" aria-hidden="true">
        <div class="hero-slab"></div><div class="slab-shade"><div class="hero-slab ink"></div></div>
        ${scenes.map((s, i) => `<div class="set${i === 0 ? " on" : ""}" data-i="${i}">${s.items.map((p, j) => `<div class="tee t${j + 1}"><img src="${esc(p.img)}" alt=""></div>`).join("")}
          ${s.k === "t" ? `<div class="deal"><div class="deal-q"><b class="num">${lang === "ar" ? "٤" : "4"}</b><span>${esc(t("dealItems"))}</span></div><div class="deal-p"><small>${esc(t("dealFor"))}</small><b class="num">${lang === "ar" ? "٩٩٩" : "999"}</b><i>₺</i></div></div>` : `<div class="stamp"><div><b class="num">${esc(st(s.k, "Stamp"))}</b><span>${esc(st(s.k, "StampSub"))}</span></div></div>`}</div>`).join("")}
      </div>
    </div>
  </section>
  <div class="band" aria-label="${esc(t("offers"))}"><div class="band-track">${band}</div></div>
  <section class="sec" id="collection" aria-labelledby="colH">
    <div class="wrap">
      <div class="sec-head rv"><div><h2 id="colH">${esc(t("collectionH"))}</h2><p>${esc(t("collectionP"))}</p></div></div>
      <div class="grid">${groups.map((g, i) => card(g, i)).join("")}</div>
    </div>
  </section>
  <section class="sec brand" id="brand" aria-labelledby="brH">
    <div class="wrap">
      <div class="rv"><h2 id="brH">${esc(t("brandH"))}</h2><p>${esc(t("brandP1"))}</p><p>${esc(t("brandP2"))}</p></div>
      <div class="assemble" aria-hidden="true"><i class="piece p1"></i><i class="piece p2"></i><i class="piece p3"></i><img class="logo-final logo-rev" src="" alt=""></div>
    </div>
  </section>
  <section class="sec" id="how" aria-labelledby="stH">
    <div class="wrap"><div class="sec-head rv"><h2 id="stH">${esc(t("stepsH"))}</h2></div>
      <div class="steps">${[1, 2, 3, 4].map(n => `<div class="step rv rv-d${Math.min(n, 3)}"><b class="num">${lang === "ar" ? "١٢٣٤"[n - 1] : n}</b><h3>${esc(t("s" + n + "h"))}</h3><p>${esc(t("s" + n + "p"))}</p></div>`).join("")}</div></div>
  </section>
  ${contactSec()}`;
}
function contactSec() {
  return `<section class="sec contact" id="contact" aria-labelledby="ctH">
    <div class="wrap contact-in">
      <h2 id="ctH" class="rv"><span>${esc(lang === "ar" ? "عز" : "IZZ")}</span><span class="copy" aria-label="©">C</span></h2>
      <p class="rv rv-d1">${esc(t("slogan"))}</p>
      <a class="btn rv rv-d2" href="${waLink(t("waHello"))}" target="_blank" rel="noopener">${ICON_WA}${esc(t("contactCta"))}</a>
    </div>
  </section>`;
}
function category(slug, model) {
  if (!CATS.find(c => c.slug === slug)) return notFound();
  const items = visible().filter(p => inCat(p, slug));
  const groups = groupsOf(items);
  const shown = model ? groups.filter(g => g[0].group === model) : groups;
  const pills = groups.length > 1 ? `<div class="cat-pills" role="group" aria-label="${esc(t("models"))}"><a class="pill" href="#/c/${slug}" aria-pressed="${!model}">${esc(t("all"))}</a>${groups.map(g => `<a class="pill" href="#/c/${slug}/${esc(g[0].group)}" aria-pressed="${model === g[0].group}">${esc(L(g[0].g))}</a>`).join("")}</div>` : "";
  const offer = slug === "offers" ? `<div class="offer-box"><div><b>${esc(t("offer4"))}</b></div><div><b>${esc(t("offer3"))}</b></div></div>` : "";
  return `<section class="cat-hero"><div class="wrap"><div class="crumb"><a class="link" href="#/">${esc(t("home"))}</a> / ${esc(t(slug))}</div>
      <h1>${esc(t(slug))}</h1><p>${esc(t("catP")[slug])}</p>${offer}</div></section>
    <section class="sec" style="padding-top:36px"><div class="wrap">${pills}${shown.length ? `<div class="grid">${shown.flatMap(g => g.map(v => [g, v])).map(([g, v], i) => card(g, i, v)).join("")}</div>` : `<p class="empty">${esc(t("empty"))}</p>`}</div></section>`;
}
function product(id) {
  const p = byId(id); if (!p || p.hidden || p.deleted) return notFound();
  const sibs = visible().filter(x => x.group === p.group);
  const imgs = [p.img, ...(p.angles || [])];
  const pct = offPct(p), cat = catOf(p);
  const sizes = SIZES.map(s => `<button type="button" class="size" data-size="${s}" aria-pressed="false" ${p.soldOut || (p.soldSizes || []).includes(s) ? "disabled" : ""}>${s}</button>`).join("");
  const related = groupsOf(visible().filter(x => x.type === p.type && x.group !== p.group)).slice(0, 4);
  return `<section class="pdp"><div class="wrap">
    <div class="gallery">
      <div class="thumbs" role="group" aria-label="${esc(t("photo"))}">${imgs.map((src, i) => `<button type="button" data-src="${esc(src)}" aria-pressed="${i === 0}" aria-label="${esc(t("photo"))} ${i + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>
      <button class="stage" type="button" aria-label="${esc(t("zoom"))}"><img id="mainImg" src="${esc(p.img)}" alt="${esc(L(p.g) + " — " + L(p.c))}"></button>
      ${p.ai && imgs.length > 1 ? `<p class="ai-note">${esc(t("aiNote"))}</p>` : ""}
    </div>
    <div class="info">
      <div class="crumb"><a class="link" href="#/">${esc(t("home"))}</a> / <a class="link" href="#/c/${cat}">${esc(t(cat))}</a></div>
      <h1>${esc(L(p.g))} — ${esc(L(p.c))}</h1>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${priceHTML(p)}${pct ? `<span class="save num">${esc(t("save"))} ${N(pct)}%</span>` : ""}</div>
      <p class="desc">${esc(L(p.d))}</p>
      ${sibs.length > 1 ? `<div class="opt"><h2>${esc(t("color"))}: <span>${esc(L(p.c))}</span></h2><div class="big-sw">${sibs.map(s => `<a href="#/p/${esc(s.id)}" aria-current="${s.id === p.id}" aria-label="${esc(L(s.c))}"><img src="${esc(s.img)}" alt="" loading="lazy"></a>`).join("")}</div></div>` : ""}
      <div class="opt"><h2>${esc(t("size"))}</h2><div class="sizes" role="group" aria-label="${esc(t("size"))}">${sizes}</div></div>
      <div class="opt"><h2>${esc(t("qty"))}</h2><div class="qty"><button type="button" data-q="-1" aria-label="−">−</button><output id="qty" class="num">1</output><button type="button" data-q="1" aria-label="+">+</button></div></div>
      <div class="buy"><button class="btn" id="addBtn" type="button" ${p.soldOut || p.soon ? "disabled" : ""}>${esc(p.soldOut ? t("soldOut") : p.soon ? t("soon") : t("add"))}</button><a class="link" href="${waLink(t("waHello") + "\n" + L(p.g) + " — " + L(p.c))}" target="_blank" rel="noopener">${esc(t("waLabel"))}</a></div>
      <div class="msg" id="msg" role="status"></div>
      <ul class="perks"><li>${esc(t("perk1"))}</li><li>${esc(t("perk2"))}</li><li>${esc(t("perk3"))}</li></ul>
    </div></div></section>
    ${related.length ? `<section class="related"><div class="wrap"><div class="sec-head rv"><h2>${esc(t("more"))}</h2><a class="link" href="#/c/${cat}">${esc(t("seeAll"))}</a></div><div class="grid">${related.map((g, i) => card(g, i)).join("")}</div></div></section>` : ""}`;
}
function wireProduct(id) {
  const p = byId(id); if (!p) return;
  let size = null, qty = 1;
  const main = $("#mainImg"), stage = $(".stage");
  document.querySelectorAll(".thumbs button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".thumbs button").forEach(x => x.setAttribute("aria-pressed", x === b));
    stage.classList.remove("zoom"); main.style.opacity = 0; setTimeout(() => { main.src = b.dataset.src; main.style.opacity = 1; }, 150);
  }));
  stage.addEventListener("click", () => stage.classList.toggle("zoom"));
  stage.addEventListener("mousemove", e => { if (!stage.classList.contains("zoom")) return; const r = stage.getBoundingClientRect(); main.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; });
  document.querySelectorAll(".size").forEach(b => b.addEventListener("click", () => { size = b.dataset.size; document.querySelectorAll(".size").forEach(x => x.setAttribute("aria-pressed", x === b)); $("#msg").textContent = ""; }));
  document.querySelectorAll("[data-q]").forEach(b => b.addEventListener("click", () => { qty = Math.max(1, Math.min(20, qty + Number(b.dataset.q))); $("#qty").textContent = lang === "ar" ? qty.toLocaleString("ar-EG") : qty; }));
  $("#addBtn")?.addEventListener("click", () => {
    if (!size) { $("#msg").textContent = t("sizeNeeded"); document.querySelector(".sizes").animate?.([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(0)" }], { duration: 300 }); return; }
    addToList(p.id, size, qty, main);
  });
}
function listView() {
  const lines = list.map(l => ({ ...l, p: byId(l.id) })).filter(l => l.p && !l.p.deleted);
  if (!lines.length) return `<section class="list-page"><div class="wrap" style="display:block"><h1>${esc(t("listH"))}</h1><p class="empty">${esc(t("listEmpty"))}</p><a class="btn" href="#/">${esc(t("browse"))}</a></div></section>`;
  const c = calc(lines);
  return `<section class="list-page"><div class="wrap"><div><h1>${esc(t("listH"))}</h1>
    ${lines.map((l, i) => `<div class="line-item"><img src="${esc(l.p.img)}" alt=""><div><h3>${esc(L(l.p.g))} — ${esc(L(l.p.c))}</h3><small>${esc(t("size"))}: ${esc(l.size)} · <span class="num">${fmt(l.p.price)}</span></small><br><button class="rm" type="button" data-rm="${i}">${esc(t("remove"))}</button></div>
      <div class="qty"><button type="button" data-lq="${i}" data-d="-1" aria-label="−">−</button><output class="num">${lang === "ar" ? l.qty.toLocaleString("ar-EG") : l.qty}</output><button type="button" data-lq="${i}" data-d="1" aria-label="+">+</button></div></div>`).join("")}
    </div><aside class="summary"><div class="row"><span>${esc(t("subtotal"))}</span><span class="num">${fmt(c.subtotal)}</span></div>
    ${c.discount ? `<div class="row disc"><span>${esc(t("discount"))}</span><span class="num">−${fmt(c.discount)}</span></div>` : ""}
    <div class="row total"><span>${esc(t("total"))}</span><span class="num">${fmt(c.total)}</span></div>
    <p class="note">${esc(t("deliveryNote"))}</p>
    <form class="cust" id="custForm" novalidate>
      <h2>${esc(t("custH"))}</h2>
      <p class="note">${esc(t("latinHint"))}</p>
      <label>${esc(t("fName"))}<input name="name" autocomplete="name" maxlength="80" dir="ltr" lang="tr" placeholder="Ahmet Yilmaz" value="${esc(cust.name || "")}"></label>
      ${comboField("province", t("fProv"), cust.province, "Ankara")}
      ${comboField("district", t("fDist"), cust.district, "Keçiören", !cust.province)}
      <label>${esc(t("fAddr"))}<textarea name="address" autocomplete="street-address" maxlength="300" dir="ltr" lang="tr" rows="3" placeholder="Mahalle, Sokak, Bina No, Daire">${esc(cust.address || "")}</textarea></label>
      <label>${esc(t("fPhone"))}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" placeholder="+90 5xx xxx xx xx" value="${esc(cust.phone || "")}"></label>
      <p class="cust-err" id="custMsg" role="alert"></p>
      <button class="btn" id="sendWa" type="submit">${esc(t("sendOrder"))}</button>
    </form></aside></div></section>`;
}
let cust = store.get("cust", {});

/* ---------- province / district pickers ---------- */
let TR = null;
const loadTR = () => TR ? Promise.resolve(TR) : fetch("data/tr-districts.json?v=1").then(r => r.json()).then(d => {
  const co = new Intl.Collator("tr");
  TR = new Map(d.sort((a, b) => co.compare(a[0], b[0])).map(([p, ds]) => [p, [...ds].sort(co.compare)]));
  return TR;
});
const fold = v => String(v || "").toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
function comboField(name, label, value, ph, disabled) {
  const id = "cb-" + name;
  return `<div class="combo" data-combo="${name}"><label for="${id}">${esc(label)}</label>
    <div class="combo-box"><input id="${id}" name="${name}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off" spellcheck="false" maxlength="60" dir="ltr" lang="tr" placeholder="${esc(t("searchOr"))} ${esc(ph)}" value="${esc(value || "")}"${disabled ? " disabled" : ""}>
    <svg class="combo-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <ul class="combo-list" id="${id}-list" role="listbox" aria-label="${esc(label)}" hidden></ul></div>`;
}
function wireCombo(root, getOptions, onPick) {
  const input = root.querySelector("input"), ul = root.querySelector("ul");
  let items = [], active = -1;
  const close = () => { ul.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; };
  const setActive = i => {
    active = i; [...ul.children].forEach((li, j) => li.setAttribute("aria-selected", j === i));
    const li = ul.children[i]; if (li && li.id) { input.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
  };
  const show = () => {
    const all = getOptions(); if (!all.length) { close(); return; }
    const q = fold(input.value), cur = all.find(o => fold(o) === q);
    items = !q || cur ? all : [...all.filter(o => fold(o).startsWith(q)), ...all.filter(o => !fold(o).startsWith(q) && fold(o).includes(q))];
    ul.innerHTML = items.length ? items.map((o, i) => `<li id="${input.id}-o${i}" role="option" aria-selected="false" data-i="${i}"${cur === o ? ' class="cur"' : ""}>${esc(o)}</li>`).join("") : `<li class="none" aria-disabled="true">${esc(t("noMatch"))}</li>`;
    ul.hidden = false; input.setAttribute("aria-expanded", "true");
    if (cur) setActive(items.indexOf(cur)); else active = -1;
  };
  const pick = i => { const v = items[i]; if (v == null) return; input.value = v; input.removeAttribute("aria-invalid"); close(); onPick(v); };
  input.addEventListener("focus", show);
  input.addEventListener("click", show);
  input.addEventListener("input", () => { onPick(null, true); show(); });
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (ul.hidden) show(); setActive(Math.min(active + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(active - 1, 0)); }
    else if (e.key === "Enter" && !ul.hidden) { e.preventDefault(); pick(active >= 0 ? active : items.length === 1 ? 0 : -1); }
    else if (e.key === "Escape") close();
  });
  ul.addEventListener("mousedown", e => e.preventDefault());
  ul.addEventListener("click", e => { const li = e.target.closest("[data-i]"); if (li) pick(+li.dataset.i); });
  input.addEventListener("blur", () => {
    const m = getOptions().find(o => fold(o) === fold(input.value));
    if (m) { input.value = m; onPick(m, false, true); }
    setTimeout(close, 0);
  });
}

/* ---------- my orders (kept on this device) ---------- */
let myOrders = store.get("orders", []);
const rememberOrder = (code, phone) => { myOrders = [{ code, phone, at: Date.now() }, ...myOrders.filter(o => o.code !== code)].slice(0, 30); store.set("orders", myOrders); };
async function fetchMyOrders(entries) {
  const cfg = window.IZZ_SB || {}; if (!cfg.url || !cfg.key || !entries.length) return [];
  const byPhone = new Map(); entries.forEach(o => { const k = String(o.phone).replace(/\D/g, "").slice(-10); if (!byPhone.has(k)) byPhone.set(k, []); byPhone.get(k).push(o.code); });
  const res = await Promise.all([...byPhone].map(([phone, codes]) => fetch(cfg.url + "/rest/v1/rpc/my_orders", {
    method: "POST", headers: { apikey: cfg.key, "Content-Type": "application/json" }, body: JSON.stringify({ p_codes: codes, p_phone: phone })
  }).then(r => r.ok ? r.json() : null).catch(() => null)));
  if (res.every(r => r === null)) return null;
  return res.flat().filter(Boolean).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}
const ST_FLOW = ["new", "confirmed", "shipped", "done"];
function orderCard(o) {
  const items = Array.isArray(o.items) ? o.items : [];
  const name = it => { const p = byId(it.id); return p ? `${L(p.g)} — ${L(p.c)}` : (lang === "ar" ? it.name : it.name_en || it.name); };
  const step = ST_FLOW.indexOf(o.status), when = new Date(o.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  return `<article class="mo-card${o.status === "cancelled" ? " off" : ""}">
    <header><div><b dir="ltr" class="mo-code">${esc(o.code)}</b><small>${esc(when)}</small></div><span class="mo-st st-${esc(o.status)}">${esc(t("st_" + o.status))}</span></header>
    ${o.status !== "cancelled" ? `<ol class="mo-track" aria-label="${esc(t("st_" + o.status))}">${ST_FLOW.map((k, i) => `<li class="${i <= step ? "on" : ""}${i === step ? " now" : ""}"><i></i><span>${esc(t("st_" + k))}</span></li>`).join("")}</ol>` : ""}
    <ul class="mo-items">${items.map(it => `<li><img src="${esc(it.img || "")}" alt="" loading="lazy"><span>${esc(name(it))}<small>${esc(t("size"))}: ${esc(it.size)} · ×${N(it.qty)}</small></span></li>`).join("")}</ul>
    <footer><span>${esc(t("total"))}</span><b class="num">${fmt(o.total)}</b></footer></article>`;
}
function ordersView() {
  return `<section class="list-page mo"><div class="wrap" style="display:block"><h1>${esc(t("myOrders"))}</h1>
    <div id="moBody">${myOrders.length ? `<p class="empty" style="padding:20px 0">${esc(t("loading"))}</p>` : `<p class="empty" style="padding:20px 0 8px">${esc(t("noOrders"))}</p>`}</div>
    <form class="mo-find" id="moFind" novalidate><h2>${esc(t("findH"))}</h2><p class="note">${esc(t("findP"))}</p>
      <div class="mo-find-row"><label>${esc(t("orderNo"))}<input name="code" dir="ltr" maxlength="10" placeholder="IZZ-XXXXXX" autocomplete="off" spellcheck="false"></label>
      <label>${esc(t("fPhone"))}<input name="phone" type="tel" inputmode="tel" dir="ltr" maxlength="20" placeholder="+90 5xx xxx xx xx" value="${esc(cust.phone || "")}"></label>
      <button class="btn" type="submit">${esc(t("findBtn"))}</button></div><p class="cust-err" id="moMsg" role="alert"></p></form>
  </div></section>`;
}
async function wireOrders() {
  const body = $("#moBody"), form = $("#moFind");
  const draw = async () => {
    if (!myOrders.length) return;
    const rows = await fetchMyOrders(myOrders);
    if (!$("#moBody")) return;
    if (rows === null) { body.innerHTML = `<p class="empty" style="padding:20px 0">${esc(t("ordersFail"))}</p>`; return; }
    if (!rows.length) { body.innerHTML = `<p class="empty" style="padding:20px 0 8px">${esc(t("noOrders"))}</p>`; return; }
    const groups = [["moActive", rows.filter(o => ["new", "confirmed", "shipped"].includes(o.status))], ["moDone", rows.filter(o => o.status === "done")], ["moCancelled", rows.filter(o => o.status === "cancelled")]];
    body.innerHTML = groups.filter(([, g]) => g.length).map(([k, g]) => `<section class="mo-group"><h2>${esc(t(k))} <small class="num">${N(g.length)}</small></h2><div class="mo-grid">${g.map(orderCard).join("")}</div></section>`).join("");
  };
  draw();
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const code = form.code.value.trim().toUpperCase().replace(/\s/g, ""), phone = form.phone.value.trim();
    if (!/^IZZ-[A-Z0-9]{6}$/.test(code)) { $("#moMsg").textContent = t("badCode"); form.code.focus(); return; }
    if (!PHONE.test(phone)) { $("#moMsg").textContent = t("badPhone"); form.phone.focus(); return; }
    $("#moMsg").textContent = "";
    const rows = await fetchMyOrders([{ code, phone }]);
    if (!rows || !rows.length) { $("#moMsg").textContent = t("notFoundOrder"); return; }
    rememberOrder(code, phone); form.code.value = ""; draw();
  });
}
const LATIN_NAME = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-žçğıöşüÇĞİÖŞÜ .'-]+$/;
const LATIN_ADDR = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-žçğıöşüÇĞİÖŞÜ0-9 .,:;'\/#()\n-]+$/;
const PHONE = /^\+?[0-9 ()-]{10,20}$/;
function newCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return "IZZ-" + [...b].map(x => A[x % A.length]).join("");
}
function saveOrder(row) {
  const cfg = window.IZZ_SB || {};
  if (!cfg.url || !cfg.key) return Promise.resolve(false);
  return fetch(cfg.url + "/rest/v1/orders", {
    method: "POST",
    headers: { apikey: cfg.key, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(row)
  }).then(r => r.ok).catch(() => false);
}
function thanksView(code) {
  return `<section class="list-page"><div class="wrap" style="display:block"><h1>${esc(t("thanksH"))}</h1>
    <p class="thanks-code">${esc(t("orderNo"))}: <b dir="ltr">${esc(code)}</b></p>
    <p class="empty" style="padding:12px 0 28px">${esc(t("thanksP"))}</p><div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center"><a class="btn" href="#/orders">${esc(t("myOrders"))}</a><a class="link" href="#/">${esc(t("browse"))}</a></div></div></section>`;
}
function wireList() {
  document.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => { list.splice(+b.dataset.rm, 1); store.set("list", list); updateBadge(); render(); }));
  document.querySelectorAll("[data-lq]").forEach(b => b.addEventListener("click", () => { const i = +b.dataset.lq, l = list[i], d = +b.dataset.d; if (d < 0 && l.qty <= 1) list.splice(i, 1); else l.qty = Math.max(1, Math.min(20, l.qty + d)); store.set("list", list); updateBadge(); render(); }));
  const form = $("#custForm"); if (!form) return;
  const clean = v => v.replace(/\s+/g, " ").trim(), F = n => form.elements.namedItem(n);
  form.querySelectorAll("input,textarea").forEach(el => el.addEventListener("input", () => { el.removeAttribute("aria-invalid"); $("#custMsg").textContent = ""; }));
  const provBox = form.querySelector('[data-combo="province"]'), distBox = form.querySelector('[data-combo="district"]');
  loadTR().then(() => {
    wireCombo(provBox, () => [...TR.keys()], (v, typing, blur) => {
      const d = F("district");
      if (typing) { d.disabled = true; d.value = ""; return; }
      d.disabled = !v; if (v && !(TR.get(v) || []).includes(d.value)) d.value = "";
      if (v && !blur) setTimeout(() => d.focus(), 0);
    });
    wireCombo(distBox, () => TR.get(F("province").value) || [], () => {});
    if (F("province").value && !TR.has(F("province").value)) { F("province").value = ""; F("district").value = ""; F("district").disabled = true; }
  }).catch(() => {});
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const who = { name: clean(F("name").value), province: clean(F("province").value), district: clean(F("district").value), address: F("address").value.replace(/[ \t]+/g, " ").trim(), phone: clean(F("phone").value) };
    const bad = [];
    if (who.name.length < 2 || !LATIN_NAME.test(who.name)) bad.push(["name", who.name.length < 2 ? "needName" : "latinOnly"]);
    if (!TR || !TR.has(who.province)) bad.push(["province", "pickProv"]);
    else if (!(TR.get(who.province) || []).includes(who.district)) bad.push(["district", "pickDist"]);
    if (who.address.length < 5 || !LATIN_ADDR.test(who.address)) bad.push(["address", who.address.length < 5 ? "needAddr" : "latinOnly"]);
    if (!PHONE.test(who.phone)) bad.push(["phone", "badPhone"]);
    form.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid"));
    if (bad.length) { bad.forEach(([n]) => F(n).setAttribute("aria-invalid", "true")); $("#custMsg").textContent = t(bad[0][1]); F(bad[0][0]).focus(); return; }
    cust = who; store.set("cust", who);
    const lines = list.map(l => ({ ...l, p: byId(l.id) })).filter(l => l.p && !l.p.deleted);
    if (!lines.length) return;
    const c = calc(lines), code = newCode();
    const items = lines.map(l => ({ id: String(l.p.id), name: `${l.p.g?.ar || ""} — ${l.p.c?.ar || ""}`, name_en: `${l.p.g?.en || ""} — ${l.p.c?.en || ""}`, img: l.p.img, size: l.size, qty: l.qty, price: l.p.price }));
    const btn = $("#sendWa"); btn.disabled = true; btn.textContent = t("sending");
    const ok = await saveOrder({ code, customer_name: who.name, city: `${who.district} / ${who.province}`, province: who.province, district: who.district, address: who.address, phone: who.phone, items, subtotal: c.subtotal, discount: c.discount, total: c.total, lang });
    if (!ok) { btn.disabled = false; btn.textContent = t("sendOrder"); $("#custMsg").textContent = t("sendFail"); return; }
    rememberOrder(code, who.phone);
    list = []; store.set("list", list); updateBadge(); buildNav();
    app.innerHTML = `<div class="view">${thanksView(code)}</div>`; scrollTo(0, 0);
  });
}
function notFound() { return `<section class="cat-hero"><div class="wrap"><h1>404</h1><p>${esc(t("notFound"))}</p><p style="margin-top:20px"><a class="btn" href="#/">${esc(t("backHome"))}</a></p></div></section>`; }

/* ---------- hero rotation ---------- */
let heroTimer = null, heroPaused = false;
function wireHero() {
  clearInterval(heroTimer);
  const hero = $(".hero"); if (!hero) return;
  const copies = [...hero.querySelectorAll(".hc")], sets = [...hero.querySelectorAll(".set")], dots = [...hero.querySelectorAll(".dot")], stage = hero.querySelector(".hero-stage");
  let cur = 0, hover = false;
  const show = n => {
    if (n === cur) return;
    const prev = cur; cur = n;
    sets[prev].classList.add("out"); copies[prev].classList.add("out");
    setTimeout(() => {
      [sets[prev], copies[prev]].forEach(e => e.classList.remove("on", "out"));
      copies[prev].setAttribute("aria-hidden", "true"); copies[prev].querySelectorAll("a").forEach(x => x.tabIndex = -1);
      stage.classList.remove("re"); void stage.offsetWidth; stage.classList.add("re");
      sets[n].classList.add("on"); copies[n].classList.add("on"); copies[n].removeAttribute("aria-hidden"); copies[n].querySelectorAll("a").forEach(x => x.removeAttribute("tabindex"));
      dots.forEach((d, i) => d.setAttribute("aria-pressed", i === n));
    }, reduced ? 0 : 480);
  };
  const tick = () => { if (!heroPaused && !hover && !document.hidden) show((cur + 1) % sets.length); };
  heroTimer = setInterval(tick, 5600);
  dots.forEach(d => d.addEventListener("click", () => show(+d.dataset.go)));
  hero.addEventListener("pointerenter", () => hover = true); hero.addEventListener("pointerleave", () => hover = false);
  hero.addEventListener("focusin", () => hover = true); hero.addEventListener("focusout", () => hover = false);
  const pb = $("#heroPause");
  const setP = () => { pb.setAttribute("aria-pressed", heroPaused); pb.setAttribute("aria-label", t(heroPaused ? "play" : "pause")); hero.classList.toggle("paused", heroPaused); };
  if (reduced) heroPaused = true;
  setP(); pb.addEventListener("click", () => { heroPaused = !heroPaused; setP(); });
}

/* ---------- router ---------- */
let lastPath = null;
function render() {
  const parts = (location.hash.replace(/^#\/?/, "") || "").split("/");
  let html, after;
  if (!parts[0]) html = home();
  else if (parts[0] === "c") html = category(decodeURIComponent(parts[1] || ""), parts[2] && decodeURIComponent(parts[2]));
  else if (parts[0] === "p") { html = product(decodeURIComponent(parts[1])); after = () => wireProduct(decodeURIComponent(parts[1])); }
  else if (parts[0] === "list") { html = listView(); after = wireList; }
  else if (parts[0] === "orders") { html = ordersView(); after = wireOrders; }
  else if (parts[0] === "contact") { html = home(); after = () => setTimeout(() => $("#contact")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }), 80); }
  else html = notFound();
  app.innerHTML = `<div class="view">${html}</div>`;
  app.querySelectorAll(".logo-rev").forEach(i => i.src = lang === "ar" ? "logo/izz-ar-sticker-reversed.svg" : "logo/izz-la-sticker-reversed.svg");
  wireCards(app); reveal(app); after?.(); buildNav(); wireHero();
  document.body.classList.remove("ready"); void document.body.offsetWidth; document.body.classList.add("ready");
}
function route(force) {
  const path = location.hash;
  if (path.startsWith("#") && !path.startsWith("#/")) { const el = document.getElementById(path.slice(1)); if (el) { el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); return; } }
  const sameBase = lastPath !== null && lastPath.split("/").slice(0, 3).join("/") === path.split("/").slice(0, 3).join("/") && path.startsWith("#/c/");
  if (lastPath === null || force || reduced || sameBase) { lastPath = path; render(); if (!sameBase && !force) scrollTo(0, 0); return; }
  lastPath = path;
  const w = $("#wipe"); w.classList.remove("run"); void w.offsetWidth; w.classList.add("run");
  setTimeout(() => { render(); scrollTo(0, 0); app.focus({ preventScroll: true }); }, 330);
}
addEventListener("hashchange", () => route());

/* ---------- admin overrides from db (signed-in viewers) ---------- */
async function sbGet(path) {
  const cfg = window.IZZ_SB || {};
  if (!cfg.url || !cfg.key) return null;
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(cfg.url + "/rest/v1/" + path, { headers: { apikey: cfg.key }, signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(tm); }
}
function useCatalog(rows, wa) {
  if (Array.isArray(rows) && rows.length) products = rows.map(r => ({ angles: [], ...r.data, id: r.id, order: r.sort ?? r.data.order ?? 0 }));
  if (/^\d{8,15}$/.test(String(wa || ""))) WA = String(wa);
}
async function loadOverrides() {
  const [rows, set] = await Promise.all([sbGet("products?select=id,data,sort"), sbGet("settings?select=key,value")]);
  if (!rows) return;
  const wa = (set || []).find(s => s.key === "whatsapp")?.value;
  useCatalog(rows, wa); store.set("cat", { rows, wa, at: Date.now() });
  render(); buildNav();
}

/* ---------- start ---------- */
try { const c = store.get("cat", null); if (c && Date.now() - c.at < 7 * 864e5) useCatalog(c.rows, c.wa); } catch {}
applyTheme(); applyLang(); route(true);
document.body.classList.add("ready");
setTimeout(loadOverrides, 0);
})();
