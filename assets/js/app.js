'use strict';
/* Artfolio – Online Portfolio for Artists & Creatives (vanilla JS, localStorage backend) */
const CATS = ['Painting', 'Digital Art', 'Photography', 'Illustration', 'Sculpture', 'Design'];
const $ = (s, e = document) => e.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const sha = async t => {
  if (!crypto.subtle) return btoa(t);
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
};
const PAL = [['#ff9a9e', '#fad0c4', '#6a3093'], ['#a1c4fd', '#c2e9fb', '#1d2b64'], ['#f6d365', '#fda085', '#7b2d26'], ['#84fab0', '#8fd3f4', '#134e5e'], ['#fbc2eb', '#a6c1ee', '#42275a'], ['#ffecd2', '#fcb69f', '#3a1c71']];
function art(n) {
  const p = PAL[n % PAL.length];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 450'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${p[0]}'/><stop offset='1' stop-color='${p[1]}'/></linearGradient></defs><rect width='600' height='450' fill='url(#g)'/><circle cx='${150 + n * 37 % 300}' cy='${120 + n * 53 % 150}' r='${70 + n * 11 % 60}' fill='${p[2]}' opacity='.55'/><rect x='${300 + n * 29 % 150}' y='${200 + n * 17 % 80}' width='180' height='180' rx='24' fill='#fff' opacity='.3' transform='rotate(${n * 23 % 40} 400 300)'/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
const resize = f => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => { const i = new Image(); i.onload = () => {
    const k = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    ok(c.toDataURL('image/jpeg', .8)); }; i.onerror = no; i.src = r.result; };
  r.onerror = no; r.readAsDataURL(f);
});

/* ---------- data layer ---------- */
let db, me = null;
const F = { q: '', cat: 'All', sort: 'new', favs: false };
let EDIT = null;
const save = () => { try { localStorage.setItem('artfolio_db', JSON.stringify(db)); return true; } catch { toast('Storage full – use a smaller image.'); return false; } };
const user = id => db.users.find(u => u.id === id);
const work = id => db.works.find(w => w.id === id);
const likes = id => db.likes.filter(l => l.w === id).length;
const isAdmin = () => me && me.role === 'admin';

async function seed() {
  const U = (id, name, email, pw, role, bio) => sha(pw).then(h => ({ id, name, email, pw: h, role, bio, site: '' }));
  const users = await Promise.all([
    U('u0', 'Admin', 'admin@artfolio.com', 'admin123', 'admin', 'Site moderator.'),
    U('u1', 'Maya Rao', 'maya@demo.com', 'demo123', 'artist', 'Painter exploring colour, memory and monsoon light.'),
    U('u2', 'Arjun Mehta', 'arjun@demo.com', 'demo123', 'artist', 'Street and landscape photographer based in Punjab.'),
    U('u3', 'Sana Kapoor', 'sana@demo.com', 'demo123', 'artist', 'Digital illustrator and brand designer.')]);
  const W = (i, owner, title, cat, tags, year, desc) => ({ id: 'w' + i, owner, title, cat, tags, year, desc, img: art(i), created: Date.now() - i * 864e5 });
  db = { users, likes: [{ u: 'u2', w: 'w1' }, { u: 'u3', w: 'w1' }, { u: 'u1', w: 'w3' }], comments: [{ id: 'c1', w: 'w1', u: 'u2', text: 'The colour palette is stunning.', t: Date.now() }],
    works: [W(1, 'u1', 'Monsoon Dusk', 'Painting', ['oil', 'sunset'], 2025, 'Oil on canvas inspired by evenings after heavy rain.'),
      W(2, 'u1', 'Quiet Courtyard', 'Painting', ['acrylic', 'architecture'], 2024, 'A study of shadows in an old haveli.'),
      W(3, 'u2', 'Fields at Dawn', 'Photography', ['landscape', 'film'], 2026, 'Mustard fields wrapped in early morning mist.'),
      W(4, 'u2', 'Chai Stop', 'Photography', ['street', 'people'], 2025, 'A roadside moment captured on the highway.'),
      W(5, 'u3', 'Neon Koi', 'Digital Art', ['procreate', 'fish'], 2026, 'Glowing koi in a night pond.'),
      W(6, 'u3', 'Bloom Brand Kit', 'Design', ['branding', 'logo'], 2026, 'Identity system for a flower studio.'),
      W(7, 'u3', 'Tiny Astronaut', 'Illustration', ['kids', 'space'], 2025, 'Children\'s book spread.'),
      W(8, 'u1', 'Clay Figures', 'Sculpture', ['clay', 'figure'], 2024, 'Hand-built terracotta series.')] };
  save();
}
async function init() {
  try { db = JSON.parse(localStorage.getItem('artfolio_db')); } catch { db = null; }
  if (!db) await seed();
  me = user(localStorage.getItem('artfolio_me')) || null;
  addEventListener('hashchange', render); render();
}

