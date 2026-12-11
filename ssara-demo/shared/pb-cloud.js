/* S-Sara cloud demo: a small PocketBase look-alike that keeps the data in a free Firebase Realtime Database.
   The pages call it exactly like PocketBase (collection().getFullList/create/update/delete/subscribe).
   Each company that tests gets its own workspace:  ...?ws=companyname  (default "demo"). */
(function () {
  'use strict';
  var DB_URL = (window.SSARA_DB_URL || '').replace(/\/+$/, '');
  var REG = {"arr_exam":{"voucher":"text","date_loaded":"text","date_arrived":"text","site":"text","coffee_type":"text","grade":"text","lot":"text","cup_result":"number","plomp":"text","moisture":"number","smell":"text","foreign_matter":"text","bags":"number","additional_bags":"number","kg_source":"number","kg_arrival":"number","driver":"text","plate":"text","car_type":"text","payment":"number","status":"text","deny_reason":"text"},"fac_processing":{"ordered_date":"date","order_number":"text","certificate_number":"number","weight_processing":"number","reject":"number","actual_weight_export":"number","limut":"text","under_weight_reason":"text","bag_mark":"text","pre_cleaner":"text","destoner":"text","polisher":"text","grader":"text","gravity":"text","color_sorter":"text","actual_export_bags":"number","final_processed_bag":"number","final_processed_kg":"number","coffee_type":"text","under_export":"text","fac_status":"text","limut_lot":"text","nifas":"number","tiregi_elevator":"number","kacha":"number","diqa":"number"},"fin_expenses":{"date":"date","site":"text","receiver":"text","type":"text","advanced":"number","operational_cost":"number"},"fin_purchase":{"date":"date","site":"text","receiver":"text","kg":"number","price":"number","total_price":"number","advanced":"number","leftover":"number","coffee_type":"text","grade":"text","voucher":"text","pay_from_fund":"bool"},"fin_site":{"date":"date","site":"text","bank":"text","gebi":"number","transfer_amount":"number","link":"text","link_receiver":"text","ref":"text"},"inv_arrivals":{"date_loaded":"date","date_arrived":"date","voucher":"text","site":"text","coffee_type":"text","grade":"text","lot":"text","cup_result":"number","bags":"number","additional_bags":"number","kg_source":"number","kg_arrival":"number","driver":"text","plate":"text","car_type":"text","payment":"number","order_number":"text","source":"text","plomp":"text","moisture":"number","smell":"text","foreign_matter":"text"},"inv_order_log":{"order_number":"text","event":"text","detail":"text","lot":"text","bags":"number","kg":"number"},"inv_requests":{"order_number":"text","buyer":"text","certificate":"number","destination":"text","lot":"text","coffee_type":"text","grade":"text","req_weight":"number","req_bags":"number","order_weight":"number","container_no":"text","bag_kg":"number"},"fin_vertical":{"date":"date","site":"text","voucher":"text","broker":"text","kg":"number","price":"number","total_price":"number","advanced":"number","leftover":"number","coffee_type":"text","grade":"text","cup":"number","plate":"text","plomp":"text","bags":"number","feresula":"number","adv_pct":"number","withholding":"number","net_total":"number","check_no":"text","pv_no":"text","bank":"text","status":"text","arr_bags":"number","arr_kg":"number","arr_lot":"text","arr_date":"text","price_old":"number","price_note":"text"},"fin_megazezn":{"entry_date":"date","warehouse_holder":"text","grade":"text","kg_result":"number","type":"text"},"inv_clients":{"company":"text","coffee_type":"text","lot":"text","kg":"number","bags":"number","date_loaded":"date","date_arrived":"date","grade":"text","cup_result":"number","plomp":"text","moisture":"number","smell":"text","foreign_matter":"text"}};
  function wsName() {
    var q = new URLSearchParams(location.search).get('ws');
    if (q) { q = q.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40); try { localStorage.ssara_ws = q; } catch (e) {} }
    var s = q; try { s = s || localStorage.ssara_ws; } catch (e) {}
    return s || 'demo';
  }
  var WS = wsName();
  window.SSARA_WS = WS;
  var ROOT = DB_URL + '/ws/' + encodeURIComponent(WS);
  var cache = null, ready = null, subs = {}, es = null, pollT = null;

  function now() { return new Date().toISOString().replace('T', ' '); }
  function rid() { var a = 'abcdefghijklmnopqrstuvwxyz0123456789', s = ''; for (var i = 0; i < 15; i++) s += a[Math.floor(Math.random() * 36)]; return s; }
  function err(status, msg) { var e = new Error(msg || ('Error ' + status)); e.status = status; e.data = {}; e.response = {}; return e; }
  function defaults(col) { var o = {}, f = REG[col] || {}; for (var k in f) o[k] = f[k] === 'number' ? 0 : f[k] === 'bool' ? false : ''; return o; }
  function shape(col, id, r) { var o = defaults(col); for (var k in r) o[k] = r[k]; o.id = id; o.collectionName = col; o.collectionId = 'c_' + col; o.created = o.created || ''; o.updated = o.updated || o.created; return o; }
  async function http(method, path, body) {
    if (!DB_URL) throw err(0, 'Cloud database address is missing');
    var r = await fetch(ROOT + path + '.json', { method: method, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    if (!r.ok) throw err(r.status, 'Cloud database: ' + r.status);
    return r.json();
  }
  function clean(d) { var o = {}; for (var k in d) { var v = d[k]; if (v === undefined || k === 'id' || k === 'collectionId' || k === 'collectionName' || k === 'expand') continue; if (typeof v === 'number' && !isFinite(v)) v = 0; o[k] = v; } return o; }
  function emit(col, action, rec) { (subs[col] || []).concat(subs['*all*'] || []).forEach(function (cb) { try { cb({ action: action, record: rec }); } catch (e) { console.error(e); } }); }

  /* one live connection for the whole workspace; reads come from this copy (instant) */
  /* the last copy of this workspace is kept on the device: pages open instantly, then the live data replaces it */
  var SNAP = 'ssara_snap_' + WS, snapT = null;
  function snapSave() { clearTimeout(snapT); snapT = setTimeout(function () { try { localStorage.setItem(SNAP, JSON.stringify(cache || {})); } catch (e) {} }, 800); }
  function snapLoad() { try { var t = localStorage.getItem(SNAP); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  var lastEv = Date.now();
  /* deletes that could not reach the cloud (no internet) wait here and are sent as soon as it is back */
  var PDEL = 'ssara_pdel_' + WS;
  function pdel() { try { return JSON.parse(localStorage.getItem(PDEL) || '[]'); } catch (e) { return []; } }
  function pdelSet(a) { try { localStorage.setItem(PDEL, JSON.stringify(a)); } catch (e) {} }
  function dropPending() { pdel().forEach(function (p) { if (cache && cache[p[0]]) delete cache[p[0]][p[1]]; }); }
  var flushing = false;
  async function flushDel() {
    var a = pdel(); if (!a.length || flushing) return; flushing = true;
    try { for (var i = 0; i < a.length; i++) { try { await http('DELETE', '/' + a[i][0] + '/' + a[i][1]); a[i] = null; } catch (e) { if (e.status) a[i] = null; else break; } } }
    finally { pdelSet(a.filter(Boolean)); flushing = false; }
  }
  window.addEventListener('online', function () { flushDel(); });
  function start() {
    if (ready) return ready;
    ready = new Promise(function (res) {
      var done = false; function ok() { if (!done) { done = true; res(); } }
      var snap = snapLoad();
      if (snap && snap._meta) { cache = snap; ok(); }   // instant open from the saved copy
      function full() { return http('GET', '').then(function (d) { cache = d || {}; dropPending(); return seed(); }).then(ok).catch(function () { cache = cache || {}; ok(); }); }
      if (!done) full();   // first visit on this device: load right away (the live stream takes over after)
      try {
        es = new EventSource(ROOT + '.json');
        es.addEventListener('keep-alive', function () { lastEv = Date.now(); });
        es.addEventListener('put', function (ev) { lastEv = Date.now(); var m = JSON.parse(ev.data); apply('put', m); if (m.path === '/' && !done) seed().then(ok, ok); });
        es.addEventListener('patch', function (ev) { lastEv = Date.now(); apply('patch', JSON.parse(ev.data)); });
        es.onerror = function () { if (!done) full(); };
      } catch (e) { full(); }
      setTimeout(function () { if (!done) full(); }, 3000);
      setInterval(function () { if (es && Date.now() - lastEv > 75000 && navigator.onLine !== false) { try { es.close(); } catch (e) {} es = null; } }, 20000);
      pollT = setInterval(function () { flushDel(); if (!es || es.readyState === 2) full().then(function () { Object.keys(subs).forEach(function (c) { emit(c, 'update', null); }); }); }, 15000);
    });
    return ready;
  }
  /* a brand-new workspace starts with sample data (only once: the _meta mark stays even if everything is deleted) */
  var seeding = null;
  function seed() {
    if (seeding) return seeding;
    if (!window.SSARA_SEED || (cache && cache._meta)) return (seeding = Promise.resolve());
    var data = window.SSARA_SEED(), all = { _meta: { seeded: now(), by: 'demo' } }, t = now();
    Object.keys(data).forEach(function (col) { all[col] = {}; data[col].forEach(function (r) { r.created = r.created || t; r.updated = t; all[col][rid()] = r; }); });
    return (seeding = http('PATCH', '', all).then(function () { Object.keys(all).forEach(function (c) { cache[c] = all[c]; }); Object.keys(subs).forEach(function (c) { emit(c, 'update', null); }); }).catch(function (e) { console.warn('seed failed', e); }));
  }
  window.SSARA_RESET = async function () { await http('PUT', '', null); cache = {}; seeding = null; await seed(); };
  var liveT = null;
  function live() { clearTimeout(liveT); liveT = setTimeout(function () { try { window.dispatchEvent(new Event('ssara-data')); } catch (e) {} }, 250); }
  function apply(kind, m) {
    snapSave(); live();
    var parts = m.path.split('/').filter(Boolean);
    if (!cache) cache = {};
    if (!parts.length) { if (kind === 'put') cache = m.data || {}; else Object.assign(cache, m.data || {}); dropPending(); snapSave(); Object.keys(subs).forEach(function (c) { emit(c, 'update', null); }); return; }
    var col = parts[0];
    if (parts.length === 1) { if (kind === 'put') cache[col] = m.data || {}; else { cache[col] = cache[col] || {}; Object.assign(cache[col], m.data || {}); } emit(col, 'update', null); return; }
    var id = parts[1]; cache[col] = cache[col] || {};
    var had = !!cache[col][id];
    if (parts.length === 2) {
      if (m.data === null) { delete cache[col][id]; emit(col, 'delete', shape(col, id, {})); return; }
      if (kind === 'put') cache[col][id] = m.data; else cache[col][id] = Object.assign(cache[col][id] || {}, m.data);
    } else {
      if (!had) { http('GET', '/' + col + '/' + id).then(function (d) { if (d) { cache[col][id] = d; snapSave(); emit(col, 'create', shape(col, id, d)); } }).catch(function () {}); return; }
      cache[col][id][parts[2]] = m.data;
    }
    emit(col, had ? 'update' : 'create', shape(col, id, cache[col][id]));
  }

  /* PocketBase filter used by the pages: field="value" (&& / ||) */
  function filt(expr) {
    if (!expr) return function () { return true; };
    var ors = String(expr).split('||').map(function (p) { return p.split('&&').map(function (c) { var m = c.trim().replace(/^\(|\)$/g, '').match(/^([\w.]+)\s*(!=|=|~)\s*["']?(.*?)["']?$/); return m; }).filter(Boolean); });
    return function (r) { return ors.some(function (ands) { return ands.every(function (m) { var v = String(r[m[1]] == null ? '' : r[m[1]]), w = m[3]; return m[2] === '=' ? v === w : m[2] === '!=' ? v !== w : v.toLowerCase().indexOf(w.toLowerCase()) >= 0; }); }); };
  }
  function sorter(s) {
    if (!s) return null;
    var keys = String(s).split(',').map(function (k) { k = k.trim(); return k[0] === '-' ? [k.slice(1), -1] : [k.replace(/^\+/, ''), 1]; });
    return function (a, b) { for (var i = 0; i < keys.length; i++) { var k = keys[i][0], x = a[k], y = b[k]; if (x === y) continue; return (x > y ? 1 : -1) * keys[i][1]; } return 0; };
  }
  async function listAll(col, opts) {
    await start();
    var d = (cache && cache[col]) || {};
    var out = Object.keys(d).map(function (id) { return shape(col, id, d[id]); }).filter(filt(opts && opts.filter));
    var so = sorter((opts && opts.sort) || 'created'); if (so) out.sort(so);
    return out;
  }
  function Coll(name) { this.name = name; }
  Coll.prototype.getFullList = function (a, b) { var o = (a && typeof a === 'object') ? a : (b || {}); return listAll(this.name, o); };
  Coll.prototype.getList = async function (page, per, o) { page = page || 1; per = per || 30; var all = await listAll(this.name, o || {}); return { page: page, perPage: per, totalItems: all.length, totalPages: Math.max(1, Math.ceil(all.length / per)), items: all.slice((page - 1) * per, page * per) }; };
  Coll.prototype.getOne = async function (id) { await start(); var r = cache[this.name] && cache[this.name][id]; if (!r) throw err(404, 'Not found'); return shape(this.name, id, r); };
  Coll.prototype.getFirstListItem = async function (f) { var l = await listAll(this.name, { filter: f }); if (!l.length) throw err(404, 'Not found'); return l[0]; };
  Coll.prototype.create = async function (data) {
    await start(); var id = (data && data.id && /^[a-z0-9]{15}$/.test(data.id)) ? data.id : rid(), t = now();
    var rec = Object.assign(clean(data || {}), { created: t, updated: t });
    await http('PUT', '/' + this.name + '/' + id, rec);
    cache[this.name] = cache[this.name] || {}; var had = !!cache[this.name][id]; cache[this.name][id] = rec;
    var out = shape(this.name, id, rec); snapSave(); if (!had) emit(this.name, 'create', out); return out;
  };
  Coll.prototype.update = async function (id, data) {
    await start(); var cur = cache[this.name] && cache[this.name][id]; if (!cur) throw err(404, 'Not found');
    var upd = Object.assign(clean(data || {}), { updated: now() });
    var still = await http('GET', '/' + this.name + '/' + id + '/created');
    if (still === null && (await http('GET', '/' + this.name + '/' + id + '/updated')) === null) { delete cache[this.name][id]; snapSave(); emit(this.name, 'delete', shape(this.name, id, {})); throw err(404, 'This record was deleted'); }
    await http('PATCH', '/' + this.name + '/' + id, upd);
    cache[this.name][id] = Object.assign({}, cur, upd); snapSave();
    return shape(this.name, id, cache[this.name][id]);
  };
  Coll.prototype.delete = async function (id) {
    await start();
    try { await http('DELETE', '/' + this.name + '/' + id); }
    catch (e) { if (e.status) throw e; var a = pdel(); a.push([this.name, id]); pdelSet(a); }   // offline: sent when the internet is back
    if (cache[this.name]) delete cache[this.name][id]; snapSave(); emit(this.name, 'delete', shape(this.name, id, {})); return true;
  };
  Coll.prototype.subscribe = async function (topic, cb) { start(); var k = this.name; (subs[k] = subs[k] || []).push(cb); return async function () { subs[k] = (subs[k] || []).filter(function (x) { return x !== cb; }); }; };
  Coll.prototype.unsubscribe = async function () { subs[this.name] = []; };
  Coll.prototype.authWithPassword = async function (email) { var m = { id: 'demo', email: email || 'demo@ssara' }; return { token: 'demo', record: m, admin: m }; };

  function PocketBase(url) {
    this.baseUrl = this.baseURL = url || 'cloud';
    this.authStore = { token: 'demo', isValid: true, isAdmin: true, isSuperuser: true, model: { id: 'demo', email: 'demo@ssara' }, record: { id: 'demo' }, clear: function () {}, save: function () {}, onChange: function () { return function () {}; } };
    var schema = function (name) { var f = REG[name] || {}; return { id: 'c_' + name, name: name, type: 'base', fields: [{ name: 'id', type: 'text', system: true }].concat(Object.keys(f).map(function (k) { return { name: k, type: f[k] }; })) }; };
    this.collections = {
      getOne: async function (name) { return schema(name); },
      getList: async function () { var items = Object.keys(REG).map(schema); return { page: 1, perPage: 500, totalItems: items.length, totalPages: 1, items: items }; },
      getFullList: async function () { return Object.keys(REG).map(schema); },
      update: async function (id, body) { var name = String(id).replace(/^c_/, ''); REG[name] = REG[name] || {}; (body && body.fields || []).forEach(function (f) { if (f.name && f.name !== 'id' && !REG[name][f.name]) REG[name][f.name] = f.type; }); return schema(name); },
      create: async function (body) { var name = body && body.name; REG[name] = REG[name] || {}; (body.fields || body.schema || []).forEach(function (f) { if (f.name) REG[name][f.name] = f.type; }); return schema(name); }
    };
    this.admins = { authWithPassword: async function (e) { return { token: 'demo', admin: { email: e } }; } };
    this.autoCancellation = function () {};
    this.cancelAllRequests = function () {};
    this.realtime = { subscribe: async function () { return async function () {}; }, unsubscribe: async function () {} };
  }
  PocketBase.prototype.collection = function (name) { return new Coll(name); };
  PocketBase.prototype.health = { check: async function () { return { code: 200, message: 'API is healthy.' } } };
  PocketBase.prototype.filter = function (raw, params) { return String(raw).replace(/\{:(\w+)\}/g, function (_, k) { return JSON.stringify(params[k]); }); };
  window.PocketBase = PocketBase;

  /* the pages also call a few PocketBase web addresses directly: answer them here */
  var realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var m = url.match(/\/api\/(health|sync\/status|gm\/status|collections\/([\w]+)\/records)(\?[^#]*)?$/);
    if (!m || (DB_URL && url.indexOf(DB_URL) === 0)) return realFetch(input, init);
    var J = function (o, st) { return new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); };
    if (m[1] === 'health') { try { await start(); return J({ code: 200, message: 'API is healthy.' }); } catch (e) { return J({}, 503); } }
    if (m[1] === 'sync/status' || m[1] === 'gm/status') return J({ code: 404 }, 404);
    var q = new URLSearchParams(m[3] || ''), page = +q.get('page') || 1, per = +q.get('perPage') || 30;
    var res = await new Coll(m[2]).getList(page, per, { filter: q.get('filter'), sort: q.get('sort') });
    return J(res);
  };
})();
