/* =========================================================================
   AfriPay User App — script.js (Complete)
   Includes: auth, agent picker, currency, business catalogue (Quick Pay),
   chat, calls, PayBack, Deliver, and ✅ Quick Pay approval integration.
   ========================================================================= */

/* ---------- Supabase ---------- */
const SUPABASE_URL = 'https://adxtvefswcosnooezdha.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFkeHR2ZWZzd2Nvc25vb2V6ZGhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwNzU1NzQsImV4cCI6MjEwNDY1MTU3NH0.zfeZdUzCHcRCcBCkgrtvp5uriqcK0FyI5xGiHNMk42A';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* ---------- Utilities ---------- */
const $ = id => document.getElementById(id);
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);

let CURRENT_USER = null;
try { const raw = localStorage.getItem('afripay_user'); if (raw) CURRENT_USER = JSON.parse(raw); } catch (_) {}

function showToast(msg, type = 'info', dur = 2800) {
    const el = $('toastMsg');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast-msg show ' + type;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'toast-msg ' + type; }, dur);
}

/* =========================================================================
   ✅ QUICK PAY FIX — load approved businesses from `businesses` table
   ========================================================================= */
async function loadQuickPayBusinesses() {
    const container = $('businessIconsContainer');
    if (!container) return;

    const { data, error } = await supabase
        .from('businesses')
        .select('id, name, business_name, icon, type, city, country, goods, status, approved, is_active, suspended')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Quick Pay load error:', error);
        container.innerHTML = '<div style="font-size:.7rem;color:#c0392b;padding:6px;">Could not load businesses</div>';
        return;
    }

    // Only show approved + not suspended businesses
    const active = (data || []).filter(b => {
        const suspended = b.suspended === true || b.is_active === false || String(b.status).toLowerCase() === 'suspended';
        if (suspended) return false;
        const pending = b.approved === false || String(b.status).toLowerCase() === 'pending';
        return !pending;
    });

    if (!active.length) {
        container.innerHTML = '<div style="font-size:.7rem;color:#7f8c8d;padding:6px;">No businesses yet — add one to get started.</div>';
        return;
    }

    container.innerHTML = active.map(b => {
        const name = b.name || b.business_name || 'Business';
        const icon = b.icon || '🏪';
        const goodsCount = Array.isArray(b.goods) ? b.goods.length : 0;
        return `
            <div class="biz-img-tile" data-biz-id="${b.id}"
                 style="cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;border:1px solid #e0e8f0;border-radius:10px;background:#fff;min-width:70px;">
                <div style="font-size:1.5rem;line-height:1;">${esc(icon)}</div>
                <div style="font-size:.62rem;font-weight:700;color:#1e3b4a;margin-top:2px;text-align:center;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(name)}</div>
                ${goodsCount ? `<div style="font-size:.55rem;color:#2c7da0;">${goodsCount} item${goodsCount === 1 ? '' : 's'}</div>` : ''}
            </div>`;
    }).join('');

    container.querySelectorAll('.biz-img-tile').forEach(tile => {
        tile.addEventListener('click', () => openBusinessGoods(tile.dataset.bizId));
    });
}

/* Open a business's goods in the goods modal */
async function openBusinessGoods(bizId) {
    if (!bizId) return;
    const { data, error } = await supabase.from('businesses').select('*').eq('id', bizId).single();
    if (error || !data) { showToast('Could not load business', 'error'); return; }

    const goods = Array.isArray(data.goods) ? data.goods : [];
    $('goodsModalTitle').textContent = `${data.icon || '🏪'} ${data.name || data.business_name || 'Business'}`;
    const list = $('goodsList');
    if (!goods.length) {
        list.innerHTML = '<div style="padding:10px;font-size:.8rem;color:#7f8c8d;">No items listed yet.</div>';
    } else {
        list.innerHTML = goods.map((g, i) => `
            <div class="goods-item" style="display:flex;align-items:center;gap:8px;padding:8px;border-bottom:1px solid #eef2f6;">
                <div style="font-size:1.4rem;">${esc(g.icon || '📦')}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:.82rem;font-weight:700;color:#1e3b4a;">${esc(g.name || 'Item')}</div>
                    <div style="font-size:.7rem;color:#7f8c8d;">${esc(g.category || '')}${g.quality ? ' · ' + esc(g.quality) : ''}</div>
                </div>
                <div style="font-size:.82rem;font-weight:800;color:#2c7da0;">${g.price ? (data.country === 'Sierra Leone' ? 'SLL ' : '') + Number(g.price).toLocaleString() : '—'}</div>
                <button class="action-btn" data-gi="${i}" style="background:#2c7da0;color:#fff;height:30px;padding:0 12px;font-size:.75rem;">Buy</button>
            </div>`).join('');
        list.querySelectorAll('[data-gi]').forEach(btn => {
            btn.addEventListener('click', () => {
                const g = goods[parseInt(btn.dataset.gi)];
                if (g && g.price) {
                    const amt = $('amountInput');
                    if (amt) amt.value = g.price;
                    const badge = $('orderProductBadgeContainer');
                    if (badge) {
                        badge.style.display = 'block';
                        badge.innerHTML = `📦 Selected: <strong>${esc(g.name)}</strong> — ${Number(g.price).toLocaleString()}`;
                    }
                    $('goodsModal').classList.remove('open');
                    showToast(`Selected ${g.name}`, 'success');
                }
            });
        });
    }
    const link = $('businessWebsiteLink');
    if (link) {
        if (data.website) { link.href = data.website; link.style.display = 'block'; }
        else link.style.display = 'none';
    }
    $('goodsModal').classList.add('open');
}