/* ---------- helpers ---------- */
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }
const go = h => { location.hash === h ? render() : location.hash = h; };
const card = w => `<article class="card"><button class="thumb" data-act="open" data-id="${w.id}" aria-label="Open ${esc(w.title)}"><img src="${w.img}" alt="${esc(w.title)}, ${esc(w.cat)} by ${esc(user(w.owner)?.name)}" loading="lazy"></button>
<div class="cb"><span class="chip">${esc(w.cat)}</span><h3>${esc(w.title)}</h3><p class="muted">by <a href="#/artist/${w.owner}">${esc(user(w.owner)?.name || 'Unknown')}</a></p>
<p class="muted">♥ ${likes(w.id)} &nbsp; 💬 ${db.comments.filter(c => c.w === w.id).length}</p></div></article>`;
const grid = list => list.length ? list.map(card).join('') : '<div class="empty">No work found. Try a different search or filter.</div>';

/* ---------- views ---------- */
function nav() {
  const p = location.hash;
  const a = (h, t) => `<a href="${h}" class="${p === h ? 'on' : ''}">${t}</a>`;
  $('#nav').innerHTML = a('#/', 'Gallery') + a('#/artists', 'Artists') + a('#/about', 'About us') + a('#/contact', 'Contact') +
    (me ? a('#/dashboard', 'My portfolio') + (isAdmin() ? a('#/admin', 'Admin') : '') + `<button data-act="logout">Log out (${esc(me.name.split(' ')[0])})</button>` : a('#/login', 'Log in / Register')) + (document.documentElement.dataset.theme === 'dark' ? '<button class="theme" data-act="theme" aria-label="Switch to light mode">☀️ Light</button>' : '<button class="theme" data-act="theme" aria-label="Switch to dark mode">🌙 Dark</button>');
}
function home() {
  return `<section class="hero"><h1>Your work deserves a wall.</h1><p>Build a portfolio, upload your pieces and let visitors browse, like and comment. No account needed to look around.</p>
  ${me ? '<a class="btn" href="#/dashboard">Add new work</a>' : '<a class="btn" href="#/login">Create your portfolio</a>'}</section>
  <section class="bar" aria-label="Search and filter"><input id="q" type="search" placeholder="Search title, tag or artist" aria-label="Search works" value="${esc(F.q)}">
  <select id="cat" aria-label="Category"><option>All</option>${CATS.map(c => `<option ${F.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
  <select id="sort" aria-label="Sort by"><option value="new" ${F.sort === 'new' ? 'selected' : ''}>Newest</option><option value="liked" ${F.sort === 'liked' ? 'selected' : ''}>Most liked</option><option value="az" ${F.sort === 'az' ? 'selected' : ''}>A–Z</option></select>
  ${me ? `<label><input type="checkbox" id="favs" ${F.favs ? 'checked' : ''}>My favorites</label>` : ''}</section><div id="grid" class="grid"></div>`;
}
function fillGrid() {
  const g = $('#grid'); if (!g) return;
  const q = F.q.toLowerCase();
  let l = db.works.filter(w => (F.cat === 'All' || w.cat === F.cat) &&
    (!q || [w.title, w.desc, w.tags.join(' '), user(w.owner)?.name].join(' ').toLowerCase().includes(q)) &&
    (!F.favs || db.likes.some(x => x.w === w.id && x.u === me?.id)));
  l.sort((a, b) => F.sort === 'liked' ? likes(b.id) - likes(a.id) : F.sort === 'az' ? a.title.localeCompare(b.title) : b.created - a.created);
  g.innerHTML = grid(l);
}
function artists() {
  return `<h1>Artists</h1><div class="artists">${db.users.filter(u => u.role === 'artist').map(u => `<div class="panel"><div class="avatar" aria-hidden="true">${esc(u.name[0])}</div><h3><a href="#/artist/${u.id}">${esc(u.name)}</a></h3><p class="muted">${esc(u.bio || '')}</p><p class="muted">${db.works.filter(w => w.owner === u.id).length} works</p></div>`).join('')}</div>`;
}
function artist(id) {
  const u = user(id); if (!u) return '<div class="empty">Artist not found.</div>';
  return `<div class="panel"><div class="avatar" aria-hidden="true">${esc(u.name[0])}</div><h1>${esc(u.name)}</h1><p>${esc(u.bio || '')}</p>${u.site ? `<a href="${esc(u.site)}" target="_blank" rel="noopener noreferrer">${esc(u.site)}</a>` : ''}</div>
  <div class="grid">${grid(db.works.filter(w => w.owner === id))}</div>`;
}
function login() {
  if (me) return go('#/dashboard'), '';
  return `<div class="two"><form class="panel" data-form="login" novalidate><h2>Log in</h2>
  <label for="le">Email</label><input id="le" type="email" required autocomplete="email"><label for="lp">Password</label><input id="lp" type="password" required autocomplete="current-password">
  <p class="err" role="alert"></p><button class="btn">Log in</button><p class="muted">Demo: maya@demo.com / demo123</p></form>
  <form class="panel" data-form="register" novalidate><h2>Create account</h2>
  <label for="rn">Full name</label><input id="rn" required autocomplete="name"><label for="re">Email</label><input id="re" type="email" required autocomplete="email">
  <label for="rp">Password (min 6 characters)</label><input id="rp" type="password" required minlength="6" autocomplete="new-password">
  <p class="err" role="alert"></p><button class="btn">Register as artist</button></form></div>`;
}
function dashboard() {
  if (!me) return go('#/login'), '';
  const w = EDIT ? work(EDIT) : null, mine = db.works.filter(x => x.owner === me.id);
  return `<h1>My portfolio</h1><div class="two"><div>
  <form class="panel" data-form="work" novalidate><h2>${w ? 'Edit work' : 'Add new work'}</h2>
  <label for="wt">Title</label><input id="wt" required maxlength="80" value="${esc(w?.title)}">
  <label for="wc">Category</label><select id="wc">${CATS.map(c => `<option ${w?.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
  <label for="wy">Year</label><input id="wy" type="number" min="1900" max="2100" value="${w?.year || new Date().getFullYear()}">
  <label for="wg">Tags (comma separated)</label><input id="wg" value="${esc(w?.tags.join(', '))}">
  <label for="wd">Description</label><textarea id="wd" rows="3" maxlength="500">${esc(w?.desc)}</textarea>
  <label for="wi">Image ${w ? '(leave empty to keep current)' : '(optional – a generated cover is used if empty)'}</label><input id="wi" type="file" accept="image/*">
  <p class="err" role="alert"></p><div class="acts"><button class="btn">${w ? 'Save changes' : 'Publish work'}</button>${w ? '<button type="button" class="btn alt" data-act="cancel">Cancel</button>' : ''}</div></form>
  <form class="panel" data-form="profile" novalidate><h2>Profile</h2><label for="pn">Name</label><input id="pn" required value="${esc(me.name)}">
  <label for="pb">Bio</label><textarea id="pb" rows="3" maxlength="300">${esc(me.bio)}</textarea><label for="ps">Website</label><input id="ps" type="url" placeholder="https://" value="${esc(me.site)}">
  <p class="err" role="alert"></p><button class="btn">Save profile</button></form></div>
  <div class="panel"><h2>Your works (${mine.length})</h2>${mine.map(x => `<div class="row"><img src="${x.img}" alt=""><div class="grow"><b>${esc(x.title)}</b><div class="muted">${esc(x.cat)} · ♥ ${likes(x.id)}</div></div>
  <div class="acts"><button class="btn alt sm" data-act="edit" data-id="${x.id}">Edit</button><button class="btn del sm" data-act="delwork" data-id="${x.id}">Delete</button></div></div>`).join('') || '<div class="empty">Nothing here yet. Add your first piece.</div>'}</div></div>`;
}
function admin() {
  if (!isAdmin()) return '<div class="empty">Admins only.</div>';
  return `<h1>Moderation</h1><div class="stats"><div><b>${db.users.length}</b>Users</div><div><b>${db.works.length}</b>Works</div><div><b>${db.comments.length}</b>Comments</div><div><b>${db.likes.length}</b>Likes</div></div>
  <div class="panel tbl"><h2>Users</h2><table><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>${db.users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td><td>${u.role === 'admin' ? '' : `<button class="btn del sm" data-act="deluser" data-id="${u.id}">Remove</button>`}</td></tr>`).join('')}</table></div>
  <div class="panel tbl"><h2>Works</h2><table><tr><th>Title</th><th>Artist</th><th></th></tr>${db.works.map(w => `<tr><td>${esc(w.title)}</td><td>${esc(user(w.owner)?.name)}</td><td><button class="btn del sm" data-act="delwork" data-id="${w.id}">Delete</button></td></tr>`).join('')}</table></div>
  <div class="panel tbl"><h2>Comments</h2><table>${db.comments.map(c => `<tr><td>${esc(c.text)}</td><td>${esc(user(c.u)?.name)}</td><td><button class="btn del sm" data-act="delcmt" data-id="${c.id}">Delete</button></td></tr>`).join('') || '<tr><td>No comments.</td></tr>'}</table></div>${msgPanel()}`;
}

function about() {
  return `<section class="hero"><h1>About Artfolio</h1><p>Artfolio is a home on the web for artists and creatives. Many creators rely on scattered social posts or static pages that are hard to update and hard to discover. We built one place to organise your work and share it.</p></section>
  <div class="team" style="margin-bottom:1.2rem"><div class="panel"><h3>For artists</h3><p class="muted">Create a profile, upload work with categories and tags, and edit it any time.</p></div>
  <div class="panel"><h3>For visitors</h3><p class="muted">Browse, search and filter by category, like pieces and leave feedback.</p></div>
  <div class="panel"><h3>For the community</h3><p class="muted">Admins moderate content so the gallery stays friendly and safe.</p></div></div>
  <div class="panel"><h2>Our mission</h2><p>Make it simple for any creator to show their work professionally and get honest feedback from people who care about art.</p></div>
  <div class="panel"><h2>Team TriX</h2><p class="muted">Built as a CA1 project with HTML, CSS and JavaScript.</p>
  <div class="team"><div><b>Member 1</b><div class="muted">Reg. No. 12612496</div></div><div><b>Member 2</b><div class="muted">Reg. No. 12610856</div></div><div><b>Member 3</b><div class="muted">Reg. No. 12614911</div></div></div></div>`;
}
function contact() {
  return `<h1>Contact us</h1><div class="two"><div class="panel info"><h2>Get in touch</h2>
  <p><b>Email</b><a href="mailto:contact@artfolio.com">contact@artfolio.com</a></p>
  <p><b>Phone</b><a href="tel:+919876543210">+91 98765 43210</a></p>
  <p><b>Address</b>Artfolio Studio, Team TriX, India</p>
  <p><b>Hours</b>Monday to Friday, 10 am to 6 pm</p></div>
  <form class="panel" data-form="contact" novalidate><h2>Send a message</h2>
  <label for="cn">Name</label><input id="cn" required autocomplete="name"><label for="ce">Email</label><input id="ce" type="email" required autocomplete="email">
  <label for="cm">Message</label><textarea id="cm" rows="4" maxlength="800" required></textarea>
  <p class="err" role="alert"></p><button class="btn">Send message</button></form></div>`;
}
const msgPanel = () => {
  const m = JSON.parse(localStorage.getItem('artfolio_msgs') || '[]');
  return `<div class="panel"><h2>Contact messages (${m.length})</h2>${m.map(x => `<div class="cmt"><b>${esc(x.n)}</b> · <a href="mailto:${esc(x.e)}">${esc(x.e)}</a><p class="muted">${esc(x.m)}</p></div>`).join('') || '<p class="muted">No messages yet.</p>'}</div>`;
};
function render() {
  const [, p, a] = (location.hash.slice(1) || '/').split('/');
  $('#app').innerHTML = p === 'artists' ? artists() : p === 'artist' ? artist(a) : p === 'login' ? login() : p === 'dashboard' ? dashboard() : p === 'admin' ? admin() : p === 'about' ? about() : p === 'contact' ? contact() : home();
  nav(); $('#nav').classList.remove('open'); fillGrid();
}

/* ---------- work modal ---------- */
function showWork(id) {
  const w = work(id), d = $('#dlg'); if (!w) return;
  const liked = me && db.likes.some(l => l.w === id && l.u === me.id), cs = db.comments.filter(c => c.w === id);
  d.innerHTML = `<div class="dbody"><button class="btn alt sm close" data-act="close" aria-label="Close">✕ Close</button><h2>${esc(w.title)}</h2>
  <p class="muted">by <a href="#/artist/${w.owner}" data-act="close">${esc(user(w.owner)?.name)}</a> · ${esc(w.cat)} · ${w.year}</p>
  <img class="big" src="${w.img}" alt="${esc(w.title)}"><p>${esc(w.desc)}</p><p>${w.tags.map(t => `<span class="chip">#${esc(t)}</span>`).join('')}</p>
  <div class="acts"><button class="btn ${liked ? '' : 'alt'}" data-act="like" data-id="${id}" aria-pressed="${!!liked}">♥ ${liked ? 'Liked' : 'Like'} (${likes(id)})</button>
  ${me && (isAdmin() || me.id === w.owner) ? `<button class="btn del" data-act="delwork" data-id="${id}">Delete</button>` : ''}</div>
  <h3 style="margin-top:1.2rem">Feedback (${cs.length})</h3>${cs.map(c => `<div class="cmt"><b>${esc(user(c.u)?.name || 'Deleted user')}</b><p class="muted">${esc(c.text)}</p>${isAdmin() || me?.id === c.u ? `<button class="btn alt sm" data-act="delcmt" data-id="${c.id}" data-w="${id}">Delete</button>` : ''}</div>`).join('')}
  ${me ? `<form data-form="comment" data-id="${id}" novalidate><label for="ct">Leave feedback</label><textarea id="ct" rows="2" maxlength="300" required></textarea><p class="err" role="alert"></p><button class="btn sm">Post comment</button></form>` : '<p class="muted"><a href="#/login" data-act="close">Log in</a> to like or comment.</p>'}</div>`;
  if (!d.open) d.showModal();
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, id } = b.dataset, need = () => { if (!me) { $('#dlg').close(); go('#/login'); toast('Please log in first.'); return true; } };
  if (act === 'menu') { const o = $('#nav').classList.toggle('open'); b.setAttribute('aria-expanded', o); }
  else if (act === 'theme') { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('artfolio_theme', t); } catch {} nav(); }
  else if (act === 'open') showWork(id);
  else if (act === 'close') $('#dlg').close();
  else if (act === 'like') { if (need()) return; const i = db.likes.findIndex(l => l.w === id && l.u === me.id); i < 0 ? db.likes.push({ u: me.id, w: id }) : db.likes.splice(i, 1); save(); showWork(id); fillGrid(); }
  else if (act === 'logout') { me = null; localStorage.removeItem('artfolio_me'); go('#/'); toast('Logged out.'); }
  else if (act === 'edit') { EDIT = id; render(); scrollTo(0, 0); }
  else if (act === 'cancel') { EDIT = null; render(); }
  else if (act === 'delwork') { if (!confirm('Delete this work permanently?')) return; db.works = db.works.filter(w => w.id !== id); db.likes = db.likes.filter(l => l.w !== id); db.comments = db.comments.filter(c => c.w !== id); save(); $('#dlg').close(); render(); toast('Work deleted.'); }
  else if (act === 'delcmt') { db.comments = db.comments.filter(c => c.id !== id); save(); b.dataset.w ? showWork(b.dataset.w) : render(); toast('Comment removed.'); }
  else if (act === 'deluser') { if (!confirm('Remove this user and all their work?')) return; const ids = db.works.filter(w => w.owner === id).map(w => w.id); db.works = db.works.filter(w => w.owner !== id); db.comments = db.comments.filter(c => c.u !== id && !ids.includes(c.w)); db.likes = db.likes.filter(l => l.u !== id && !ids.includes(l.w)); db.users = db.users.filter(u => u.id !== id); save(); render(); toast('User removed.'); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { F.q = e.target.value; fillGrid(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'cat') F.cat = t.value; else if (t.id === 'sort') F.sort = t.value; else if (t.id === 'favs') F.favs = t.checked; else return; fillGrid();
});
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
  const err = m => { $('.err', f).textContent = m; }, v = s => $(s, f).value.trim();
  err('');
  try {
    switch (f.dataset.form) {
      case 'login': {
        const u = db.users.find(x => x.email === v('#le').toLowerCase());
        if (!u || u.pw !== await sha($('#lp', f).value)) return err('Email or password is incorrect.');
        me = u; localStorage.setItem('artfolio_me', u.id); go(u.role === 'admin' ? '#/admin' : '#/dashboard'); toast('Welcome back, ' + u.name.split(' ')[0] + '!'); break; }
      case 'register': {
        const pw = $('#rp', f).value;
        if (v('#rn').length < 2) return err('Enter your full name.');
        if (!/^\S+@\S+\.\S+$/.test(v('#re'))) return err('Enter a valid email address.');
        if (pw.length < 6) return err('Password needs at least 6 characters.');
        if (db.users.some(x => x.email === v('#re').toLowerCase())) return err('That email is already registered.');
        const u = { id: 'u' + uid(), name: v('#rn'), email: v('#re').toLowerCase(), pw: await sha(pw), role: 'artist', bio: '', site: '' };
        db.users.push(u); save(); me = u; localStorage.setItem('artfolio_me', u.id); go('#/dashboard'); toast('Account created!'); break; }
      case 'comment': {
        if (!v('#ct')) return err('Write something first.');
        db.comments.push({ id: 'c' + uid(), w: f.dataset.id, u: me.id, text: v('#ct'), t: Date.now() }); save(); showWork(f.dataset.id); fillGrid(); break; }
      case 'contact': {
        if (v('#cn').length < 2) return err('Enter your name.');
        if (!/^\S+@\S+\.\S+$/.test(v('#ce'))) return err('Enter a valid email address.');
        if (v('#cm').length < 10) return err('Message should be at least 10 characters.');
        const m = JSON.parse(localStorage.getItem('artfolio_msgs') || '[]'); m.unshift({ n: v('#cn'), e: v('#ce'), m: v('#cm'), t: Date.now() });
        localStorage.setItem('artfolio_msgs', JSON.stringify(m)); f.reset(); toast('Message sent. Thank you!'); break; }
      case 'profile': {
        if (!v('#pn')) return err('Name is required.');
        Object.assign(me, { name: v('#pn'), bio: v('#pb'), site: v('#ps') }); save(); render(); toast('Profile saved.'); break; }
      case 'work': {
        if (!v('#wt')) return err('Title is required.');
        const yr = +v('#wy'); if (!yr || yr < 1900 || yr > 2100) return err('Enter a valid year.');
        const file = $('#wi', f).files[0], o = EDIT ? work(EDIT) : null;
        const data = { title: v('#wt'), cat: $('#wc', f).value, year: yr, desc: v('#wd'), tags: v('#wg').split(',').map(s => s.trim()).filter(Boolean) };
        if (file) { if (!file.type.startsWith('image/')) return err('Please choose an image file.'); data.img = await resize(file); }
        if (o) Object.assign(o, data); else db.works.unshift({ id: 'w' + uid(), owner: me.id, img: data.img || art(Math.floor(Math.random() * 99)), created: Date.now(), ...data });
        if (!save()) return; toast(o ? 'Changes saved.' : 'Work published.'); EDIT = null; render(); break; }
    }
  } catch { err('Something went wrong. Please try again.'); }
});
init();
