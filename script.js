/* =========================================================================
   AfriPay User App — script.js (COMPLETE)
   Every front-page button, modal, form, and interaction is wired here.
   ========================================================================= */

/* ---- 1. Supabase (safe fallback if CDN fails) ---- */
const SUPABASE_URL = 'https://adxtvefswcosnooezdha.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFkeHR2ZWZzd2Nvc25vb2V6ZGhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwNzU1NzQsImV4cCI6MjEwNDY1MTU3NH0.zfeZdUzCHcRCcBCkgrtvp5uriqcK0FyI5xGiHNMk42A';

let supabase = null;
if (window.supabase && typeof window.supabase.createClient === 'function') {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
    console.warn('⚠️ Supabase SDK not loaded — demo mode');
    const noop = () => Promise.resolve({ data: [], error: null });
    supabase = {
        from: () => ({
            select: () => ({ order: () => ({ limit: noop }), eq: () => ({ limit: noop, single: noop }), ilike: () => ({ eq: () => ({ limit: noop }) }), or: () => ({ limit: noop }) }),
            insert: () => ({ select: noop }),
            update: () => ({ eq: noop })
        }),
        channel: () => ({ on: () => ({ subscribe: () => {} }) })
    };
}

/* ---- 2. Helpers ---- */
const $ = id => document.getElementById(id);
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); return el; };
const qsa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
const fmt = n => (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let CURRENT_USER = null;
try { const raw = localStorage.getItem('afripay_user'); if (raw) CURRENT_USER = JSON.parse(raw); } catch (_) {}

function showToast(msg, type = 'info', dur = 2800) {
    const el = $('toastMsg');
    if (!el) { console.log('[toast]', msg); return; }
    el.textContent = msg;
    el.className = 'toast-msg show ' + type;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'toast-msg ' + type; }, dur);
}
function openModal(id) { const m = $(id); if (m) m.classList.add('open'); }
function closeModal(id) { const m = $(id); if (m) m.classList.remove('open'); }

/* ============================================================
   ★ DATE / TIME STAMP
   ============================================================ */
function tickClock() {
    const d = new Date();
    const dateEl = $('currentDate');
    const timeEl = $('currentTime');
    if (dateEl) dateEl.textContent = d.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    if (timeEl) timeEl.textContent = d.toLocaleTimeString();
    const cd = $('chatDatetime');
    if (cd) cd.textContent = d.toLocaleTimeString();
}

/* ============================================================
   ★ FLAGS STRIP
   ============================================================ */
const FLAG_COUNTRIES = [
    { code: 'SL', name: 'Sierra Leone', flag: '🇸🇱' },
    { code: 'GN', name: 'Guinea',       flag: '🇬🇳' },
    { code: 'SN', name: 'Senegal',      flag: '🇸🇳' },
    { code: 'GM', name: 'Gambia',       flag: '🇬🇲' },
    { code: 'LR', name: 'Liberia',      flag: '🇱🇷' },
    { code: 'NG', name: 'Nigeria',      flag: '🇳🇬' },
    { code: 'GH', name: 'Ghana',        flag: '🇬🇭' },
    { code: 'CI', name: 'Ivory Coast',  flag: '🇨🇮' },
    { code: 'ML', name: 'Mali',         flag: '🇲🇱' },
    { code: 'BF', name: 'Burkina Faso', flag: '🇧🇫' },
    { code: 'NE', name: 'Niger',        flag: '🇳🇪' },
    { code: 'BJ', name: 'Benin',        flag: '🇧🇯' },
    { code: 'TG', name: 'Togo',         flag: '🇹🇬' },
    { code: 'CM', name: 'Cameroon',     flag: '🇨🇲' },
    { code: 'KE', name: 'Kenya',        flag: '🇰🇪' },
    { code: 'UG', name: 'Uganda',       flag: '🇺🇬' },
    { code: 'RW', name: 'Rwanda',       flag: '🇷🇼' },
    { code: 'ZA', name: 'South Africa', flag: '🇿🇦' }
];
function renderFlagsStrip() {
    const grid = $('headerFlagGrid');
    if (!grid) return;
    grid.innerHTML = FLAG_COUNTRIES.map(c => `
        <button type="button" class="flag-icon" data-country="${esc(c.name)}" title="${esc(c.name)}" style="background:none;border:none;cursor:pointer;">
            ${c.flag}
        </button>`).join('');
    qsa('.flag-icon', grid).forEach(b => b.addEventListener('click', () => showToast(`🌍 ${b.dataset.country}`, 'info', 1500)));
}

/* ============================================================
   ★ COUNTRY / CITY DATA
   ============================================================ */
const COUNTRY_CITIES = {
    'Sierra Leone': ['Freetown','Bo','Kenema','Makeni','Koidu','Lunsar','Port Loko','Kabala'],
    'Guinea':       ['Conakry','Nzérékoré','Kankan','Kindia','Labé','Boké','Mamou','Faranah'],
    'Senegal':      ['Dakar','Touba','Thiès','Saint-Louis','Kaolack','Ziguinchor'],
    'Gambia':       ['Banjul','Serekunda','Brikama','Bakau','Farafenni'],
    'Liberia':      ['Monrovia','Gbarnga','Kakata','Buchanan','Harper'],
    'Nigeria':      ['Lagos','Abuja','Kano','Ibadan','Port Harcourt','Benin City'],
    'Ghana':        ['Accra','Kumasi','Tamale','Takoradi','Cape Coast'],
    'Ivory Coast':  ['Abidjan','Bouaké','Yamoussoukro','Daloa','Korhogo'],
    'Mali':         ['Bamako','Sikasso','Mopti','Koutiala','Ségou'],
    'Burkina Faso': ['Ouagadougou','Bobo-Dioulasso','Koudougou','Ouahigouya'],
    'Niger':        ['Niamey','Zinder','Maradi','Agadez','Tahoua'],
    'Benin':        ['Cotonou','Porto-Novo','Parakou','Djougou'],
    'Togo':         ['Lomé','Sokodé','Kara','Kpalimé'],
    'Cameroon':     ['Douala','Yaoundé','Bamenda','Garoua','Maroua'],
    'Kenya':        ['Nairobi','Mombasa','Kisumu','Nakuru','Eldoret'],
    'Uganda':       ['Kampala','Gulu','Lira','Mbarara','Jinja'],
    'Rwanda':       ['Kigali','Butare','Gitarama','Ruhengeri'],
    'South Africa': ['Johannesburg','Cape Town','Durban','Pretoria','Port Elizabeth']
};
function populateCountrySelect(selectId) {
    const sel = $(selectId); if (!sel) return;
    sel.innerHTML = '<option value="">Select country...</option>' + Object.keys(COUNTRY_CITIES).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
}
function populateAllCities(selectId) {
    const sel = $(selectId); if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
}