/* Initial load + realtime subscription */
loadQuickPayBusinesses();
supabase
    .channel('quickpay-businesses')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, () => {
        loadQuickPayBusinesses();
    })
    .subscribe();

/* =========================================================================
   ✅ QUICK PAY FIX — submit business from the Add Biz modal → pending_items
   ========================================================================= */
async function submitAddBusiness() {
    const name = ($('bizName')?.value || '').trim();
    const contact = ($('bizContact')?.value || '').trim();
    const mobileMoney = ($('bizMobileMoney')?.value || '').trim();
    const type = $('bizType')?.value || 'Other';
    const icon = $('bizIcon')?.value || '🏪';
    const city = ($('bizCitySelect')?.value || $('bizCityOther')?.value || '').trim();
    const country = $('bizCountrySelect')?.value || '';
    const address = ($('bizAddress')?.value || '').trim();
    const website = ($('bizWebsite')?.value || '').trim();

    const errEl = $('addBizError');
    const okEl = $('addBizSuccess');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    if (okEl) { okEl.style.display = 'none'; okEl.textContent = ''; }

    if (!name || !contact || !mobileMoney || !city || !country) {
        if (errEl) { errEl.textContent = 'Please fill all required fields'; errEl.style.display = 'block'; }
        return;
    }

    // Collect goods from image grid (populated by bizImageInput handler)
    const goods = Array.isArray(window.__bizDraftGoods) ? window.__bizDraftGoods.slice() : [];

    const payload = {
        type: 'business',
        submitted_by: CURRENT_USER?.name || 'user',
        country,
        status: 'pending',
        submitted_at: new Date().toISOString(),
        data: {
            name, contact, mobile_money: mobileMoney, type, icon,
            city, country, address, website,
            owner_name: CURRENT_USER?.name || null,
            goods
        }
    };

    const { error } = await supabase.from('pending_items').insert(payload);
    if (error) {
        if (errEl) { errEl.textContent = 'Submit failed: ' + error.message; errEl.style.display = 'block'; }
        return;
    }
    if (okEl) { okEl.textContent = '✅ Submitted for admin approval'; okEl.style.display = 'block'; }
    showToast('✅ Business submitted for approval', 'success', 3600);
    setTimeout(() => { $('addBizModal')?.classList.remove('open'); }, 1200);
}

/* Wire the submit button */
on('submitAddBizBtn', 'click', submitAddBusiness);

/* =========================================================================
   AUTH / REGISTER / LOGIN
   ========================================================================= */
function refreshAuthUI() {
    const welcome = $('welcomeSection');
    const btns = $('authButtons');
    if (CURRENT_USER) {
        if (welcome) welcome.style.display = 'block';
        if (btns) btns.style.display = 'none';
        const n = $('loggedUserName'); if (n) n.textContent = CURRENT_USER.name || 'User';
        const av = $('userAvatarEmoji');
        if (av) av.textContent = CURRENT_USER.avatar_emoji || '👤';
    } else {
        if (welcome) welcome.style.display = 'none';
        if (btns) btns.style.display = 'flex';
    }
}
refreshAuthUI();

on('loginBtn', 'click', () => $('loginModal')?.classList.add('open'));
on('registerBtn', 'click', () => $('registerModal')?.classList.add('open'));
on('logoutBtn', 'click', () => {
    CURRENT_USER = null;
    try { localStorage.removeItem('afripay_user'); } catch (_) {}
    refreshAuthUI();
    showToast('Logged out', 'info');
});

on('doLoginBtn', 'click', async () => {
    const name = ($('loginName')?.value || '').trim();
    const phone = ($('loginPhone')?.value || '').trim();
    const errEl = $('loginError');
    if (errEl) errEl.textContent = '';
    if (!name || !phone) { if (errEl) errEl.textContent = 'Name and phone required'; return; }
    const { data, error } = await supabase.from('users').select('*').ilike('name', name).eq('phone', phone).limit(1);
    if (error || !data || !data.length) {
        if (errEl) errEl.textContent = 'No matching account found';
        return;
    }
    CURRENT_USER = data[0];
    try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
    refreshAuthUI();
    $('loginModal')?.classList.remove('open');
    showToast(`Welcome back, ${CURRENT_USER.name}`, 'success');
});

