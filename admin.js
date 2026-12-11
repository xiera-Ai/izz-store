(() => {
"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
try { const th = localStorage.getItem("izz:theme"); if (th) document.documentElement.dataset.theme = JSON.parse(th); } catch {}
let db = null, assets = null, products = (window.IZZ_PRODUCTS || []).map(p => ({ ...p })), editing = null, newImg = null;
const byId = id => products.find(p => String(p.id) === String(id));
const status = (msg, warn) => { const s = $("#status"); s.textContent = msg; s.classList.toggle("warn", !!warn); };
const okImg = u => typeof u === "string" && (/^img\/[\w.-]+$/.test(u) || /^\/_blob\/[\w-]+$/.test(u));

function draw() {
  const q = $("#q").value.trim().toLowerCase(), cat = $("#cat").value;
  const list = products.filter(p => !p.deleted && (!cat || p.type === cat) && (!q || [p.g?.ar, p.g?.en, p.c?.ar, p.c?.en].join(" ").toLowerCase().includes(q)));
  $("#count").textContent = list.length + " منتج";
  const rows = $("#rows"); rows.innerHTML = "";
  list.forEach(p => {
    const b = document.createElement("button"); b.type = "button"; b.className = "row-card";
    b.innerHTML = `<img src="${esc(okImg(p.img) ? p.img : "")}" alt=""><span><b>${esc(p.g?.ar)} — ${esc(p.c?.ar)}</b><small>${esc(p.type)} · ${esc(p.price)} ₺${p.old ? " (بدل " + esc(p.old) + ")" : ""}</small>${p.hidden ? '<br><span class="st">مخفي</span>' : ""}${p.soldOut ? '<br><span class="st">نفد</span>' : ""}</span>`;
    b.addEventListener("click", () => open(p.id));
    rows.append(b);
  });
}
function open(id) {
  const f = $("#form"); editing = id; newImg = null;
  const p = byId(id) || { id, g: {}, c: {}, d: {}, type: "تيشيرت", group: "", price: 350, img: "", soldSizes: [] };
  $("#dlgH").textContent = byId(id) ? "تعديل المنتج" : "منتج جديد";
  for (const k of ["ar", "en", "tr"]) { f["g_" + k].value = p.g?.[k] || ""; f["c_" + k].value = p.c?.[k] || ""; f["d_" + k].value = p.d?.[k] || ""; }
  f.type.value = p.type; f.group.value = p.group; f.price.value = p.price; f.old.value = p.old || ""; f.order.value = p.order ?? "";
  f.hidden.checked = !!p.hidden; f.soldOut.checked = !!p.soldOut; f.soon.checked = !!p.soon;
  f.querySelectorAll('[name="sz"]').forEach(c => c.checked = (p.soldSizes || []).includes(c.value));
  $("#fImg").src = okImg(p.img) ? p.img : ""; $("#formMsg").textContent = ""; $("#upMsg").textContent = "";
  $("#delBtn").hidden = !byId(id); $("#saveBtn").disabled = !db;
  $("#dlg").showModal();
}
$("#cancelBtn").addEventListener("click", () => $("#dlg").close());
$("#newBtn").addEventListener("click", () => open("n" + Date.now()));
$("#q").addEventListener("input", draw); $("#cat").addEventListener("change", draw);
$("#fFile").addEventListener("change", async e => {
  const file = e.target.files[0]; if (!file) return;
  if (!assets) { $("#upMsg").textContent = "رفع الصور متاح للمالك والمحرّرين فقط."; return; }
  $("#upMsg").textContent = "جارٍ الرفع…";
  try { const r = await assets.upload(file); newImg = "/_blob/" + r.id; $("#fImg").src = newImg; $("#upMsg").textContent = "رُفعت الصورة. اضغط حفظ التعديلات."; }
  catch (err) { $("#upMsg").textContent = (err && err.message) || "تعذّر رفع الصورة."; }
});
$("#form").addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target;
  if (!db) { $("#formMsg").textContent = "الحفظ غير متاح: افتح اللوحة وأنت مسجّل الدخول بحساب المالك."; return; }
  if (!f.reportValidity()) return;
  const cur = byId(editing) || {};
  const img = newImg || cur.img;
  if (!okImg(img)) { $("#formMsg").textContent = "أضف صورة للمنتج أولًا."; return; }
  const data = {
    g: { ar: f.g_ar.value.trim(), en: f.g_en.value.trim(), tr: f.g_tr.value.trim() },
    c: { ar: f.c_ar.value.trim(), en: f.c_en.value.trim(), tr: f.c_tr.value.trim() },
    d: { ar: f.d_ar.value.trim(), en: f.d_en.value.trim(), tr: f.d_tr.value.trim() },
    type: f.type.value, group: f.group.value.trim(), price: Math.round(+f.price.value), old: f.old.value ? Math.round(+f.old.value) : null,
    order: f.order.value === "" ? 0 : Math.round(+f.order.value),
    hidden: f.hidden.checked, soldOut: f.soldOut.checked, soon: f.soon.checked,
    soldSizes: [...f.querySelectorAll('[name="sz"]:checked')].map(c => c.value), img, deleted: false
  };
  if (newImg) data.angles = []; else if (cur.angles) data.angles = cur.angles;
  $("#saveBtn").disabled = true; $("#formMsg").textContent = "جارٍ الحفظ…";
  try {
    await db.doc("products/" + editing).set(data);
    if (byId(editing)) Object.assign(byId(editing), data); else products.unshift({ id: editing, ...data });
    $("#dlg").close(); draw(); status("حُفظ المنتج. التعديل ظاهر الآن في المتجر.");
  } catch (err) { $("#formMsg").textContent = "تعذّر الحفظ: " + ((err && err.message) || "خطأ غير معروف"); }
  finally { $("#saveBtn").disabled = false; }
});
let delArm = 0;
$("#delBtn").addEventListener("click", async () => {
  if (!db) return;
  if (Date.now() - delArm > 4000) { delArm = Date.now(); $("#delBtn").textContent = "اضغط مرة أخرى للتأكيد"; setTimeout(() => $("#delBtn").textContent = "حذف المنتج", 4000); return; }
  try { await db.doc("products/" + editing).set({ ...(byId(editing) || {}), deleted: true }); byId(editing).deleted = true; $("#dlg").close(); draw(); status("حُذف المنتج من المتجر."); }
  catch (err) { $("#formMsg").textContent = "تعذّر الحذف: " + ((err && err.message) || ""); }
});
$("#settingsForm").addEventListener("submit", async e => {
  e.preventDefault(); const v = $("#wa").value.trim();
  if (!/^\d{8,15}$/.test(v)) { $("#waMsg").textContent = "اكتب الرقم بالأرقام فقط مع رمز الدولة، مثل 905xxxxxxxxx."; return; }
  if (!db) { $("#waMsg").textContent = "الحفظ غير متاح الآن."; return; }
  try { await db.doc("settings/site").set({ whatsapp: v }); $("#waMsg").textContent = "حُفظ الرقم."; } catch (err) { $("#waMsg").textContent = "تعذّر الحفظ."; }
});
$("#exportBtn").addEventListener("click", () => {
  const out = products.filter(p => !p.deleted);
  navigator.clipboard.writeText("window.IZZ_PRODUCTS=" + JSON.stringify(out) + ";").then(() => status("نُسخت بيانات المنتجات. الصقها في ملف data.js عند نقل الموقع إلى استضافة أخرى."), () => status("تعذّر النسخ.", true));
});