/* ============================================================
   ★ CURRENCIES
   ============================================================ */
const CURRENCIES = [
    { code: 'SLL', label: 'Sierra Leone', rate: 1 },
    { code: 'GNF', label: 'Guinea',       rate: 8.7 },
    { code: 'XOF', label: 'Senegal',      rate: 60 },
    { code: 'GMD', label: 'Gambia',       rate: 71 },
    { code: 'LRD', label: 'Liberia',      rate: 190 },
    { code: 'NGN', label: 'Nigeria',      rate: 1.5 },
    { code: 'GHS', label: 'Ghana',        rate: 0.15 },
    { code: 'KES', label: 'Kenya',        rate: 0.13 },
    { code: 'USD', label: 'USA',          rate: 0.000044 },
    { code: 'EUR', label: 'Euro',         rate: 0.000041 }
];
function populateCurrencySelect(selId, def = 'SLL') {
    const sel = $(selId); if (!sel) return;
    sel.innerHTML = CURRENCIES.map(c => `<option value="${c.code}" ${c.code === def ? 'selected' : ''}>${c.code} — ${c.label}</option>`).join('');
}

/* ============================================================
   ★ QUICK PAY + LOCAL AGENT LOCK
   ============================================================ */
const QuickPayCtx = { bizId: null, bizName: null, localAgentId: null, localAgentName: null, localAgentPhone: null };

async function loadQuickPayBusinesses() {
    const container = $('businessIconsContainer');
    if (!container) return;
    const { data, error } = await supabase.from('businesses').select('*').order('created_at', { ascending: false });
    if (error) { container.innerHTML = '<div style="font-size:.7rem;color:#c0392b;padding:6px;">Could not load businesses</div>'; return; }
    const active = (data || []).filter(b => {
        if (b.suspended === true || b.is_active === false || String(b.status).toLowerCase() === 'suspended') return false;
        return !(b.approved === false || String(b.status).toLowerCase() === 'pending');
    });
    if (!active.length) { container.innerHTML = '<div style="font-size:.7rem;color:#7f8c8d;padding:6px;">No businesses yet.</div>'; return; }
    container.innerHTML = active.map(b => {
        const name = b.name || b.business_name || 'Business';
        const goodsCount = Array.isArray(b.goods) ? b.goods.length : 0;
        return `<div class="biz-img-tile" data-biz-id="${b.id}" style="cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;border:1px solid #e0e8f0;border-radius:10px;background:#fff;min-width:70px;">
            <div style="font-size:1.5rem;line-height:1;">${esc(b.icon || '🏪')}</div>
            <div style="font-size:.62rem;font-weight:700;color:#1e3b4a;margin-top:2px;text-align:center;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(name)}</div>
            ${goodsCount ? `<div style="font-size:.55rem;color:#2c7da0;">${goodsCount} item${goodsCount===1?'':'s'}</div>` : ''}
        </div>`;
    }).join('');
    qsa('.biz-img-tile', container).forEach(t => t.addEventListener('click', () => openBusinessGoods(t.dataset.bizId)));
}

async function openBusinessGoods(bizId) {
    if (!bizId) return;
    const { data, error } = await supabase.from('businesses').select('*').eq('id', bizId).single();
    if (error || !data) { showToast('Could not load business', 'error'); return; }
    const goods = Array.isArray(data.goods) ? data.goods : [];
    $('goodsModalTitle').textContent = `${data.icon || '🏪'} ${data.name || data.business_name || 'Business'}`;
    const list = $('goodsList');
    if (!goods.length) list.innerHTML = '<div style="padding:10px;font-size:.8rem;color:#7f8c8d;">No items yet.</div>';
    else {
        list.innerHTML = goods.map((g, i) => `
            <div class="goods-item" style="display:flex;align-items:center;gap:8px;padding:8px;border-bottom:1px solid #eef2f6;">
                <div style="font-size:1.4rem;">${esc(g.icon || '📦')}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:.82rem;font-weight:700;color:#1e3b4a;">${esc(g.name || 'Item')}</div>
                    <div style="font-size:.7rem;color:#7f8c8d;">${esc(g.category || '')}</div>
                </div>
                <div style="font-size:.82rem;font-weight:800;color:#2c7da0;">${g.price ? Number(g.price).toLocaleString() : '—'}</div>
                <button class="action-btn" data-gi="${i}" style="background:#2c7da0;color:#fff;height:30px;padding:0 12px;font-size:.75rem;">Buy</button>
            </div>`).join('');
        qsa('[data-gi]', list).forEach(btn => btn.addEventListener('click', () => selectProductForTransaction(data, goods[parseInt(btn.dataset.gi)])));
    }
    const link = $('businessWebsiteLink');
    if (link) { if (data.website) { link.href = data.website; link.style.display = 'block'; } else link.style.display = 'none'; }
    openModal('goodsModal');
}

