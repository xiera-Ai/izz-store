import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
try { const th = localStorage.getItem("izz:theme"); if (th) document.documentElement.dataset.theme = JSON.parse(th); } catch {}

const cfg = window.IZZ_SB || {};
const status = (msg, warn) => { const s = $("#status"); s.textContent = msg; s.classList.toggle("warn", !!warn); };
if (!cfg.url || !cfg.key) {
  $("#loginView").hidden = true; $("#panel").hidden = false;
  status("قاعدة البيانات غير مربوطة بعد: أضف رابط المشروع والمفتاح في ملف config.js.", true);
  throw new Error("config missing");
}
const sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
const STORAGE = cfg.url + "/storage/v1/object/public/product-images/";
const okImg = u => typeof u === "string" && (/^img\/[\w.-]+$/.test(u) || (u.startsWith(STORAGE) && /^[\w./-]+$/.test(u.slice(STORAGE.length))));

let products = [], editing = null, newImg = null, isNew = false;
const byId = id => products.find(p => String(p.id) === String(id));
const toRow = p => { const { id, ...data } = p; return { id: String(id), data, sort: Math.round(+p.order || 0), updated_at: new Date().toISOString() }; };

/* ---------- sign in ---------- */
async function enter(session) {
  if (!session) { $("#loginView").hidden = false; $("#panel").hidden = true; $("#outBtn").hidden = true; return; }
  const { data: me, error } = await sb.from("admins").select("user_id").eq("user_id", session.user.id).maybeSingle();
  if (error || !me) {
    await sb.auth.signOut();
    $("#loginMsg").textContent = "هذا الحساب ليس له صلاحية إدارة المتجر.";
    return;
  }
  $("#loginView").hidden = true; $("#panel").hidden = false; $("#outBtn").hidden = false;
  $("#who").textContent = session.user.email || "";
  await load();
}
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target; $("#loginMsg").textContent = "";
  if (!f.reportValidity()) return;
  const btn = $("#loginBtn"); btn.disabled = true; btn.textContent = "جارٍ الدخول…";
  const { data, error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
  btn.disabled = false; btn.textContent = "دخول";
  f.password.value = "";
  if (error) { $("#loginMsg").textContent = "البريد أو كلمة المرور غير صحيحة."; return; }
  enter(data.session);
});
$("#outBtn").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });

/* ---------- load ---------- */
async function load() {
  status("جارٍ تحميل المنتجات…");
  const [{ data: rows, error }, { data: set }] = await Promise.all([
    sb.from("products").select("id,data,sort").order("sort"),
    sb.from("settings").select("key,value")
  ]);
  if (error) { status("تعذّر تحميل المنتجات: " + error.message, true); return; }
  products = (rows || []).map(r => ({ ...r.data, id: r.id, order: r.sort }));
  $("#wa").value = (set || []).find(s => s.key === "whatsapp")?.value || "905380718076";
  $("#importBox").hidden = products.length > 0 || $("#prodView").hidden;
  draw();
  loadOrders();
  status(products.length ? "متصل. أي تعديل تحفظه يظهر في المتجر لكل الزوار خلال ثوانٍ." : "قاعدة البيانات فارغة. انقل المنتجات الحالية إليها أولًا من الزر بالأسفل.", !products.length);
}

$("#importBtn").addEventListener("click", async () => {
  const base = window.IZZ_PRODUCTS || [];
  if (!base.length) return;
  const btn = $("#importBtn"); btn.disabled = true; btn.textContent = "جارٍ النقل…";
  const rows = base.map((p, i) => toRow({ ...p, order: p.order ?? i }));
  const { error } = await sb.from("products").upsert(rows);
  if (!error) await sb.from("settings").upsert({ key: "whatsapp", value: "905380718076", updated_at: new Date().toISOString() });
  btn.disabled = false; btn.textContent = "نقل المنتجات الحالية إلى قاعدة البيانات";
  if (error) { status("تعذّر النقل: " + error.message, true); return; }
  await load();
});