draw();
(async () => {
  const timer = new Promise(r => setTimeout(r, 12000));
  try {
    db = await Promise.race([window.claude?.use?.("db"), timer]) || null;
    assets = await Promise.race([window.claude?.use?.("assets"), new Promise(r => setTimeout(r, 4000))]) || null;
    if (!db) { status("لا يمكن الاتصال بقاعدة البيانات. افتح هذه الصفحة من رابط Claude وأنت مسجّل الدخول بحساب المالك.", true); return; }
    const snap = await Promise.race([db.collection("products").get(), timer]);
    if (!snap) { status("تأخر تحميل البيانات. أعد فتح الصفحة.", true); return; }
    snap.docs.forEach(d => { const v = d.data(); const cur = byId(d.id); if (cur) Object.assign(cur, v); else products.push({ id: d.id, ...v }); });
    const s = await db.doc("settings/site").get(); if (s.exists) $("#wa").value = s.data().whatsapp || "";
    if (!$("#wa").value) $("#wa").value = "905380718076";
    draw(); status("متصل. أي تعديل تحفظه يظهر في المتجر مباشرة." + (assets ? "" : " رفع الصور غير متاح لحسابك."));
  } catch (err) { status("تعذّر تحميل البيانات: " + ((err && err.message) || ""), true); }
})();
})();
