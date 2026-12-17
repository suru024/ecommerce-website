/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "Database" = browser localStorage (falls back to memory if the browser blocks it)
let STORAGE_OK = true;
try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); } catch (e) { STORAGE_OK = false; }
const mem = {};
const store = STORAGE_OK ? localStorage : {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; }
};
const DB = {
  get(k, d) { try { const v = JSON.parse(store.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { store.setItem(k, JSON.stringify(v)); }
};
if (!STORAGE_OK) {
  const b = document.createElement('div');
  b.style.cssText = 'background:#dc2626;color:#fff;padding:10px;text-align:center;font-size:14px';
  b.textContent = 'Browser storage is blocked, so data will not be saved. Open this site from its https:// link in Chrome (not from the Files app).';
  document.body.prepend(b);
}

// Validates a form and shows a clear message instead of failing silently
function ok(form) {
  if (form.checkValidity()) return true;
  const bad = form.querySelector(':invalid');
  toast((bad.placeholder || bad.name) + ': ' + (bad.validationMessage || 'invalid'), false);
  return false;
}

/* ---------- Seed data (runs once) ---------- */
if (!DB.get('users')) DB.set('users', [{ id: 1, name: 'Admin', email: 'admin@shop.com', password: 'admin123', role: 'admin', createdAt: new Date().toISOString() }]);
if (!DB.get('orders')) DB.set('orders', []);
if (!DB.get('products')) DB.set('products', [
  { id: 1, name: 'Wireless Earbuds', price: 1499, description: 'Bluetooth 5.3, 20h battery life', image: '🎧', stock: 25 },
  { id: 2, name: 'Smart Watch', price: 2999, description: 'Heart-rate and sleep tracking', image: '⌚', stock: 15 },
  { id: 3, name: 'Backpack', price: 899, description: 'Water-resistant, 25L laptop bag', image: '🎒', stock: 40 },
  { id: 4, name: 'Running Shoes', price: 1999, description: 'Lightweight and breathable', image: '👟', stock: 30 }
]);

/* ---------- UI helpers ---------- */
function toast(msg, ok = true) {
  const t = document.createElement('div');
  t.className = 'toast ' + (ok ? 'ok' : 'err');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
const emojiOf = p => (p.image && !p.image.startsWith('http') ? p.image : '🛍️');
const pic = p => p.image && p.image.startsWith('http')
  ? `<img src="${esc(p.image)}" alt="">` : `<div class="emoji">${esc(emojiOf(p))}</div>`;

/* ---------- Auth ---------- */
const currentUser = () => DB.get('users', []).find(u => u.id === DB.get('session'));

// Protects a page + builds the navbar. Returns the user, or null (and redirects) if not allowed.
function guard(role) {
  const u = currentUser();
  if (!u || u.role !== role) { location.href = role === 'admin' ? 'admin-login.html' : 'login.html'; return null; }
  const links = role === 'admin'
    ? [['admin.html', 'Dashboard'], ['add-product.html', 'Add Product'], ['admin-orders.html', 'Orders'], ['customers.html', 'Customers']]
    : [['dashboard.html', 'Shop'], ['cart.html', 'Cart'], ['orders.html', 'My Orders']];
  $('#nav').innerHTML = `<b>🛒 ShopEasy${role === 'admin' ? ' Admin' : ''}</b>` +
    links.map(l => `<a href="${l[0]}">${l[1]}</a>`).join('') + `<a href="#" id="logout">Logout (${esc(u.name)})</a>`;
  $('#logout').onclick = e => { e.preventDefault(); localStorage.removeItem('session'); location.href = role === 'admin' ? 'admin-login.html' : 'login.html'; };
  return u;
}

/* ---------- Cart ---------- */
function cartView(uid) {
  const products = DB.get('products', []);
  const items = DB.get('cart_' + uid, []).map(c => ({ product: products.find(p => p.id === c.id), qty: c.qty })).filter(i => i.product);
  return { items, total: items.reduce((s, i) => s + i.product.price * i.qty, 0) };
}
function addToCart(id) {
  const u = currentUser();
  const p = DB.get('products', []).find(x => x.id === id);
  const cart = DB.get('cart_' + u.id, []);
  const c = cart.find(x => x.id === id);
  if ((c ? c.qty : 0) + 1 > p.stock) return toast('Not enough stock', false);
  c ? c.qty++ : cart.push({ id, qty: 1 });
  DB.set('cart_' + u.id, cart);
  toast('Added to cart');
}
function removeFromCart(id) {
  const u = currentUser();
  DB.set('cart_' + u.id, DB.get('cart_' + u.id, []).filter(c => c.id !== id));
}