/* ---------- list ---------- */
function draw() {
  const q = $("#q").value.trim().toLowerCase(), cat = $("#cat").value;
  const list = products.filter(p => (!cat || p.type === cat) && (!q || [p.g?.ar, p.g?.en, p.g?.tr, p.c?.ar, p.c?.en, p.c?.tr].join(" ").toLowerCase().includes(q)));
  $("#count").textContent = list.length + " منتج";
  const rows = $("#rows"); rows.innerHTML = "";
  list.forEach(p => {
    const b = document.createElement("button"); b.type = "button"; b.className = "row-card";
    b.innerHTML = `<img src="${esc(okImg(p.img) ? p.img : "")}" alt=""><span><b>${esc(p.g?.ar)} — ${esc(p.c?.ar)}</b><small>${esc(p.type)} · ${esc(p.price)} ₺${p.old ? " (بدل " + esc(p.old) + ")" : ""}</small>${p.hidden ? '<br><span class="st">مخفي</span>' : ""}${p.soldOut ? '<br><span class="st">نفد</span>' : ""}${p.soon ? '<br><span class="st">قريبًا</span>' : ""}</span>`;
    b.addEventListener("click", () => open(p.id));
    rows.append(b);
  });
}
$("#q").addEventListener("input", draw); $("#cat").addEventListener("change", draw);

/* ---------- edit ---------- */
function open(id) {
  const f = $("#form"); editing = id; newImg = null; isNew = !byId(id);
  const p = byId(id) || { id, g: {}, c: {}, d: {}, type: "تيشيرت", group: "", price: 350, img: "", soldSizes: [], order: 0 };
  $("#dlgH").textContent = isNew ? "منتج جديد" : "تعديل المنتج";
  for (const k of ["ar", "en", "tr"]) { f["g_" + k].value = p.g?.[k] || ""; f["c_" + k].value = p.c?.[k] || ""; f["d_" + k].value = p.d?.[k] || ""; }
  f.type.value = p.type; f.group.value = p.group || ""; f.price.value = p.price; f.old.value = p.old || ""; f.order.value = p.order ?? 0;
  f.hidden.checked = !!p.hidden; f.soldOut.checked = !!p.soldOut; f.soon.checked = !!p.soon;
  f.querySelectorAll('[name="sz"]').forEach(c => c.checked = (p.soldSizes || []).includes(c.value));
  $("#fImg").src = okImg(p.img) ? p.img : ""; $("#formMsg").textContent = ""; $("#upMsg").textContent = "";
  $("#delBtn").hidden = isNew; $("#fFile").value = "";
  $("#dlg").showModal();
}
$("#cancelBtn").addEventListener("click", () => $("#dlg").close());
$("#newBtn").addEventListener("click", () => open("n" + Date.now()));

