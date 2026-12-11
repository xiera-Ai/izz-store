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
  $("#importBox").hidden = products.length > 0;
  draw();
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

const { data: { session } } = await sb.auth.getSession();
enter(session);