async function selectProductForTransaction(business, product) {
    if (!business || !product) return;
    const agentRef = business.local_agent_id || business.agent_id || null;
    let agent = null;
    if (agentRef) { const r = await supabase.from('agents').select('*').eq('id', agentRef).limit(1); agent = r.data && r.data[0]; }
    if (!agent && (business.mobile_money || business.contact)) {
        const r = await supabase.from('agents').select('*').eq('mobile_money', business.mobile_money || business.contact).limit(1);
        agent = r.data && r.data[0];
    }
    if (!agent) { showToast('⚠️ No local agent assigned for this business', 'warn', 4500); return; }
    QuickPayCtx.bizId = business.id;
    QuickPayCtx.bizName = business.name || business.business_name || 'Business';
    QuickPayCtx.localAgentId = agent.id;
    QuickPayCtx.localAgentName = agent.business_name || agent.owner_name || 'Agent';
    QuickPayCtx.localAgentPhone = agent.mobile_money || agent.phone || '';
    if (product.price) { const a = $('amountInput'); if (a) a.value = product.price; }
    const sel = $('agentNameSelect');
    if (sel) {
        if (!Array.from(sel.options).some(o => o.value === agent.id)) sel.add(new Option(QuickPayCtx.localAgentName, agent.id, true, true));
        sel.value = agent.id; sel.disabled = true;
        sel.style.background = '#eef7ff'; sel.style.borderColor = '#2c7da0'; sel.style.fontWeight = '700'; sel.style.cursor = 'not-allowed';
    }
    const p = $('agentPhone'); if (p) p.value = QuickPayCtx.localAgentPhone;
    const nh = $('agentName'); if (nh) nh.value = QuickPayCtx.localAgentName;
    const la = $('localAgentName'); if (la) la.textContent = QuickPayCtx.localAgentName;
    const lp = $('localAgentPhone'); if (lp) lp.textContent = QuickPayCtx.localAgentPhone;
    const ld = $('localAgentDetails'); if (ld) ld.style.display = 'block';
    const lb = $('agentLockBadge'); if (lb) lb.style.display = 'inline-flex';
    const badge = $('orderProductBadgeContainer');
    if (badge) {
        badge.style.display = 'block';
        badge.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#f0f9ff;border:1.5px solid #2c7da0;border-radius:10px;margin-bottom:8px;">
                <div style="font-size:1.6rem;">${esc(product.icon || '📦')}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:.82rem;font-weight:800;color:#0f2b3d;">${esc(product.name || 'Item')}</div>
                    <div style="font-size:.7rem;color:#2c7da0;">🏢 ${esc(QuickPayCtx.bizName)} · 🔒 ${esc(QuickPayCtx.localAgentName)}</div>
                    <div style="font-size:.7rem;color:#7f8c8d;">📞 ${esc(QuickPayCtx.localAgentPhone)}</div>
                </div>
                <div style="font-size:.9rem;font-weight:800;color:#1c6e3f;">${product.price ? Number(product.price).toLocaleString() : '—'}</div>
                <button id="clearProductSelectionBtn" style="background:#e74c3c;color:#fff;border:none;border-radius:50%;width:26px;height:26px;cursor:pointer;font-size:.85rem;">✕</button>
            </div>`;
        $('clearProductSelectionBtn')?.addEventListener('click', clearProductSelection);
    }
    closeModal('goodsModal');
    showToast(`✅ ${product.name} → agent ${QuickPayCtx.localAgentName}`, 'success', 3600);
    recalcCharges();
}

function clearProductSelection() {
    QuickPayCtx.bizId = null; QuickPayCtx.bizName = null;
    QuickPayCtx.localAgentId = null; QuickPayCtx.localAgentName = null; QuickPayCtx.localAgentPhone = null;
    const b = $('orderProductBadgeContainer'); if (b) { b.style.display = 'none'; b.innerHTML = ''; }
    const s = $('agentNameSelect');
    if (s) { s.disabled = false; s.style.background = ''; s.style.borderColor = ''; s.style.fontWeight = ''; s.style.cursor = ''; s.value = ''; }
    const p = $('agentPhone'); if (p) p.value = '';
    const nh = $('agentName'); if (nh) nh.value = '';
    const a = $('amountInput'); if (a) a.value = '';
    const ld = $('localAgentDetails'); if (ld) ld.style.display = 'none';
    const lb = $('agentLockBadge'); if (lb) lb.style.display = 'none';
    showToast('Product selection cleared', 'info', 2000);
    recalcCharges();
}

/* ============================================================
   ★ AGENTS + DROPDOWN
   ============================================================ */
let AGENTS_CACHE = [];
async function loadAgents() {
    const { data } = await supabase.from('agents').select('*').order('business_name');
    AGENTS_CACHE = data || [];
    const list = $('agentDropdownList');
    if (list) {
        if (!AGENTS_CACHE.length) list.innerHTML = '<div style="padding:8px;font-size:.75rem;color:#7f8c8d;">No agents yet</div>';
        else {
            list.innerHTML = AGENTS_CACHE.map(a => `
                <div class="agent-dropdown-item" data-agent-id="${esc(a.id)}">
                    <div class="agent-logo-fallback">${esc((a.business_name || 'AG').substring(0,2).toUpperCase())}</div>
                    <div class="agent-info">
                        <div class="agent-name">${esc(a.business_name || a.owner_name || 'Agent')}</div>
                    </div>
                    <div class="agent-flag">📍</div>
                </div>`).join('');
            qsa('.agent-dropdown-item', list).forEach(it => it.addEventListener('click', () => {
                const agent = AGENTS_CACHE.find(x => String(x.id) === it.dataset.agentId);
                if (agent) selectAgentForMainForm(agent);
                list.classList.remove('open');
            }));
        }
    }
    const sel = $('agentNameSelect');
    if (sel) {
        sel.innerHTML = '<option value="">-- Select Agent --</option>' + AGENTS_CACHE.map(a =>
            `<option value="${esc(a.id)}">${esc(a.business_name || a.owner_name || 'Agent')}</option>`).join('');
    }
}
function selectAgentForMainForm(agent) {
    const sel = $('agentNameSelect'); if (sel) sel.value = agent.id;
    const p = $('agentPhone'); if (p) p.value = agent.mobile_money || agent.phone || '';
    const nh = $('agentName'); if (nh) nh.value = agent.business_name || agent.owner_name || '';
    const sn = $('selectedAgentName'); if (sn) sn.textContent = agent.business_name || agent.owner_name || 'Agent';
    showToast(`Agent: ${agent.business_name || agent.owner_name}`, 'success', 2000);
}

/* ============================================================
   ★ CHARGE CALCULATION
   ============================================================ */
function recalcCharges() {
    const amt = parseFloat($('amountInput')?.value || 0) || 0;
    const fee = amt * 0.05;
    const gst = fee * 0.15;
    const total = amt + fee + gst;
    if ($('displayAmount')) $('displayAmount').textContent = fmt(amt);
    if ($('chargeAmount')) $('chargeAmount').textContent = fmt(fee);
    if ($('gstAmount')) $('gstAmount').textContent = fmt(gst);
    if ($('totalAmount')) $('totalAmount').textContent = fmt(total);
    if ($('cbsCarrear')) $('cbsCarrear').textContent = fmt(amt * 0.03);
    if ($('cbsLocal')) $('cbsLocal').textContent = fmt(amt * 0.01);
    if ($('cbsServices')) $('cbsServices').textContent = fmt(amt * 0.01);
    if ($('cbsTotal')) $('cbsTotal').textContent = fmt(amt * 0.05);
}

/* ============================================================
   ★ TX ID GENERATE/COPY
   ============================================================ */
function genTxId() {
    const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let s = 'TX'; for (let i = 0; i < 10; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
}

/* ============================================================
   ★ INLINE CONVERTER
   ============================================================ */
function convertInline() {
    const from = $('inlineConvFrom')?.value || 'SLL';
    const to = $('inlineConvTo')?.value || 'GNF';
    const amt = parseFloat($('inlineConvAmount')?.value || 0) || 0;
    const f = CURRENCIES.find(c => c.code === from)?.rate || 1;
    const t = CURRENCIES.find(c => c.code === to)?.rate || 1;
    const out = $('inlineConvResult'); if (out) out.value = ((amt / f) * t).toFixed(2) + ' ' + to;
}

/* ============================================================
   ★ MODAL CONVERTER
   ============================================================ */
function convertModal() {
    const from = $('convFromCurrency')?.value || 'SLL';
    const to = $('convCountrySelect')?.value || 'GNF';
    const amt = parseFloat($('convAmount')?.value || 0) || 0;
    const f = CURRENCIES.find(c => c.code === from)?.rate || 1;
    const t = CURRENCIES.find(c => c.code === to)?.rate || 1;
    const base = amt / f;
    const carrear = base * 0.03, local = base * 0.01, services = base * 0.01;
    const total = base + carrear + local + services;
    const recipient = total * t;
    if ($('convBase')) $('convBase').textContent = base.toFixed(2) + ' ' + from;
    if ($('convCarrear')) $('convCarrear').textContent = carrear.toFixed(2);
    if ($('convLocal')) $('convLocal').textContent = local.toFixed(2);
    if ($('convServices')) $('convServices').textContent = services.toFixed(2);
    if ($('convTotal')) $('convTotal').textContent = total.toFixed(2) + ' ' + from;
    if ($('convRate')) $('convRate').textContent = `1 ${from} = ${(t/f).toFixed(4)} ${to}`;
    if ($('convRecipient')) $('convRecipient').textContent = recipient.toFixed(2) + ' ' + to;
}

/* ============================================================
   ★ AUTH UI
   ============================================================ */
function refreshAuthUI() {
    const w = $('welcomeSection'), b = $('authButtons'), f = $('mainFormContainer');
    if (CURRENT_USER) {
        if (w) w.style.display = 'block';
        if (b) b.style.display = 'none';
        if (f) f.style.display = 'block';
        if ($('loggedUserName')) $('loggedUserName').textContent = CURRENT_USER.name || 'User';
        if ($('userAvatarEmoji')) $('userAvatarEmoji').textContent = CURRENT_USER.avatar_emoji || '👤';
    } else {
        if (w) w.style.display = 'none';
        if (b) b.style.display = 'flex';
        if (f) f.style.display = 'none';
    }
}

/* ============================================================
   ★ CHAT
   ============================================================ */
async function loadChatMessages() {
    const box = $('chatMessages'); if (!box) return;
    const { data } = await supabase.from('chat_messages').select('*').order('created_at', { ascending: true }).limit(200);
    if (!data || !data.length) { box.innerHTML = '<div class="chat-empty-hint">No messages yet.</div>'; return; }
    box.innerHTML = data.map(m => `
        <div class="chat-msg ${m.from_admin ? 'mine' : 'theirs'}">
            <div class="msg-head"><strong>${esc(m.sender_name || m.sender || 'User')}</strong></div>
            <div>${esc(m.message || m.text || '')}</div>
        </div>`).join('');
    box.scrollTop = box.scrollHeight;
}
async function sendChatMessage() {
    const input = $('chatInput'); if (!input) return;
    const text = input.value.trim(); if (!text) return;
    input.value = '';
    await supabase.from('chat_messages').insert({
        sender: CURRENT_USER?.name || 'User',
        sender_name: CURRENT_USER?.name || 'User',
        message: text, from_admin: false, created_at: new Date().toISOString()
    });
    loadChatMessages();
}

/* ============================================================
   ★ ADD BIZ DRAFT GRID
   ============================================================ */
window.__bizDraftGoods = [];
function renderBizDraftGrid() {
    const grid = $('bizImageGrid'); if (!grid) return;
    const arr = window.__bizDraftGoods || [];
    grid.innerHTML = arr.map((g, i) => `
        <div class="biz-img-tile" data-gi="${i}" style="border:1px solid #e0e8f0;border-radius:8px;padding:6px;text-align:center;background:#fff;">
            ${g.image ? `<img src="${g.image}" style="width:100%;height:60px;object-fit:cover;border-radius:6px;" />` : '<div style="font-size:1.6rem;">📦</div>'}
            <input type="text" placeholder="Name" value="${esc(g.name)}" data-gf="name" style="width:100%;margin-top:4px;font-size:.7rem;padding:2px 4px;border:1px solid #e0e8f0;border-radius:4px;" />
            <input type="number" placeholder="Price" value="${g.price}" data-gf="price" style="width:100%;margin-top:2px;font-size:.7rem;padding:2px 4px;border:1px solid #e0e8f0;border-radius:4px;" />
            <button type="button" data-gdel="${i}" style="margin-top:4px;font-size:.65rem;background:#e74c3c;color:#fff;border:none;border-radius:4px;padding:2px 8px;">🗑️</button>
        </div>`).join('');
    qsa('input[data-gf]', grid).forEach(inp => inp.addEventListener('input', () => {
        const i = parseInt(inp.closest('[data-gi]').dataset.gi);
        window.__bizDraftGoods[i][inp.dataset.gf] = inp.dataset.gf === 'price' ? parseFloat(inp.value) || 0 : inp.value;
    }));
    qsa('[data-gdel]', grid).forEach(b => b.addEventListener('click', () => {
        window.__bizDraftGoods.splice(parseInt(b.dataset.gdel), 1); renderBizDraftGrid();
    }));
    if ($('bizImageCount')) $('bizImageCount').textContent = `${arr.length} / 10`;
}

/* ============================================================
   ★ BOOT
   ============================================================ */
function boot() {
    /* Date/time */
    tickClock();
    setInterval(tickClock, 1000);

    /* Flags */
    renderFlagsStrip();

    /* Country + City selects */
    ['regCountry','bizCountrySelect','newClientCountrySelect','editAccountCountry'].forEach(populateCountrySelect);
    ['senderCitySelect','agentCitySelect','newClientCitySelect','editAccountCitySelect','bizCitySelect'].forEach(populateAllCities);

    /* Currencies */
    ['inlineConvFrom','inlineConvTo','convFromCurrency','convCountrySelect'].forEach((id, i) => populateCurrencySelect(id, i < 2 ? 'SLL' : 'GNF'));

    /* Auth initial */
    refreshAuthUI();

    /* Language */
    on('langSelect', 'change', e => {
        if ($('langIcon')) $('langIcon').textContent = { en: '🌐', fr: '🇫🇷', ar: '🇸🇦', es: '🇪🇸' }[e.target.value] || '🌐';
        showToast(`Language: ${e.target.value.toUpperCase()}`, 'info', 1500);
    });

    /* Agent dropdown */
    on('agentDropdownBtn', 'click', e => {
        e.stopPropagation();
        $('agentDropdownList')?.classList.toggle('open');
    });
    document.addEventListener('click', e => {
        const l = $('agentDropdownList');
        if (l && !l.contains(e.target) && e.target !== $('agentDropdownBtn')) l.classList.remove('open');
    });
    on('agentNameSelect', 'change', e => {
        const a = AGENTS_CACHE.find(x => String(x.id) === e.target.value);
        if (a) selectAgentForMainForm(a);
    });

    /* Login */
    on('loginBtn', 'click', () => openModal('loginModal'));
    on('doLoginBtn', 'click', async () => {
        const name = ($('loginName')?.value || '').trim();
        const phone = ($('loginPhone')?.value || '').trim();
        const err = $('loginError'); if (err) err.textContent = '';
        if (!name || !phone) { if (err) err.textContent = 'Name and phone required'; return; }
        const { data, error } = await supabase.from('users').select('*').ilike('name', name).eq('phone', phone).limit(1);
        if (error || !data || !data.length) { if (err) err.textContent = 'No matching account found'; return; }
        CURRENT_USER = data[0];
        try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
        refreshAuthUI(); closeModal('loginModal');
        showToast(`Welcome back, ${CURRENT_USER.name}`, 'success');
    });

    /* Register */
    on('registerBtn', 'click', () => openModal('registerModal'));
    on('doRegisterBtn', 'click', async () => {
        const name = ($('regName')?.value || '').trim();
        const phone = ($('regPhone')?.value || '').trim();
        const errEl = $('regError'), okEl = $('regSuccess');
        if (errEl) errEl.textContent = ''; if (okEl) okEl.textContent = '';
        if (!name || !phone) { if (errEl) errEl.textContent = 'Name and phone required'; return; }
        const payload = {
            name, phone,
            address: ($('regAddress')?.value || '').trim() || null,
            city: ($('regCitySelect')?.value || $('regCityOther')?.value || '').trim() || null,
            country: $('regCountry')?.value || null,
            nin: ($('regNin')?.value || '').trim() || null,
            id_number: ($('regIdNumber')?.value || '').trim() || null,
            avatar_emoji: $('regAvatarPreview')?.textContent || '👤',
            created_at: new Date().toISOString()
        };
        const { data, error } = await supabase.from('users').insert(payload).select();
        if (error) { if (errEl) errEl.textContent = 'Register failed: ' + error.message; return; }
        CURRENT_USER = data && data[0];
        try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
        refreshAuthUI(); closeModal('registerModal');
        showToast('✅ Registered!', 'success');
    });
    on('registerAgentBtn', 'click', () => { closeModal('registerModal'); openModal('agentRegistrationModal'); });

    /* Logout */
    on('logoutBtn', 'click', () => {
        CURRENT_USER = null;
        try { localStorage.removeItem('afripay_user'); } catch (_) {}
        refreshAuthUI(); showToast('Logged out', 'info');
    });

    /* Edit Account */
    on('editAccountBtn', 'click', () => {
        if (!CURRENT_USER) return;
        $('editAccountName').value = CURRENT_USER.name || '';
        $('editAccountPhone').value = CURRENT_USER.phone || '';
        $('editAccountAddress').value = CURRENT_USER.address || '';
        $('editAccountCitySelect').value = CURRENT_USER.city || '';
        $('editAccountCountry').value = CURRENT_USER.country || '';
        openModal('editAccountModal');
    });
    on('saveEditAccountBtn', 'click', async () => {
        if (!CURRENT_USER) return;
        const upd = {
            name: ($('editAccountName')?.value || '').trim(),
            phone: ($('editAccountPhone')?.value || '').trim(),
            address: ($('editAccountAddress')?.value || '').trim(),
            city: ($('editAccountCitySelect')?.value || $('editAccountCityOther')?.value || '').trim(),
            country: $('editAccountCountry')?.value || null
        };
        const { error } = await supabase.from('users').update(upd).eq('id', CURRENT_USER.id);
        if (error) { showToast('Update failed: ' + error.message, 'error'); return; }
        Object.assign(CURRENT_USER, upd);
        try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
        refreshAuthUI(); closeModal('editAccountModal');
        showToast('✅ Account updated', 'success');
    });

    /* Emoji Picker */
    const EMOJIS = ['👤','😀','😎','🤩','🧑','👨','👩','🧔','👨‍💼','👩‍💼','🧑‍💻','🧑‍🍳','🧑‍🎓','🧑‍⚕️','🧑‍🚀','🐵','🐶','🦁','🐯','🐼','🦊','🐻','🐨','🐸'];
    function openEmojiPicker() {
        const grid = $('emojiGrid');
        if (grid) {
            grid.innerHTML = EMOJIS.map(e => `<button type="button" class="emoji-option" data-emoji="${e}">${e}</button>`).join('');
            qsa('.emoji-option', grid).forEach(b => b.addEventListener('click', () => {
                const e = b.dataset.emoji;
                if ($('userAvatarEmoji')) { $('userAvatarEmoji').textContent = e; $('userAvatarEmoji').style.display = 'inline-block'; }
                if ($('profileAvatarEmoji')) $('profileAvatarEmoji').textContent = e;
                if ($('regAvatarPreview')) $('regAvatarPreview').textContent = e;
                if (CURRENT_USER) { CURRENT_USER.avatar_emoji = e; try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {} }
                closeModal('emojiPickerModal'); showToast('Avatar updated', 'success');
            }));
        }
        openModal('emojiPickerModal');
    }
    on('userAvatarContainer', 'click', openEmojiPicker);
    on('profileAvatarLarge', 'click', openEmojiPicker);
    on('regPickEmojiBtn', 'click', openEmojiPicker);
    on('emojiUploadImageBtn', 'click', () => $('avatarUploadInput')?.click());
    on('regUploadImageBtn', 'click', () => $('regAvatarUploadInput')?.click());
    on('avatarUploadInput', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = () => {
            if ($('userAvatarEmoji')) $('userAvatarEmoji').style.display = 'none';
            if ($('userAvatarImg')) { $('userAvatarImg').src = r.result; $('userAvatarImg').style.display = 'inline-block'; }
            showToast('Avatar uploaded', 'success');
        };
        r.readAsDataURL(f);
    });

    /* Map */
    on('mapButton', 'click', () => {
        const addr = [$('profileAddress')?.textContent, $('profileCity')?.textContent, $('profileCountry')?.textContent].filter(x => x && x !== '—').join(', ') || 'Sierra Leone';
        if ($('mapIframe')) $('mapIframe').src = `https://www.google.com/maps?q=${encodeURIComponent(addr)}&output=embed`;
        openModal('mapModal');
    });

    /* Charges */
    on('amountInput', 'input', recalcCharges);
    recalcCharges();

    /* TX ID */
    on('generateTxBtn', 'click', () => { if ($('transactionId')) $('transactionId').value = genTxId(); showToast('TX ID generated', 'success', 1500); });
    on('copyTxBtn', 'click', async () => {
        const v = $('transactionId')?.value; if (!v) return showToast('Nothing to copy', 'warn');
        try { await navigator.clipboard.writeText(v); showToast('TX ID copied', 'success', 1500); } catch { showToast('Copy failed', 'error'); }
    });

    /* Intl toggle */
    let isIntl = false;
    on('intlToggleBtn', 'click', () => {
        isIntl = !isIntl;
        if ($('intlToggleBtn')) $('intlToggleBtn').style.background = isIntl ? '#2c7da0' : '';
        if ($('countryWrapper')) $('countryWrapper').style.display = isIntl ? 'block' : 'none';
        showToast(isIntl ? 'International mode' : 'Local mode', 'info', 1500);
    });
    on('addClientBtnHeader', 'click', () => openModal('addClientModal'));
    on('localAgentBtn', 'click', () => {
        const list = $('mbFourAgentList');
        if (list) {
            if (!AGENTS_CACHE.length) list.innerHTML = '<div style="padding:10px;font-size:.8rem;color:#7f8c8d;">No agents available.</div>';
            else {
                list.innerHTML = AGENTS_CACHE.map(a => `
                    <div class="agent-dropdown-item" data-agent-id="${esc(a.id)}" style="background:#f8fafc;color:#1e3b4a;margin-bottom:6px;border-radius:8px;padding:10px;">
                        <div class="agent-logo-fallback" style="background:#2c7da0;color:#fff;">${esc((a.business_name || 'AG').substring(0,2).toUpperCase())}</div>
                        <div class="agent-info"><div class="agent-name" style="color:#1e3b4a;font-weight:700;">${esc(a.business_name || a.owner_name || 'Agent')}</div></div>
                    </div>`).join('');
                qsa('.agent-dropdown-item', list).forEach(it => it.addEventListener('click', () => {
                    const a = AGENTS_CACHE.find(x => String(x.id) === it.dataset.agentId);
                    if (a) { selectAgentForMainForm(a); closeModal('mbFourAgentPicker'); }
                }));
            }
        }
        openModal('mbFourAgentPicker');
    });

    /* Add Client */
    on('saveClientBtn', 'click', async () => {
        const name = ($('newClientName')?.value || '').trim();
        const phone = ($('newClientPhone')?.value || '').trim();
        if (!name || !phone) return showToast('Name and phone required', 'warn');
        const { error } = await supabase.from('clients').insert({
            name, phone,
            address: ($('newClientAddress')?.value || '').trim(),
            city: $('newClientCitySelect')?.value || '',
            country: $('newClientCountrySelect')?.value || '',
            agent_id: QuickPayCtx.localAgentId || null,
            created_at: new Date().toISOString()
        });
        if (error) return showToast('Save failed: ' + error.message, 'error');
        closeModal('addClientModal'); showToast('✅ Client saved', 'success');
        if ($('clientName')) $('clientName').value = name;
        if ($('clientPhone')) $('clientPhone').value = phone;
        if ($('clientSectionTitle')) $('clientSectionTitle').style.display = 'block';
        if ($('clientFieldsRow')) $('clientFieldsRow').style.display = 'flex';
    });

    /* Inline converter */
    ['inlineConvFrom','inlineConvTo','inlineConvAmount'].forEach(id => on(id, 'input', convertInline));
    convertInline();

    /* Local agent panel */
    on('localAgentClearBtn', 'click', clearProductSelection);
    on('localAgentWhatsAppBtn', 'click', () => { if (QuickPayCtx.localAgentPhone) window.open(`https://wa.me/${QuickPayCtx.localAgentPhone.replace(/\D/g,'')}`, '_blank'); });
    on('localAgentSmsBtn', 'click', () => { if (QuickPayCtx.localAgentPhone) window.open(`sms:${QuickPayCtx.localAgentPhone}`, '_blank'); });

    /* Main form submit */
    $('mainForm')?.addEventListener('submit', async e => {
        e.preventDefault();
        if (QuickPayCtx.localAgentId) {
            if ($('agentNameSelect')) $('agentNameSelect').value = QuickPayCtx.localAgentId;
            if ($('agentPhone') && !$('agentPhone').value) $('agentPhone').value = QuickPayCtx.localAgentPhone;
        }
        const payload = {
            sender_name: $('senderName')?.value || '',
            sender_phone: $('senderPhone')?.value || '',
            sender_address: $('senderAddress')?.value || '',
            sender_city: ($('senderCitySelect')?.value || $('senderCityOther')?.value || ''),
            amount: parseFloat($('amountInput')?.value || 0) || 0,
            agent_name: $('agentName')?.value || '',
            agent_phone: $('agentPhone')?.value || '',
            tx_id: $('transactionId')?.value || '',
            provider_tx_id: $('providerTxId')?.value || '',
            transfer_code: $('mainTransferCode')?.value || '',
            currency: $('currencySymbol')?.textContent || 'SLL',
            status: 'pending',
            created_at: new Date().toISOString(),
            user_id: CURRENT_USER?.id || null
        };
        if (!payload.sender_name || !payload.sender_phone || !payload.amount) return showToast('Fill sender name, phone, amount', 'warn', 3000);
        const { error } = await supabase.from('transactions').insert(payload);
        if (error) return showToast('Submit failed: ' + error.message, 'error', 4000);
        showToast('✅ Transaction submitted', 'success', 3000);
        e.target.reset(); clearProductSelection(); recalcCharges();
    });

    /* Quick Pay */
    on('addBizBtn', 'click', () => {
        window.__bizDraftGoods = [];
        if ($('bizImageGrid')) $('bizImageGrid').innerHTML = '';
        if ($('bizImageCount')) $('bizImageCount').textContent = '0 / 10';
        openModal('addBizModal');
    });
    on('bizAddImageBtn', 'click', () => $('bizImageInput')?.click());
    on('bizImageInput', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        if (window.__bizDraftGoods.length >= 10) return showToast('Max 10', 'warn');
        const r = new FileReader();
        r.onload = () => {
            window.__bizDraftGoods.push({ name: 'New item', price: 0, kind: 'product', quality: 'Standard', icon: '📦', image: r.result, quantity: 1 });
            renderBizDraftGrid();
        };
        r.readAsDataURL(f); e.target.value = '';
    });
    on('bizClearImagesBtn', 'click', () => { window.__bizDraftGoods = []; renderBizDraftGrid(); });
    on('submitAddBizBtn', 'click', async () => {
        const name = ($('bizName')?.value || '').trim();
        const contact = ($('bizContact')?.value || '').trim();
        const mobileMoney = ($('bizMobileMoney')?.value || '').trim();
        const city = ($('bizCitySelect')?.value || $('bizCityOther')?.value || '').trim();
        const country = $('bizCountrySelect')?.value || '';
        const errEl = $('addBizError'), okEl = $('addBizSuccess');
        if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
        if (okEl) { okEl.style.display = 'none'; okEl.textContent = ''; }
        if (!name || !contact || !mobileMoney || !city || !country) {
            if (errEl) { errEl.textContent = 'Fill all required fields'; errEl.style.display = 'block'; }
            return;
        }
        const { error } = await supabase.from('pending_items').insert({
            type: 'business', submitted_by: CURRENT_USER?.name || 'user', country,
            status: 'pending', submitted_at: new Date().toISOString(),
            data: {
                name, contact, mobile_money: mobileMoney,
                type: $('bizType')?.value || 'Other',
                icon: $('bizIcon')?.value || '🏪',
                city, country, address: ($('bizAddress')?.value || '').trim(),
                website: ($('bizWebsite')?.value || '').trim(),
                owner_name: CURRENT_USER?.name || null,
                goods: window.__bizDraftGoods.slice()
            }
        });
        if (error) { if (errEl) { errEl.textContent = 'Submit failed: ' + error.message; errEl.style.display = 'block'; } return; }
        if (okEl) { okEl.textContent = '✅ Submitted for approval'; okEl.style.display = 'block'; }
        showToast('✅ Business submitted', 'success');
        setTimeout(() => closeModal('addBizModal'), 1200);
    });

    /* Edit Biz auth */
    on('editBizStripBtn', 'click', () => {
        openModal('editBizAuthModal');
        if ($('editBizAuthError')) $('editBizAuthError').textContent = '';
        if ($('editBizAuthName')) $('editBizAuthName').value = '';
        if ($('editBizAuthPhone')) $('editBizAuthPhone').value = '';
        if ($('editBizAuthPin')) $('editBizAuthPin').value = '';
    });
    on('editBizAuthCancelBtn', 'click', () => closeModal('editBizAuthModal'));
    on('editBizAuthConfirmBtn', 'click', async () => {
        const name = ($('editBizAuthName')?.value || '').trim();
        const phone = ($('editBizAuthPhone')?.value || '').trim();
        const pin = ($('editBizAuthPin')?.value || '').trim();
        if (!name || !phone) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'Enter name and phone'; return; }
        const { data } = await supabase.from('businesses').select('*').ilike('name', name).or(`contact.eq.${phone},mobile_money.eq.${phone}`).limit(1);
        if (!data || !data.length) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'No matching business'; return; }
        if (data[0].pin && data[0].pin !== pin) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'Invalid PIN'; return; }
        closeModal('editBizAuthModal'); showToast(`Welcome ${data[0].name}`, 'success');
    });

    /* Footer — About / Dev / Contact / How / Subscribe / Report / Others */
    function showInfo(title, body) {
        if ($('modalTitle')) $('modalTitle').textContent = title;
        if ($('modalBody')) $('modalBody').innerHTML = body;
        openModal('infoModal');
    }
    on('aboutAppBtn', 'click', () => showInfo('ℹ️ About AfriPay', '<p style="font-size:.82rem;line-height:1.6;color:#1e3b4a;">AfriPay is a cross-border mobile money platform built for Africa.</p>'));
    on('aboutDevBtn', 'click', () => showInfo('👨‍💻 Developer', '<p style="font-size:.82rem;line-height:1.6;color:#1e3b4a;">Built with ❤️ for Africa.<br>dev@afripay.app</p>'));
    on('contactBtn', 'click', () => showInfo('📞 Contact Us', '<p style="font-size:.82rem;line-height:1.6;color:#1e3b4a;">support@afripay.app<br>WhatsApp: +232 73 671 566</p>'));
    on('howToBtn', 'click', () => showInfo('📖 How It Works', `
        <ol style="font-size:.82rem;line-height:1.7;color:#1e3b4a;padding-left:1rem;">
            <li><strong>Register</strong> or log in.</li>
            <li>Pick a business from <strong>Quick Pay</strong>.</li>
            <li>Choose a product — the local agent locks automatically.</li>
            <li>Fill sender details and submit.</li>
            <li>You receive a receipt with the TX ID.</li>
        </ol>`));

    on('subscribeBtn', 'click', () => openModal('subscribeModal'));
    on('submitSubscribeBtn', 'click', async () => {
        const email = $('subEmail')?.value.trim(); if (!email) return showToast('Enter email', 'warn');
        const { error } = await supabase.from('subscribers').insert({ email, subscribed_at: new Date().toISOString() });
        if (error) return showToast('Subscribe failed: ' + error.message, 'error');
        closeModal('subscribeModal'); showToast('✅ Subscribed!', 'success');
    });

    on('reportAppBtn', 'click', () => openModal('reportModal'));
    on('submitReportBtn', 'click', async () => {
        const name = $('reportName')?.value.trim();
        const phone = $('reportPhone')?.value.trim();
        const category = $('reportCategory')?.value;
        const details = $('reportDetails')?.value.trim();
        if (!name || !phone || !category || !details) return showToast('Fill all fields', 'warn');
        const { error } = await supabase.from('complaints').insert({ name, phone, category, details, status: 'pending', created_at: new Date().toISOString() });
        if (error) return showToast('Report failed: ' + error.message, 'error');
        closeModal('reportModal'); showToast('🚨 Report submitted', 'success');
    });

    /* Converter (footer) */
    on('currencyConverterBtn', 'click', () => {
        convertModal();
        openModal('currencyConverterModal');
    });
    on('convCloseBtn', 'click', () => closeModal('currencyConverterModal'));
    on('converterCloseXBtn', 'click', () => closeModal('currencyConverterModal'));
    ['convFromCurrency','convCountrySelect','convAmount'].forEach(id => on(id, 'input', convertModal));
    convertModal();

    /* Others dropdown */
    on('othersBtn', 'click', e => { e.stopPropagation(); $('othersDropdownMenu')?.classList.toggle('open'); });
    document.addEventListener('click', e => {
        const m = $('othersDropdownMenu');
        if (m && !m.contains(e.target) && e.target !== $('othersBtn')) m.classList.remove('open');
    });
    on('directPayBtn', 'click', () => { $('othersDropdownMenu')?.classList.remove('open'); showToast('💳 DirectPay coming soon', 'info'); });
    on('watuPayBtn', 'click', () => { $('othersDropdownMenu')?.classList.remove('open'); showToast('🌍 WatuPay coming soon', 'info'); });
    on('weBineBtn', 'click', () => { $('othersDropdownMenu')?.classList.remove('open'); showToast('🏦 WeBine coming soon', 'info'); });

    /* Agent registration */
    on('generatePasswordBtn', 'click', () => {
        const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let s = ''; for (let i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)];
        if ($('agentPassword')) $('agentPassword').value = s;
    });
    on('generatePinBtn', 'click', () => {
        if ($('agentPin')) $('agentPin').value = String(Math.floor(10000 + Math.random() * 90000));
    });
    on('viewAgreementBtn', 'click', () => {
        if ($('agreementBody')) $('agreementBody').innerHTML = `
            <p style="line-height:1.6;">By registering as an AfriPay agent, you agree to:</p>
            <ul style="line-height:1.7;padding-left:1.2rem;">
                <li>Comply with local mobile money regulations</li>
                <li>Deliver transactions within 24 hours</li>
                <li>Pay 7% commission on PayBack transactions</li>
                <li>Maintain accurate customer records</li>
            </ul>`;
        if ($('agreementAgreeBtn')) $('agreementAgreeBtn').disabled = false;
        openModal('agreementModal');
    });
    on('agreementAgreeBtn', 'click', () => {
        if ($('agreementStatusText')) { $('agreementStatusText').textContent = '✅ Signed'; $('agreementStatusText').style.color = '#1c6e3f'; }
        closeModal('agreementModal'); showToast('Agreement signed', 'success');
    });
    on('agreementCloseBtn', 'click', () => closeModal('agreementModal'));
    on('agreementCloseXBtn', 'click', () => closeModal('agreementModal'));
    on('generateCollateralBtn', 'click', () => {
        if ($('collateralUssdDisplay')) { $('collateralUssdDisplay').textContent = '*144*4*1000#'; $('collateralUssdDisplay').style.display = 'block'; }
    });
    on('submitAgentRegistrationBtn', 'click', async () => {
        const payload = {
            business_name: $('agentBusinessName')?.value || '',
            address: $('agentAddress')?.value || '',
            city: ($('agentCitySelect')?.value || $('agentCityOther')?.value || ''),
            reg_number: $('agentRegNumber')?.value || '',
            business_type: $('agentBusinessType')?.value || '',
            owner_name: $('agentOwnerName')?.value || '',
            id_type: $('agentIdType')?.value || '',
            id_number: $('agentIdNumber')?.value || '',
            nin: $('agentNin')?.value || '',
            mobile_money: $('agentMobileMoney')?.value || '',
            collateral_limit: $('agentCollateralLimit')?.value || '',
            country_code: $('agentCountryCode')?.value || '',
            password: $('agentPassword')?.value || '',
            pin: $('agentPin')?.value || '',
            approved: false, is_active: true, status: 'pending',
            created_at: new Date().toISOString()
        };
        if (!payload.business_name || !payload.owner_name || !payload.mobile_money) return showToast('Fill required fields', 'warn');
        const { error } = await supabase.from('agents').insert(payload);
        if (error) return showToast('Register failed: ' + error.message, 'error');
        closeModal('agentRegistrationModal'); showToast('✅ Agent registered — pending approval', 'success', 4000);
        loadAgents();
    });

    /* Chat */
    on('chatToggleBtn', 'click', () => {
        $('chatWindow')?.classList.add('open');
        if ($('chatBackdrop')) $('chatBackdrop').style.display = 'block';
        loadChatMessages();
    });
    on('chatCloseBtn', 'click', () => {
        $('chatWindow')?.classList.remove('open');
        if ($('chatBackdrop')) $('chatBackdrop').style.display = 'none';
    });
    on('chatBackdrop', 'click', () => {
        $('chatWindow')?.classList.remove('open');
        if ($('chatBackdrop')) $('chatBackdrop').style.display = 'none';
    });
    on('chatSendBtn', 'click', sendChatMessage);
    on('chatInput', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); } });
    on('chatGroupsBtn', 'click', e => { e.stopPropagation(); $('chatGroupsMenu')?.classList.toggle('open'); });
    document.addEventListener('click', e => {
        const m = $('chatGroupsMenu');
        if (m && !m.contains(e.target) && e.target !== $('chatGroupsBtn')) m.classList.remove('open');
    });
    qsa('#chatGroupsMenu button').forEach(b => b.addEventListener('click', () => {
        if ($('chatContact')) $('chatContact').textContent = b.textContent.trim();
        $('chatGroupsMenu')?.classList.remove('open');
    }));

    /* Global modal close */
    document.addEventListener('click', e => {
        if (e.target.classList && e.target.classList.contains('modal')) e.target.classList.remove('open');
        if (e.target.classList && e.target.classList.contains('close-modal')) {
            const m = e.target.closest('.modal'); if (m) m.classList.remove('open');
        }
    });

    /* Load agents + businesses */
    loadAgents();
    loadQuickPayBusinesses();

    /* Realtime */
    try {
        supabase.channel('businesses_live')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, () => loadQuickPayBusinesses())
            .subscribe();
    } catch (e) { /* noop */ }
}

/* Run */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}