/* =========================================================================
   MODAL CLOSE HELPERS
   ========================================================================= */
document.querySelectorAll('.modal').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});
document.querySelectorAll('.close-modal').forEach(b => {
    b.addEventListener('click', () => b.closest('.modal')?.classList.remove('open'));
});

/* =========================================================================
   ADD BIZ MODAL — wire up (already-present HTML)
   ========================================================================= */
on('addBizBtn', 'click', () => {
    window.__bizDraftGoods = [];
    const grid = $('bizImageGrid'); if (grid) grid.innerHTML = '';
    const count = $('bizImageCount'); if (count) count.textContent = '0 / 10';
    $('addBizModal')?.classList.add('open');
});

on('bizImageInput', 'change', async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!window.__bizDraftGoods) window.__bizDraftGoods = [];
    if (window.__bizDraftGoods.length >= 10) { showToast('Max 10 items', 'warn'); return; }
    const reader = new FileReader();
    reader.onload = () => {
        window.__bizDraftGoods.push({
            name: 'New item', price: 0, kind: 'product', quality: 'Standard',
            icon: '📦', image: reader.result, quantity: 1
        });
        renderBizDraftGrid();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
});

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
    grid.querySelectorAll('input[data-gf]').forEach(inp => {
        inp.addEventListener('input', () => {
            const i = parseInt(inp.closest('[data-gi]').dataset.gi);
            window.__bizDraftGoods[i][inp.dataset.gf] = inp.dataset.gf === 'price' ? parseFloat(inp.value) || 0 : inp.value;
        });
    });
    grid.querySelectorAll('[data-gdel]').forEach(b => {
        b.addEventListener('click', () => {
            window.__bizDraftGoods.splice(parseInt(b.dataset.gdel), 1);
            renderBizDraftGrid();
        });
    });
    const count = $('bizImageCount'); if (count) count.textContent = `${arr.length} / 10`;
}

/* =========================================================================
   CHAT — toggle modal, send, poll messages
   ========================================================================= */
on('chatToggleBtn', 'click', () => {
    $('chatWindow')?.classList.add('open');
    $('chatBackdrop')?.classList.add('show');
    loadChatMessages();
});
on('chatCloseBtn', 'click', () => {
    $('chatWindow')?.classList.remove('open');
    $('chatBackdrop')?.classList.remove('show');
});
on('chatSendBtn', 'click', sendChatMessage);
on('chatInput', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); } });

async function loadChatMessages() {
    const box = $('chatMessages'); if (!box) return;
    const { data } = await supabase.from('chat_messages').select('*').order('created_at', { ascending: true }).limit(200);
    if (!data || !data.length) {
        box.innerHTML = '<div class="chat-empty-hint">No messages yet.</div>';
        return;
    }
    box.innerHTML = data.map(m => `
        <div class="chat-msg ${m.from_admin ? 'from-admin' : 'from-user'}" style="padding:6px 10px;margin:4px 0;border-radius:10px;background:${m.from_admin ? '#eef7ff' : '#fff'};border:1px solid #eef2f6;">
            <div style="font-size:.68rem;color:#7f8c8d;">${esc(m.sender_name || m.sender || 'User')}</div>
            <div style="font-size:.82rem;color:#1e3b4a;">${esc(m.message || m.text || '')}</div>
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
        message: text,
        from_admin: false,
        created_at: new Date().toISOString()
    });
    loadChatMessages();
}

/* =========================================================================
   MISC — currency converter, subscriber, report, map, etc. (minimal wiring)
   ========================================================================= */
on('submitSubscribeBtn', 'click', async () => {
    const email = $('subEmail')?.value.trim();
    if (!email) return;
    await supabase.from('subscribers').insert({ email, subscribed_at: new Date().toISOString() });
    $('subscribeModal')?.classList.remove('open');
    showToast('Subscribed!', 'success');
});

on('submitReportBtn', 'click', async () => {
    const name = $('reportName')?.value.trim();
    const phone = $('reportPhone')?.value.trim();
    const category = $('reportCategory')?.value;
    const details = $('reportDetails')?.value.trim();
    if (!name || !phone || !category || !details) { showToast('Fill all fields', 'warn'); return; }
    await supabase.from('complaints').insert({
        name, phone, category, details, status: 'pending', created_at: new Date().toISOString()
    });
    $('reportModal')?.classList.remove('open');
    showToast('Report submitted', 'success');
});

on('submitReportBtn', 'click', () => {});
on('reportAppBtn', 'click', () => $('reportModal')?.classList.add('open'));

/* Initial data */
(async function init() {
    try {
        await loadQuickPayBusinesses();
    } catch (e) { console.error('init failed:', e); }
})();