$("#fFile").addEventListener("change", async e => {
  const file = e.target.files[0]; if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { $("#upMsg").textContent = "يجب أن تكون الصورة بصيغة JPG أو PNG أو WEBP."; return; }
  if (file.size > 5 * 1024 * 1024) { $("#upMsg").textContent = "حجم الصورة أكبر من ٥ ميجا."; return; }
  $("#upMsg").textContent = "جارٍ رفع الصورة…";
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
  const path = `${String(editing).replace(/[^\w-]/g, "")}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from("product-images").upload(path, file, { cacheControl: "31536000", contentType: file.type });
  if (error) { $("#upMsg").textContent = "تعذّر رفع الصورة: " + error.message; return; }
  newImg = STORAGE + path; $("#fImg").src = newImg;
  $("#upMsg").textContent = "رُفعت الصورة. اضغط «حفظ التعديلات».";
});

$("#form").addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target;
  if (!f.reportValidity()) return;
  const cur = byId(editing) || {};
  const img = newImg || cur.img;
  if (!okImg(img)) { $("#formMsg").textContent = "أضف صورة للمنتج أولًا."; return; }
  const price = Math.round(+f.price.value), old = f.old.value ? Math.round(+f.old.value) : null;
  if (old !== null && old <= price) { $("#formMsg").textContent = "يجب أن يكون السعر قبل الخصم أكبر من السعر الحالي، أو اتركه فارغًا."; return; }
  const p = {
    ...cur, id: String(editing),
    g: { ar: f.g_ar.value.trim(), en: f.g_en.value.trim(), tr: f.g_tr.value.trim() },
    c: { ar: f.c_ar.value.trim(), en: f.c_en.value.trim(), tr: f.c_tr.value.trim() },
    d: { ar: f.d_ar.value.trim(), en: f.d_en.value.trim(), tr: f.d_tr.value.trim() },
    type: f.type.value, group: f.group.value.trim(), price, old,
    order: f.order.value === "" ? 0 : Math.round(+f.order.value),
    hidden: f.hidden.checked, soldOut: f.soldOut.checked, soon: f.soon.checked,
    soldSizes: [...f.querySelectorAll('[name="sz"]:checked')].map(c => c.value), img,
    angles: newImg ? [] : (cur.angles || [])
  };
  delete p.deleted;
  $("#saveBtn").disabled = true; $("#formMsg").textContent = "جارٍ الحفظ…";
  const { error } = await sb.from("products").upsert(toRow(p));
  $("#saveBtn").disabled = false;
  if (error) { $("#formMsg").textContent = "تعذّر الحفظ: " + error.message; return; }
  if (isNew) products.unshift(p); else Object.assign(cur, p);
  $("#dlg").close(); draw(); status("حُفظ المنتج. التعديل ظاهر الآن في المتجر.");
});

let delArm = 0;
$("#delBtn").addEventListener("click", async () => {
  if (Date.now() - delArm > 4000) { delArm = Date.now(); $("#delBtn").textContent = "اضغط مرة أخرى للتأكيد"; setTimeout(() => $("#delBtn").textContent = "حذف المنتج", 4000); return; }
  const { error } = await sb.from("products").delete().eq("id", String(editing));
  if (error) { $("#formMsg").textContent = "تعذّر الحذف: " + error.message; return; }
  products = products.filter(p => String(p.id) !== String(editing));
  $("#dlg").close(); draw(); status("حُذف المنتج من المتجر.");
});

$("#settingsForm").addEventListener("submit", async e => {
  e.preventDefault(); const v = $("#wa").value.trim();
  if (!/^\d{8,15}$/.test(v)) { $("#waMsg").textContent = "اكتب الرقم بالأرقام فقط مع رمز الدولة، مثل 905xxxxxxxxx."; return; }
  const { error } = await sb.from("settings").upsert({ key: "whatsapp", value: v, updated_at: new Date().toISOString() });
  $("#waMsg").textContent = error ? "تعذّر الحفظ: " + error.message : "حُفظ الرقم.";
});

/* ---------- tabs ---------- */
function tab(which) {
  const ord = which === "ord";
  $("#tabOrd").setAttribute("aria-selected", ord); $("#tabProd").setAttribute("aria-selected", !ord);
  $("#ordView").hidden = !ord; $("#prodView").hidden = ord;
  $("#importBox").hidden = ord || products.length > 0;
  try { localStorage.setItem("izz:admTab", which); } catch {}
}
$("#tabOrd").addEventListener("click", () => tab("ord"));
$("#tabProd").addEventListener("click", () => tab("prod"));
try { if (localStorage.getItem("izz:admTab") === "prod") tab("prod"); else tab("ord"); } catch { tab("ord"); }

/* ---------- orders ---------- */
const ST = { new: "جديد", confirmed: "تم التأكيد", shipped: "تم الشحن", done: "تم التسليم", cancelled: "ملغي" };
let orders = [], ordTimer = null;
const dt = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
const telDigits = p => String(p || "").replace(/[^\d+]/g, "");
const waDigits = p => { let d = String(p || "").replace(/\D/g, ""); if (d.startsWith("0")) d = "90" + d.slice(1); if (d.length === 10 && d.startsWith("5")) d = "90" + d; return d; };

async function loadOrders(quiet) {
  if (!quiet) $("#ocount").textContent = "جارٍ التحميل…";
  const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) {
    $("#ocount").textContent = "";
    $("#orders").innerHTML = `<div class="status warn">${/relation|does not exist|schema cache/i.test(error.message) ? "جدول الطلبات غير موجود بعد. شغّل ملف supabase/orders.sql مرة واحدة في Supabase من SQL Editor." : "تعذّر تحميل الطلبات: " + esc(error.message)}</div>`;
    return;
  }
  orders = data || [];
  drawOrders();
}
function drawOrders() {
  const q = $("#oq").value.trim().toLowerCase(), st = $("#ost").value;
  const list = orders.filter(o => (!st || o.status === st) && (!q || [o.code, o.customer_name, o.phone, o.city, o.address].join(" ").toLowerCase().includes(q)));
  const n = orders.filter(o => o.status === "new").length;
  $("#newCount").hidden = !n; $("#newCount").textContent = n;
  $("#ocount").textContent = list.length + " طلب";
  const box = $("#orders");
  if (!list.length) { box.innerHTML = `<div class="status">${orders.length ? "لا توجد طلبات بهذا البحث." : "لا توجد طلبات بعد. أي طلب يرسله عميل من السلة سيظهر هنا."}</div>`; return; }
  box.innerHTML = list.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    return `<article class="order${o.status === "new" ? " is-new" : ""}" data-id="${esc(o.id)}">
      <div>
        <h3><span class="code" dir="ltr">${esc(o.code)}</span><span class="st${o.status === "new" ? " st-new" : ""}" style="display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;background:var(--surface)">${esc(ST[o.status] || o.status)}</span><span class="when">${esc(dt.format(new Date(o.created_at)))}</span></h3>
        <dl>
          <dt>الاسم</dt><dd dir="ltr" style="text-align:right">${esc(o.customer_name)}</dd>
          <dt>المنطقة</dt><dd dir="ltr" style="text-align:right">${esc(o.district && o.province ? o.district + " / " + o.province : o.city)}</dd>
          <dt>العنوان</dt><dd dir="ltr" style="text-align:right">${esc(o.address)}</dd>
          <dt>التليفون</dt><dd dir="ltr" style="text-align:right">${esc(o.phone)}</dd>
        </dl>
        <div class="contact-links"><a href="tel:${esc(telDigits(o.phone))}">اتصال</a><a href="https://wa.me/${esc(waDigits(o.phone))}?text=${encodeURIComponent("Merhaba " + o.customer_name + ", IZZ siparişiniz " + o.code)}" target="_blank" rel="noopener">واتساب</a><button class="link" type="button" data-copy style="min-height:40px">نسخ بيانات الشحن</button></div>
      </div>
      <div>
        <ul class="items">${items.map(it => `<li><img src="${esc(okImg(it.img) ? it.img : "")}" alt=""><span><b>${esc(it.name)}</b><br><small>المقاس ${esc(it.size)} · ×${esc(it.qty)} · ${esc(it.price)} ₺</small></span></li>`).join("")}</ul>
        ${o.discount ? `<div class="sum" style="font-weight:500"><span>خصم العروض</span><span>−${esc(o.discount)} ₺</span></div>` : ""}
        <div class="sum"><span>الإجمالي</span><span>${esc(o.total)} ₺</span></div>
      </div>
      <div class="ctl">
        <label>الحالة <select data-status>${Object.entries(ST).map(([k, v]) => `<option value="${k}"${k === o.status ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        <input data-note placeholder="ملاحظة داخلية (لا يراها العميل)" maxlength="500" value="${esc(o.admin_note || "")}" style="flex:1;min-width:180px;min-height:44px;border:1.5px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;background:var(--bg);color:var(--fg)">
        <button class="btn ghost" type="button" data-save-note>حفظ الملاحظة</button>
        <button class="danger" type="button" data-del>حذف الطلب</button>
        <span class="err" data-msg role="status"></span>
      </div>
    </article>`;
  }).join("");
}
$("#oq").addEventListener("input", drawOrders); $("#ost").addEventListener("change", drawOrders);
$("#orefresh").addEventListener("click", () => loadOrders());
async function patchOrder(id, patch, msgEl) {
  const { error } = await sb.from("orders").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) { msgEl.textContent = "تعذّر الحفظ: " + error.message; return false; }
  Object.assign(orders.find(o => o.id === id) || {}, patch); return true;
}
const delArmO = new Map();
$("#orders").addEventListener("click", async e => {
  const card = e.target.closest(".order"); if (!card) return;
  const id = card.dataset.id, o = orders.find(x => x.id === id), msg = card.querySelector("[data-msg]");
  if (e.target.closest("[data-copy]")) {
    try { await navigator.clipboard.writeText([o.customer_name, o.phone, o.city, o.address].join("\n")); msg.textContent = "نُسخت البيانات."; } catch { msg.textContent = "تعذّر النسخ."; }
  } else if (e.target.closest("[data-save-note]")) {
    if (await patchOrder(id, { admin_note: card.querySelector("[data-note]").value.trim() || null }, msg)) msg.textContent = "حُفظت الملاحظة.";
  } else if (e.target.closest("[data-del]")) {
    const b = e.target.closest("[data-del]");
    if (Date.now() - (delArmO.get(id) || 0) > 4000) { delArmO.set(id, Date.now()); b.textContent = "اضغط مرة أخرى للتأكيد"; setTimeout(() => b.textContent = "حذف الطلب", 4000); return; }
    const { error } = await sb.from("orders").delete().eq("id", id);
    if (error) { msg.textContent = "تعذّر الحذف: " + error.message; return; }
    orders = orders.filter(x => x.id !== id); drawOrders();
  }
});
$("#orders").addEventListener("change", async e => {
  const sel = e.target.closest("[data-status]"); if (!sel) return;
  const card = sel.closest(".order");
  if (await patchOrder(card.dataset.id, { status: sel.value }, card.querySelector("[data-msg]"))) drawOrders();
});
// Check for new orders every minute while the panel is open and visible.
ordTimer = setInterval(() => { if (!document.hidden && !$("#panel").hidden) loadOrders(true); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("#panel").hidden) loadOrders(true); });

const { data: { session } } = await sb.auth.getSession();
enter(session);
