/* =========================================================================
   AfriPay User App — script.js (COMPLETE + RESTORED)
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
            select: () => ({
                order: () => ({ limit: noop }),
                eq: () => ({ limit: noop, single: noop }),
                ilike: () => ({ eq: () => ({ limit: noop }) }),
                or: () => ({ limit: noop })
            }),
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
const setVal = (id, v) => { const el = $(id); if (el) el.value = v == null ? '' : v; };
const setTxt = (id, t) => { const el = $(id); if (el) el.textContent = t; };
const setHtml = (id, h) => { const el = $(id); if (el) el.innerHTML = h; };

let CURRENT_USER = null;
try { const raw = localStorage.getItem('afripay_user'); if (raw) CURRENT_USER = JSON.parse(raw); } catch (_) {}

let EMOJI_TARGET = 'user';    // 'user' | 'reg' | 'agentLogo'
let CHAT_GROUP = 'agents';
let ADMIN_MSG_COUNT = 0;
let ADMIN_READ_COUNT = parseInt(localStorage.getItem('afripay_admin_read') || '0', 10) || 0;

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
   DATE / TIME STAMP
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
   FLAGS STRIP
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
   COUNTRY / CITY DATA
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

/* Country calling codes for International mode */
const COUNTRY_CODES = [
    { code: '+232', flag: '🇸🇱', name: 'Sierra Leone' },
    { code: '+224', flag: '🇬🇳', name: 'Guinea' },
    { code: '+221', flag: '🇸🇳', name: 'Senegal' },
    { code: '+220', flag: '🇬🇲', name: 'Gambia' },
    { code: '+231', flag: '🇱🇷', name: 'Liberia' },
    { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
    { code: '+233', flag: '🇬🇭', name: 'Ghana' },
    { code: '+225', flag: '🇨🇮', name: 'Ivory Coast' },
    { code: '+223', flag: '🇲🇱', name: 'Mali' },
    { code: '+226', flag: '🇧🇫', name: 'Burkina Faso' },
    { code: '+227', flag: '🇳🇪', name: 'Niger' },
    { code: '+229', flag: '🇧🇯', name: 'Benin' },
    { code: '+228', flag: '🇹🇬', name: 'Togo' },
    { code: '+237', flag: '🇨🇲', name: 'Cameroon' },
    { code: '+254', flag: '🇰🇪', name: 'Kenya' },
    { code: '+256', flag: '🇺🇬', name: 'Uganda' },
    { code: '+250', flag: '🇷🇼', name: 'Rwanda' },
    { code: '+27',  flag: '🇿🇦', name: 'South Africa' }
];
function populateCountryCodes() {
    const sel = $('countryCodeSelect'); if (!sel) return;
    sel.innerHTML = COUNTRY_CODES.map(c => `<option value="${c.code}" data-flag="${c.flag}">${c.flag} ${c.code} ${c.name}</option>`).join('');
    if ($('flagEmoji')) $('flagEmoji').textContent = COUNTRY_CODES[0].flag;
}

/* Collateral limits for agent registration */
function populateCollateralLimits() {
    const sel = $('agentCollateralLimit'); if (!sel) return;
    const vals = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
    sel.innerHTML = '<option value="">Select limit...</option>' + vals.map(v => `<option value="${v}">${v.toLocaleString()}</option>`).join('');
}

/* ============================================================
   CURRENCIES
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
   I18N
   ============================================================ */
const I18N = {
    en: {
        login:'Login', register:'Register', logout:'Logout',
        sender:'👤 SENDER', name:'Name *', phone:'Phone *', address:'Address', city:'City *',
        amount:'Amount *', agent:'👤 AGENT', agentLabel:'Agent *', addClient:'➕ Client',
        base:'💰 Base:', fee:'📊 Fee (5%):', gst:'🏛️ GST', total:'💵 Total:', currency:'🌍 Currency:',
        operator:'💸 Operator', txId:'🔖 TX ID', gen:'Gen', copy:'Copy',
        providerTxId:'🔐 Provider TX ID', transferCode:'Transfer Code *', submit:'Submit',
        quickPay:'⭐ QUICK PAY ⭐', addBiz:'➕ Add Biz', editBiz:'✏️ Edit Biz',
        about:'About', dev:'Dev', contact:'Contact', subscribe:'Subscribe', how:'📖 How',
        convert:'💱 Convert', report:'🚨 Report', others:'🔗 Others',
        directPay:'💳 DirectPay +', watuPay:'🌍 WatuPay', weBine:'🏦 WeBine',
        chooseAvatar:'😊 Choose Your Avatar'
    },
    fr: {
        login:'Connexion', register:'S\'inscrire', logout:'Déconnexion',
        sender:'👤 EXPÉDITEUR', name:'Nom *', phone:'Téléphone *', address:'Adresse', city:'Ville *',
        amount:'Montant *', agent:'👤 AGENT', agentLabel:'Agent *', addClient:'➕ Client',
        base:'💰 Base :', fee:'📊 Frais (5%) :', gst:'🏛️ TVA', total:'💵 Total :', currency:'🌍 Devise :',
        operator:'💸 Opérateur', txId:'🔖 ID TX', gen:'Gén', copy:'Copier',
        providerTxId:'🔐 ID TX Fournisseur', transferCode:'Code de transfert *', submit:'Soumettre',
        quickPay:'⭐ PAIEMENT RAPIDE ⭐', addBiz:'➕ Ajouter Biz', editBiz:'✏️ Modifier Biz',
        about:'À propos', dev:'Dév', contact:'Contact', subscribe:'S\'abonner', how:'📖 Comment',
        convert:'💱 Convertir', report:'🚨 Signaler', others:'🔗 Autres',
        directPay:'💳 DirectPay +', watuPay:'🌍 WatuPay', weBine:'🏦 WeBine',
        chooseAvatar:'😊 Choisissez votre avatar'
    },
    ar: {
        login:'تسجيل الدخول', register:'تسجيل', logout:'خروج',
        sender:'👤 المرسل', name:'الاسم *', phone:'الهاتف *', address:'العنوان', city:'المدينة *',
        amount:'المبلغ *', agent:'👤 الوكيل', agentLabel:'الوكيل *', addClient:'➕ عميل',
        base:'💰 الأساس:', fee:'📊 الرسوم (5%):', gst:'🏛️ ضريبة', total:'💵 الإجمالي:', currency:'🌍 العملة:',
        operator:'💸 المشغل', txId:'🔖 معرف المعاملة', gen:'توليد', copy:'نسخ',
        providerTxId:'🔐 معرف مزود المعاملة', transferCode:'رمز التحويل *', submit:'إرسال',
        quickPay:'⭐ دفع سريع ⭐', addBiz:'➕ إضافة عمل', editBiz:'✏️ تعديل عمل',
        about:'حول', dev:'المطور', contact:'اتصل', subscribe:'اشترك', how:'📖 كيف',
        convert:'💱 تحويل', report:'🚨 إبلاغ', others:'🔗 أخرى',
        directPay:'💳 DirectPay +', watuPay:'🌍 WatuPay', weBine:'🏦 WeBine',
        chooseAvatar:'😊 اختر الصورة الرمزية'
    },
    es: {
        login:'Iniciar sesión', register:'Registrarse', logout:'Cerrar sesión',
        sender:'👤 REMITENTE', name:'Nombre *', phone:'Teléfono *', address:'Dirección', city:'Ciudad *',
        amount:'Monto *', agent:'👤 AGENTE', agentLabel:'Agente *', addClient:'➕ Cliente',
        base:'💰 Base:', fee:'📊 Comisión (5%):', gst:'🏛️ IVA', total:'💵 Total:', currency:'🌍 Moneda:',
        operator:'💸 Operador', txId:'🔖 ID TX', gen:'Gen', copy:'Copiar',
        providerTxId:'🔐 ID TX Proveedor', transferCode:'Código de transferencia *', submit:'Enviar',
        quickPay:'⭐ PAGO RÁPIDO ⭐', addBiz:'➕ Añadir Biz', editBiz:'✏️ Editar Biz',
        about:'Acerca de', dev:'Dev', contact:'Contacto', subscribe:'Suscribirse', how:'📖 Cómo',
        convert:'💱 Convertir', report:'🚨 Reportar', others:'🔗 Otros',
        directPay:'💳 DirectPay +', watuPay:'🌍 WatuPay', weBine:'🏦 WeBine',
        chooseAvatar:'😊 Elige tu avatar'
    }
};
function applyTranslations(lang) {
    const dict = I18N[lang] || I18N.en;
    qsa('[data-i18n]').forEach(el => {
        const k = el.getAttribute('data-i18n');
        let t = dict[k];
        if (!t) return;
        // Special case: agent labels in form should use agentLabel
        if (k === 'agent' && el.tagName === 'LABEL' && dict.agentLabel) t = dict.agentLabel;
        if (el.children.length === 0) {
            el.textContent = t;
        } else {
            for (const n of el.childNodes) {
                if (n.nodeType === 3 && n.textContent.trim()) { n.textContent = t + ' '; break; }
            }
        }
    });
}

/* ============================================================
   QUICK PAY + LOCAL AGENT LOCK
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
    if (agentRef) {
        const r = await supabase.from('agents').select('*').eq('id', agentRef).limit(1);
        agent = r.data && r.data[0];
    }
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
    if (product.price) setVal('amountInput', product.price);
    const sel = $('agentNameSelect');
    if (sel) {
        if (!Array.from(sel.options).some(o => o.value === agent.id)) sel.add(new Option(QuickPayCtx.localAgentName, agent.id, true, true));
        sel.value = agent.id;
        sel.disabled = true;
        sel.style.background = '#eef7ff';
        sel.style.borderColor = '#2c7da0';
        sel.style.fontWeight = '700';
        sel.style.cursor = 'not-allowed';
    }
    setVal('agentPhone', QuickPayCtx.localAgentPhone);
    setVal('agentName', QuickPayCtx.localAgentName);
    setTxt('localAgentName', QuickPayCtx.localAgentName);
    setTxt('localAgentPhone', QuickPayCtx.localAgentPhone);
    if ($('localAgentDetails')) $('localAgentDetails').style.display = 'block';
    if ($('agentLockBadge')) $('agentLockBadge').style.display = 'inline-flex';
    if ($('selectedAgentName')) $('selectedAgentName').textContent = QuickPayCtx.localAgentName;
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
    if (agent.collateral_limit) {
        const ai = $('amountLimitIndicator');
        if (ai) { ai.textContent = `Limit: ${Number(agent.collateral_limit).toLocaleString()}`; ai.style.display = 'inline'; }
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
    setVal('agentPhone', '');
    setVal('agentName', '');
    setVal('amountInput', '');
    if ($('localAgentDetails')) $('localAgentDetails').style.display = 'none';
    if ($('agentLockBadge')) $('agentLockBadge').style.display = 'none';
    const ai = $('amountLimitIndicator'); if (ai) { ai.style.display = 'none'; ai.textContent = ''; }
    showToast('Product selection cleared', 'info', 2000);
    recalcCharges();
}

/* ============================================================
   AGENTS + DROPDOWN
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
        const lockedId = QuickPayCtx.localAgentId;
        sel.innerHTML = '<option value="">-- Select Agent --</option>' + AGENTS_CACHE.map(a =>
            `<option value="${esc(a.id)}">${esc(a.business_name || a.owner_name || 'Agent')}</option>`).join('');
        if (lockedId) {
            if (!Array.from(sel.options).some(o => o.value === lockedId)) {
                sel.add(new Option(QuickPayCtx.localAgentName || 'Agent', lockedId, true, true));
            }
            sel.value = lockedId;
            sel.disabled = true;
            sel.style.background = '#eef7ff';
            sel.style.borderColor = '#2c7da0';
            sel.style.fontWeight = '700';
            sel.style.cursor = 'not-allowed';
        }
    }
}
function selectAgentForMainForm(agent) {
    const sel = $('agentNameSelect'); if (sel) sel.value = agent.id;
    setVal('agentPhone', agent.mobile_money || agent.phone || '');
    setVal('agentName', agent.business_name || agent.owner_name || '');
    if ($('selectedAgentName')) $('selectedAgentName').textContent = agent.business_name || agent.owner_name || 'Agent';
    if (agent.collateral_limit) {
        const ai = $('amountLimitIndicator');
        if (ai) { ai.textContent = `Limit: ${Number(agent.collateral_limit).toLocaleString()}`; ai.style.display = 'inline'; }
    }
    showToast(`Agent: ${agent.business_name || agent.owner_name}`, 'success', 2000);
}

/* ============================================================
   CHARGE CALCULATION
   ============================================================ */
function recalcCharges() {
    const amt = parseFloat($('amountInput')?.value || 0) || 0;
    const fee = amt * 0.05;
    const gst = fee * 0.15;
    const total = amt + fee + gst;
    setTxt('displayAmount', fmt(amt));
    setTxt('chargeAmount', fmt(fee));
    setTxt('gstAmount', fmt(gst));
    setTxt('totalAmount', fmt(total));
    setTxt('cbsCarrear', fmt(amt * 0.03));
    setTxt('cbsLocal', fmt(amt * 0.01));
    setTxt('cbsServices', fmt(amt * 0.01));
    setTxt('cbsTotal', fmt(amt * 0.05));
}

/* ============================================================
   TX ID GENERATE/COPY
   ============================================================ */
function genTxId() {
    const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let s = 'TX'; for (let i = 0; i < 10; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
}

/* ============================================================
   INLINE CONVERTER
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
   MODAL CONVERTER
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
    setTxt('convBase', base.toFixed(2) + ' ' + from);
    setTxt('convCarrear', carrear.toFixed(2));
    setTxt('convLocal', local.toFixed(2));
    setTxt('convServices', services.toFixed(2));
    setTxt('convTotal', total.toFixed(2) + ' ' + from);
    setTxt('convRate', `1 ${from} = ${(t/f).toFixed(4)} ${to}`);
    setTxt('convRecipient', recipient.toFixed(2) + ' ' + to);
}

/* ============================================================
   AUTH UI
   ============================================================ */
function refreshAuthUI() {
    const w = $('welcomeSection'), b = $('authButtons'), f = $('mainFormContainer');
    if (CURRENT_USER) {
        if (w) w.style.display = 'block';
        if (b) b.style.display = 'none';
        if (f) f.style.display = 'block';
        setTxt('loggedUserName', CURRENT_USER.name || 'User');

        if (CURRENT_USER.avatar_image) {
            if ($('userAvatarEmoji')) $('userAvatarEmoji').style.display = 'none';
            if ($('userAvatarImg')) { $('userAvatarImg').src = CURRENT_USER.avatar_image; $('userAvatarImg').style.display = 'inline-block'; }
            if ($('profileAvatarEmoji')) $('profileAvatarEmoji').style.display = 'none';
            if ($('profileAvatarImg')) { $('profileAvatarImg').src = CURRENT_USER.avatar_image; $('profileAvatarImg').style.display = 'block'; }
        } else {
            const emoji = CURRENT_USER.avatar_emoji || '👤';
            if ($('userAvatarEmoji')) { $('userAvatarEmoji').textContent = emoji; $('userAvatarEmoji').style.display = 'inline-block'; }
            if ($('userAvatarImg')) $('userAvatarImg').style.display = 'none';
            if ($('profileAvatarEmoji')) { $('profileAvatarEmoji').textContent = emoji; $('profileAvatarEmoji').style.display = 'inline-block'; }
            if ($('profileAvatarImg')) $('profileAvatarImg').style.display = 'none';
        }

        setTxt('profileCity', CURRENT_USER.city || '—');
        setTxt('profileCountry', CURRENT_USER.country || '—');
        setTxt('profileAddress', CURRENT_USER.address || '—');

        if ($('senderName') && !$('senderName').value) $('senderName').value = CURRENT_USER.name || '';
        if ($('senderPhone') && !$('senderPhone').value) $('senderPhone').value = CURRENT_USER.phone || '';
        if ($('senderAddress') && !$('senderAddress').value) $('senderAddress').value = CURRENT_USER.address || '';
        const sc = $('senderCitySelect');
        if (sc && CURRENT_USER.city && Array.from(sc.options).some(o => o.value === CURRENT_USER.city)) sc.value = CURRENT_USER.city;

        refreshAdminBadge();
    } else {
        if (w) w.style.display = 'none';
        if (b) b.style.display = 'flex';
        if (f) f.style.display = 'none';
        setTxt('profileCity', '—');
        setTxt('profileCountry', '—');
        setTxt('profileAddress', '—');
    }
}

/* ============================================================
   CHAT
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
    await refreshAdminBadge();
    markAdminRead();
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

async function insertMediaMessage(icon, name) {
    await supabase.from('chat_messages').insert({
        sender: CURRENT_USER?.name || 'User',
        sender_name: CURRENT_USER?.name || 'User',
        message: `${icon} ${name}`, from_admin: false, created_at: new Date().toISOString()
    });
    loadChatMessages();
    showToast(`${icon} sent`, 'success', 1500);
}

async function refreshAdminBadge() {
    const btn = $('headerAdminBadge'); if (!btn) return;
    let total = 0;
    try {
        const { data } = await supabase.from('chat_messages').select('id').eq('from_admin', true).limit(200);
        total = data ? data.length : 0;
    } catch (_) {}
    ADMIN_MSG_COUNT = total;
    const unread = Math.max(0, total - ADMIN_READ_COUNT);
    setTxt('headerAdminCount', unread);
    btn.style.display = unread > 0 ? 'flex' : 'none';
    const cb = $('chatUnreadBadge');
    if (cb) { cb.textContent = unread; cb.classList.toggle('show', unread > 0); }
}

function markAdminRead() {
    if (ADMIN_READ_COUNT !== ADMIN_MSG_COUNT) {
        ADMIN_READ_COUNT = ADMIN_MSG_COUNT;
        try { localStorage.setItem('afripay_admin_read', String(ADMIN_READ_COUNT)); } catch (_) {}
        refreshAdminBadge();
    }
}

async function loadChatMembers(group) {
    CHAT_GROUP = group || CHAT_GROUP || 'agents';
    const list = $('chatMemberList');
    const online = $('chatOnlineList');
    if (!list) return;
    let members = [];
    try {
        if (CHAT_GROUP === 'agents') {
            const { data } = await supabase.from('agents').select('id,business_name,owner_name,mobile_money').order('business_name');
            members = (data || []).map(a => ({ name: a.business_name || a.owner_name || 'Agent', online: true }));
        } else if (CHAT_GROUP === 'users') {
            const { data } = await supabase.from('users').select('id,name,phone');
            members = (data || []).map(u => ({ name: u.name || 'User', online: false }));
        } else if (CHAT_GROUP === 'clients') {
            const { data } = await supabase.from('clients').select('id,name,phone');
            members = (data || []).map(c => ({ name: c.name || 'Client', online: false }));
        } else {
            members = [{ name: 'Developer', online: true }];
        }
    } catch (_) { members = []; }

    const render = arr => arr.map(m => `
        <div class="chat-member" data-name="${esc(m.name)}">
            <div class="avatar ${m.online ? 'online' : ''}">${esc((m.name || '?').substring(0,2).toUpperCase())}</div>
            <div class="member-name">${esc(m.name)}</div>
        </div>`).join('');

    list.innerHTML = render(members) || '<div style="padding:6px 12px;font-size:.72rem;color:#95a5a6;">No members</div>';
    const onl = members.filter(m => m.online);
    if (online) online.innerHTML = render(onl) || '<div style="padding:6px 12px;font-size:.72rem;color:#95a5a6;">No one online</div>';
    setTxt('chatMemberCount', members.length);
    setTxt('chatOnlineCount', onl.length);

    qsa('.chat-member').forEach(el => el.addEventListener('click', () => {
        if ($('chatContact')) $('chatContact').textContent = el.dataset.name || 'Select a contact';
    }));
}

/* ============================================================
   CALL MODAL
   ============================================================ */
let CALL_TIMER = null, CALL_SECONDS = 0, CALL_MUTED = false, CALL_CAM_OFF = false;
function updateCallTimer() {
    const t = $('callTimer'); if (!t) return;
    const mm = String(Math.floor(CALL_SECONDS / 60)).padStart(2, '0');
    const ss = String(CALL_SECONDS % 60).padStart(2, '0');
    t.textContent = `${mm}:${ss}`;
    CALL_SECONDS++;
}
function startCall(kind = 'audio') {
    CALL_SECONDS = 0;
    setTxt('callStatus', kind === 'video' ? 'Video calling...' : 'Audio calling...');
    if ($('callTimer')) $('callTimer').textContent = '00:00';
    if ($('callVideos')) $('callVideos').innerHTML = `<div style="display:flex;align-items:center;justify-content:center;color:#fff;font-size:3rem;">${kind === 'video' ? '🎥' : '📞'}</div>`;
    clearInterval(CALL_TIMER);
    CALL_TIMER = setInterval(updateCallTimer, 1000);
    openModal('callModal');
}
function endCall() {
    clearInterval(CALL_TIMER); CALL_TIMER = null;
    setTxt('callStatus', 'Call ended');
    closeModal('callModal');
}

/* ============================================================
   RECEIPT
   ============================================================ */
function showReceipt(payload) {
    const body = $('receiptBody'); if (!body) return;
    const amt = Number(payload.amount) || 0;
    const fee = amt * 0.05, gst = fee * 0.15, total = amt + fee + gst;
    body.innerHTML = `
        <div class="receipt-row"><span>Sender</span><strong>${esc(payload.sender_name)}</strong></div>
        <div class="receipt-row"><span>Phone</span><strong>${esc(payload.sender_phone)}</strong></div>
        <div class="receipt-row"><span>Agent</span><strong>${esc(payload.agent_name || '—')}</strong></div>
        <div class="receipt-row"><span>Amount</span><strong>${fmt(amt)} ${esc(payload.currency || 'SLL')}</strong></div>
        <div class="receipt-row"><span>Fee (5%)</span><strong>${fmt(fee)}</strong></div>
        <div class="receipt-row"><span>GST (15% of fee)</span><strong>${fmt(gst)}</strong></div>
        <div class="receipt-row"><span>Total</span><strong>${fmt(total)} ${esc(payload.currency || 'SLL')}</strong></div>
        <div class="receipt-row"><span>TX ID</span><strong>${esc(payload.tx_id || '—')}</strong></div>
        <div class="receipt-row"><span>Provider TX</span><strong>${esc(payload.provider_tx_id || '—')}</strong></div>
        <div class="receipt-row"><span>Date</span><strong>${new Date(payload.created_at).toLocaleString()}</strong></div>
        <div class="receipt-row"><span>Status</span><strong style="color:#f39c12;">${esc(payload.status || 'pending')}</strong></div>
    `;
    const sb = $('receiptSocialButtons');
    if (sb) {
        const text = `AfriPay receipt: ${amt} ${payload.currency || 'SLL'} — TX ${payload.tx_id || ''}`;
        sb.innerHTML = `
            <a class="action-btn whatsapp" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">💬 WhatsApp</a>
            <a class="action-btn" target="_blank" rel="noopener" style="background:#1877f2;" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.href)}&quote=${encodeURIComponent(text)}">📘 Share</a>
        `;
    }
    openModal('receiptModal');
}

/* ============================================================
   ADD BIZ DRAFT GRID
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
    setTxt('bizImageCount', `${arr.length} / 10`);
}

/* ============================================================
   AVATAR / IMAGE PREVIEW HELPERS
   ============================================================ */
function setAvatarImage(target, dataUrl) {
    if (target === 'user') {
        if ($('userAvatarEmoji')) $('userAvatarEmoji').style.display = 'none';
        if ($('userAvatarImg')) { $('userAvatarImg').src = dataUrl; $('userAvatarImg').style.display = 'inline-block'; }
        if ($('profileAvatarEmoji')) $('profileAvatarEmoji').style.display = 'none';
        if ($('profileAvatarImg')) { $('profileAvatarImg').src = dataUrl; $('profileAvatarImg').style.display = 'block'; }
    } else if (target === 'reg') {
        if ($('regAvatarPreview')) $('regAvatarPreview').innerHTML = `<img src="${dataUrl}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;">`;
        if ($('regRemoveImageBtn')) $('regRemoveImageBtn').style.display = 'inline-block';
    } else if (target === 'agentLogo') {
        if ($('agentBizProfilePreviewEmoji')) $('agentBizProfilePreviewEmoji').innerHTML = `<img src="${dataUrl}" style="width:48px;height:48px;border-radius:10px;object-fit:cover;">`;
        if ($('agentRemoveLogoBtn')) $('agentRemoveLogoBtn').style.display = 'inline-block';
    }
}
function removeAvatarImage(target) {
    if (target === 'user') {
        if ($('userAvatarImg')) { $('userAvatarImg').style.display = 'none'; $('userAvatarImg').src = ''; }
        if ($('profileAvatarImg')) { $('profileAvatarImg').style.display = 'none'; $('profileAvatarImg').src = ''; }
        if ($('userAvatarEmoji')) $('userAvatarEmoji').style.display = 'inline-block';
        if ($('profileAvatarEmoji')) $('profileAvatarEmoji').style.display = 'inline-block';
    } else if (target === 'reg') {
        if ($('regAvatarPreview')) $('regAvatarPreview').textContent = '👤';
        if ($('regRemoveImageBtn')) $('regRemoveImageBtn').style.display = 'none';
    } else if (target === 'agentLogo') {
        if ($('agentBizProfilePreviewEmoji')) $('agentBizProfilePreviewEmoji').textContent = '🏢';
        if ($('agentRemoveLogoBtn')) $('agentRemoveLogoBtn').style.display = 'none';
    }
}
function readImageFile(file, cb) {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => cb(r.result);
    r.readAsDataURL(file);
}

/* ============================================================
   LOCAL AGENT PICKER (MB-FOUR)
   ============================================================ */
function openLocalAgentPicker() {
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
}

/* ============================================================
   BOOT
   ============================================================ */
function boot() {
    /* Date/time */
    tickClock();
    setInterval(tickClock, 1000);

    /* Flags */
    renderFlagsStrip();

    /* Country + City selects */
    ['regCountry','bizCountrySelect','newClientCountrySelect','editAccountCountry'].forEach(populateCountrySelect);
    ['senderCitySelect','agentCitySelect','regCitySelect','newClientCitySelect','editAccountCitySelect','bizCitySelect'].forEach(populateAllCities);

    /* Country calling codes + collateral limits */
    populateCountryCodes();
    populateCollateralLimits();

    /* Currencies */
    ['inlineConvFrom','inlineConvTo','convFromCurrency','convCountrySelect'].forEach((id, i) => populateCurrencySelect(id, i < 2 ? 'SLL' : 'GNF'));

    /* Initial translations + auth */
    applyTranslations('en');
    refreshAuthUI();
    refreshAdminBadge();

    /* Language */
    on('langSelect', 'change', e => {
        const lang = e.target.value;
        if ($('langIcon')) $('langIcon').textContent = { en: '🌐', fr: '🇫🇷', ar: '🇸🇦', es: '🇪🇸' }[lang] || '🌐';
        applyTranslations(lang);
        showToast(`Language: ${lang.toUpperCase()}`, 'info', 1500);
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

    /* Country code flag */
    on('countryCodeSelect', 'change', e => {
        const opt = e.target.selectedOptions[0];
        if (opt && $('flagEmoji')) $('flagEmoji').textContent = opt.dataset.flag || '🌍';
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
            avatar_emoji: ($('regAvatarPreview')?.textContent || '👤').trim() || '👤',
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
        setVal('editAccountName', CURRENT_USER.name || '');
        setVal('editAccountPhone', CURRENT_USER.phone || '');
        setVal('editAccountAddress', CURRENT_USER.address || '');
        setVal('editAccountCitySelect', CURRENT_USER.city || '');
        setVal('editAccountCountry', CURRENT_USER.country || '');
        openModal('editAccountModal');
    });
    on('saveEditAccountBtn', 'click', async () => {
        if (!CURRENT_USER) return;
        const errEl = $('editAccountError'); if (errEl) errEl.textContent = '';
        const upd = {
            name: ($('editAccountName')?.value || '').trim(),
            phone: ($('editAccountPhone')?.value || '').trim(),
            address: ($('editAccountAddress')?.value || '').trim(),
            city: ($('editAccountCitySelect')?.value || $('editAccountCityOther')?.value || '').trim(),
            country: $('editAccountCountry')?.value || null
        };
        if (!upd.name || !upd.phone) { if (errEl) errEl.textContent = 'Name and phone required'; return; }
        const { error } = await supabase.from('users').update(upd).eq('id', CURRENT_USER.id);
        if (error) { showToast('Update failed: ' + error.message, 'error'); return; }
        Object.assign(CURRENT_USER, upd);
        try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
        refreshAuthUI(); closeModal('editAccountModal');
        showToast('✅ Account updated', 'success');
    });

    /* Emoji / Avatar picker */
    const EMOJIS = ['👤','😀','😎','🤩','🧑','👨','👩','🧔','👨‍💼','👩‍💼','🧑‍💻','🧑‍🍳','🧑‍🎓','🧑‍⚕️','🧑‍🚀','🐵','🐶','🦁','🐯','🐼','🦊','🐻','🐨','🐸'];
    function openEmojiPicker(target = 'user') {
        EMOJI_TARGET = target;
        const grid = $('emojiGrid');
        if (grid) {
            grid.innerHTML = EMOJIS.map(e => `<button type="button" class="emoji-option" data-emoji="${e}">${e}</button>`).join('');
            qsa('.emoji-option', grid).forEach(b => b.addEventListener('click', () => {
                const e = b.dataset.emoji;
                if (EMOJI_TARGET === 'user') {
                    if ($('userAvatarEmoji')) { $('userAvatarEmoji').textContent = e; $('userAvatarEmoji').style.display = 'inline-block'; }
                    if ($('userAvatarImg')) $('userAvatarImg').style.display = 'none';
                    if ($('profileAvatarEmoji')) { $('profileAvatarEmoji').textContent = e; $('profileAvatarEmoji').style.display = 'inline-block'; }
                    if ($('profileAvatarImg')) $('profileAvatarImg').style.display = 'none';
                    if (CURRENT_USER) {
                        CURRENT_USER.avatar_emoji = e;
                        delete CURRENT_USER.avatar_image;
                        try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
                    }
                } else if (EMOJI_TARGET === 'reg') {
                    if ($('regAvatarPreview')) $('regAvatarPreview').textContent = e;
                    if ($('regRemoveImageBtn')) $('regRemoveImageBtn').style.display = 'none';
                } else if (EMOJI_TARGET === 'agentLogo') {
                    if ($('agentBizProfilePreviewEmoji')) $('agentBizProfilePreviewEmoji').textContent = e;
                    if ($('agentRemoveLogoBtn')) $('agentRemoveLogoBtn').style.display = 'none';
                }
                closeModal('emojiPickerModal');
                showToast('Avatar updated', 'success');
            }));
        }
        openModal('emojiPickerModal');
    }
    on('userAvatarContainer', 'click', () => openEmojiPicker('user'));
    on('profileAvatarLarge', 'click', () => openEmojiPicker('user'));
    on('regPickEmojiBtn', 'click', () => openEmojiPicker('reg'));
    on('agentPickLogoEmojiBtn', 'click', () => openEmojiPicker('agentLogo'));

    on('emojiUploadImageBtn', 'click', () => {
        if (EMOJI_TARGET === 'reg') $('regAvatarUploadInput')?.click();
        else if (EMOJI_TARGET === 'agentLogo') $('agentBizProfileUpload')?.click();
        else $('avatarUploadInput')?.click();
    });
    on('emojiRemoveImageBtn', 'click', () => {
        removeAvatarImage(EMOJI_TARGET);
        if (EMOJI_TARGET === 'user' && CURRENT_USER) {
            delete CURRENT_USER.avatar_image;
            try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
        }
        closeModal('emojiPickerModal');
        showToast('Image removed', 'info', 1500);
    });

    on('regUploadImageBtn', 'click', () => $('regAvatarUploadInput')?.click());
    on('regRemoveImageBtn', 'click', () => removeAvatarImage('reg'));
    on('regAvatarUploadInput', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        readImageFile(f, result => setAvatarImage('reg', result));
        e.target.value = '';
    });

    on('avatarUploadInput', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        readImageFile(f, result => {
            setAvatarImage('user', result);
            if (CURRENT_USER) {
                CURRENT_USER.avatar_image = result;
                try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
            }
        });
        e.target.value = '';
    });

    on('agentUploadLogoBtn', 'click', () => $('agentBizProfileUpload')?.click());
    on('agentRemoveLogoBtn', 'click', () => removeAvatarImage('agentLogo'));
    on('agentBizProfileUpload', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        readImageFile(f, result => setAvatarImage('agentLogo', result));
        e.target.value = '';
    });
    on('agentIdUpload', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const preview = $('agentIdPreview');
        if (preview && f.type.startsWith('image/')) {
            readImageFile(f, result => { preview.src = result; preview.style.display = 'block'; });
        } else if (preview) {
            preview.style.display = 'none';
        }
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
    on('generateTxBtn', 'click', () => { setVal('transactionId', genTxId()); showToast('TX ID generated', 'success', 1500); });
    on('copyTxBtn', 'click', async () => {
        const v = $('transactionId')?.value; if (!v) return showToast('Nothing to copy', 'warn');
        try { await navigator.clipboard.writeText(v); showToast('TX ID copied', 'success', 1500); } catch { showToast('Copy failed', 'error'); }
    });

    /* Provider TX ID validation */
    on('providerTxId', 'input', () => {
        const e = $('providerTxIdError'); if (e) { e.style.display = 'none'; e.textContent = ''; }
    });
    on('mainTransferCode', 'input', () => {
        const e = $('mainTransferCodeError'); if (e) { e.style.display = 'none'; e.textContent = ''; }
    });

    /* Mode row */
    let isIntl = false;
    on('intlToggleBtn', 'click', () => {
        isIntl = !isIntl;
        if ($('intlToggleBtn')) $('intlToggleBtn').style.background = isIntl ? '#2c7da0' : '';
        if ($('countryWrapper')) $('countryWrapper').style.display = isIntl ? 'block' : 'none';
        if ($('mainTransferCodeGroup')) $('mainTransferCodeGroup').style.display = isIntl ? 'block' : 'none';
        showToast(isIntl ? 'International mode' : 'Local mode', 'info', 1500);
    });
    on('addClientBtnHeader', 'click', () => openModal('addClientModal'));
    on('localAgentBtn', 'click', openLocalAgentPicker);
    on('mainMmBtn', 'click', openLocalAgentPicker);

    /* Add Client */
    on('saveClientBtn', 'click', async () => {
        const name = ($('newClientName')?.value || '').trim();
        const phone = ($('newClientPhone')?.value || '').trim();
        const errEl = $('addClientError'); if (errEl) errEl.textContent = '';
        if (!name || !phone) { if (errEl) errEl.textContent = 'Name and phone required'; return; }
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
        setVal('clientName', name);
        setVal('clientPhone', phone);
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
            provider_tx_id: ($('providerTxId')?.value || '').trim(),
            transfer_code: $('mainTransferCode')?.value || '',
            currency: $('currencySymbol')?.textContent || 'SLL',
            status: 'pending',
            created_at: new Date().toISOString(),
            user_id: CURRENT_USER?.id || null
        };
        if (!payload.sender_name || !payload.sender_phone || !payload.amount) return showToast('Fill sender name, phone, amount', 'warn', 3000);
        if (!payload.agent_name && !QuickPayCtx.localAgentId) return showToast('Select an agent', 'warn', 3000);
        if (!payload.provider_tx_id) {
            const er = $('providerTxIdError');
            if (er) { er.textContent = 'Provider TX ID is required'; er.style.display = 'block'; }
            return showToast('Enter Provider TX ID', 'warn', 3000);
        }
        const tcg = $('mainTransferCodeGroup');
        if (tcg && tcg.style.display !== 'none' && !$('mainTransferCode')?.value) {
            const er = $('mainTransferCodeError');
            if (er) { er.textContent = 'Transfer code is required'; er.style.display = 'block'; }
            return showToast('Enter transfer code', 'warn', 3000);
        }
        const { error } = await supabase.from('transactions').insert(payload);
        if (error) return showToast('Submit failed: ' + error.message, 'error', 4000);
        showToast('✅ Transaction submitted', 'success', 3000);
        showReceipt(payload);
        e.target.reset(); clearProductSelection(); recalcCharges();
    });

    /* Add Biz */
    on('addBizBtn', 'click', () => {
        window.__bizDraftGoods = [];
        setVal('bizEditingId', '');
        setTxt('addBizTitle', '🏢 Add Your Business');
        if ($('bizImageGrid')) $('bizImageGrid').innerHTML = '';
        setTxt('bizImageCount', '0 / 10');
        if ($('addBizError')) { $('addBizError').style.display = 'none'; $('addBizError').textContent = ''; }
        if ($('addBizSuccess')) { $('addBizSuccess').style.display = 'none'; $('addBizSuccess').textContent = ''; }
        openModal('addBizModal');
    });
    on('bizIcon', 'input', e => { if ($('bizIconPreview')) $('bizIconPreview').textContent = e.target.value || '🏪'; });
    on('bizAddImageBtn', 'click', () => $('bizImageInput')?.click());
    on('bizImageInput', 'change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        if (window.__bizDraftGoods.length >= 10) return showToast('Max 10', 'warn');
        readImageFile(f, result => {
            window.__bizDraftGoods.push({ name: 'New item', price: 0, kind: 'product', quality: 'Standard', icon: '📦', image: result, quantity: 1 });
            renderBizDraftGrid();
        });
        e.target.value = '';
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
        const editingId = ($('bizEditingId')?.value || '').trim();
        const dataObj = {
            name, contact, mobile_money: mobileMoney,
            type: $('bizType')?.value || 'Other',
            icon: $('bizIcon')?.value || '🏪',
            city, country, address: ($('bizAddress')?.value || '').trim(),
            website: ($('bizWebsite')?.value || '').trim(),
            owner_name: CURRENT_USER?.name || null,
            goods: window.__bizDraftGoods.slice()
        };
        if (editingId) dataObj.editing_id = editingId;
        const { error } = await supabase.from('pending_items').insert({
            type: editingId ? 'business_edit' : 'business',
            submitted_by: CURRENT_USER?.name || 'user',
            country,
            status: 'pending',
            submitted_at: new Date().toISOString(),
            data: dataObj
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
        setVal('editBizAuthName', '');
        setVal('editBizAuthPhone', '');
        setVal('editBizAuthPin', '');
    });
    on('editBizAuthCancelBtn', 'click', () => closeModal('editBizAuthModal'));
    on('editBizAuthConfirmBtn', 'click', async () => {
        const name = ($('editBizAuthName')?.value || '').trim();
        const phone = ($('editBizAuthPhone')?.value || '').trim();
        const pin = ($('editBizAuthPin')?.value || '').trim();
        if (!name || !phone) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'Enter name and phone'; return; }
        const { data } = await supabase.from('businesses').select('*').ilike('name', name).or(`contact.eq.${phone},mobile_money.eq.${phone}`).limit(1);
        if (!data || !data.length) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'No matching business'; return; }
        const biz = data[0];
        if (biz.pin && biz.pin !== pin) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'Invalid PIN'; return; }
        closeModal('editBizAuthModal');

        setVal('bizEditingId', biz.id);
        setVal('bizName', biz.name || biz.business_name || '');
        setVal('bizContact', biz.contact || '');
        setVal('bizMobileMoney', biz.mobile_money || '');
        setVal('bizType', biz.type || 'Other');
        setVal('bizIcon', biz.icon || '🏪');
        setVal('bizAddress', biz.address || '');
        setVal('bizCitySelect', biz.city || '');
        setVal('bizCityOther', '');
        setVal('bizCountrySelect', biz.country || '');
        setVal('bizWebsite', biz.website || '');
        if ($('bizIconPreview')) $('bizIconPreview').textContent = biz.icon || '🏪';
        window.__bizDraftGoods = Array.isArray(biz.goods) ? biz.goods.map(g => ({ ...g })) : [];
        renderBizDraftGrid();
        setTxt('addBizTitle', '✏️ Edit Your Business');
        if ($('addBizError')) { $('addBizError').style.display = 'none'; $('addBizError').textContent = ''; }
        if ($('addBizSuccess')) { $('addBizSuccess').style.display = 'none'; $('addBizSuccess').textContent = ''; }
        openModal('addBizModal');
        showToast(`Editing ${biz.name || 'business'}`, 'success');
    });

    /* Footer — About / Dev / Contact / How */
    function showInfo(title, body) {
        setTxt('modalTitle', title);
        setHtml('modalBody', body);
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

    /* Subscribe */
    on('subscribeBtn', 'click', () => openModal('subscribeModal'));
    on('submitSubscribeBtn', 'click', async () => {
        const email = $('subEmail')?.value.trim(); if (!email) return showToast('Enter email', 'warn');
        const { error } = await supabase.from('subscribers').insert({ email, subscribed_at: new Date().toISOString() });
        if (error) return showToast('Subscribe failed: ' + error.message, 'error');
        closeModal('subscribeModal'); showToast('✅ Subscribed!', 'success');
    });

    /* Report */
    on('reportAppBtn', 'click', () => {
        if ($('reportError')) $('reportError').textContent = '';
        if ($('reportSuccess')) $('reportSuccess').textContent = '';
        openModal('reportModal');
    });
    on('submitReportBtn', 'click', async () => {
        const name = $('reportName')?.value.trim();
        const phone = $('reportPhone')?.value.trim();
        const category = $('reportCategory')?.value;
        const details = $('reportDetails')?.value.trim();
        if (!name || !phone || !category || !details) return showToast('Fill all fields', 'warn');
        const { error } = await supabase.from('complaints').insert({ name, phone, category, details, status: 'pending', created_at: new Date().toISOString() });
        if (error) return showToast('Report failed: ' + error.message, 'error');
        if ($('reportSuccess')) $('reportSuccess').textContent = '✅ Report submitted';
        closeModal('reportModal'); showToast('🚨 Report submitted', 'success');
    });

    /* Converter (footer) */
    on('currencyConverterBtn', 'click', () => { convertModal(); openModal('currencyConverterModal'); });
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
        setVal('agentPassword', s);
    });
    on('generatePinBtn', 'click', () => {
        setVal('agentPin', String(Math.floor(10000 + Math.random() * 90000)));
    });
    on('viewAgreementBtn', 'click', () => {
        setHtml('agreementBody', `
            <p style="line-height:1.6;">By registering as an AfriPay agent, you agree to:</p>
            <ul style="line-height:1.7;padding-left:1.2rem;">
                <li>Comply with local mobile money regulations</li>
                <li>Deliver transactions within 24 hours</li>
                <li>Pay 7% commission on PayBack transactions</li>
                <li>Maintain accurate customer records</li>
            </ul>`);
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
    on('agentProviderTxId', 'input', () => {
        const e = $('agentProviderTxIdError'); if (e) { e.style.display = 'none'; e.textContent = ''; }
    });
    on('submitAgentRegistrationBtn', 'click', async () => {
        const errEl = $('agentRegError');
        if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }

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
            provider_tx_id: ($('agentProviderTxId')?.value || '').trim(),
            approved: false, is_active: true, status: 'pending',
            created_at: new Date().toISOString()
        };
        if (!payload.business_name || !payload.owner_name || !payload.mobile_money) {
            if (errEl) { errEl.textContent = 'Fill required fields (business, owner, mobile money)'; errEl.style.display = 'block'; }
            return showToast('Fill required fields', 'warn');
        }
        if (!payload.provider_tx_id) {
            const e = $('agentProviderTxIdError');
            if (e) { e.textContent = 'Provider TX ID is required'; e.style.display = 'block'; }
            return showToast('Enter Provider TX ID', 'warn');
        }
        if ($('agreementStatusText') && $('agreementStatusText').textContent.indexOf('Signed') === -1) {
            if (errEl) { errEl.textContent = 'Please sign the agreement first'; errEl.style.display = 'block'; }
            return showToast('Sign the agreement first', 'warn');
        }
        const { error } = await supabase.from('agents').insert(payload);
        if (error) {
            if (errEl) { errEl.textContent = 'Register failed: ' + error.message; errEl.style.display = 'block'; }
            return showToast('Register failed: ' + error.message, 'error');
        }
        closeModal('agentRegistrationModal');
        showToast('✅ Agent registered — pending approval', 'success', 4000);
        loadAgents();
    });

    /* Chat open/close */
    function openChat() {
        $('chatWindow')?.classList.add('open');
        if ($('chatBackdrop')) $('chatBackdrop').style.display = 'block';
        loadChatMessages();
        loadChatMembers(CHAT_GROUP);
    }
    function closeChat() {
        $('chatWindow')?.classList.remove('open');
        if ($('chatBackdrop')) $('chatBackdrop').style.display = 'none';
    }
    on('chatToggleBtn', 'click', openChat);
    on('chatCloseBtn', 'click', closeChat);
    on('chatBackdrop', 'click', closeChat);
    on('headerAdminBadge', 'click', openChat);

    on('chatSendBtn', 'click', sendChatMessage);
    on('chatInput', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); } });
    on('chatGroupsBtn', 'click', e => { e.stopPropagation(); $('chatGroupsMenu')?.classList.toggle('open'); });
    document.addEventListener('click', e => {
        const m = $('chatGroupsMenu');
        if (m && !m.contains(e.target) && e.target !== $('chatGroupsBtn')) m.classList.remove('open');
    });
    qsa('#chatGroupsMenu button').forEach(b => b.addEventListener('click', () => {
        const g = b.dataset.group || 'agents';
        if ($('chatContact')) $('chatContact').textContent = b.textContent.trim();
        $('chatGroupsMenu')?.classList.remove('open');
        loadChatMembers(g);
    }));

    /* Chat tool buttons */
    on('chatAudioCallBtn', 'click', () => startCall('audio'));
    on('chatVideoCallBtn', 'click', () => startCall('video'));
    on('chatAudioMsgBtn', 'click', () => $('chatAudioInput')?.click());
    on('chatVideoMsgBtn', 'click', () => $('chatVideoInput')?.click());
    on('chatImagePostBtn', 'click', () => $('chatImageInput')?.click());
    on('chatImageInput', 'change', e => { const f = e.target.files && e.target.files[0]; if (f) insertMediaMessage('📷', f.name); e.target.value = ''; });
    on('chatAudioInput', 'change', e => { const f = e.target.files && e.target.files[0]; if (f) insertMediaMessage('🎙️', f.name); e.target.value = ''; });
    on('chatVideoInput', 'change', e => { const f = e.target.files && e.target.files[0]; if (f) insertMediaMessage('📹', f.name); e.target.value = ''; });
    on('chatToggleRightBarBtn', 'click', () => {
        const rb = document.querySelector('.chat-rightbar');
        if (!rb) return;
        const visible = rb.style.display !== 'none';
        rb.style.display = visible ? 'none' : 'flex';
    });

    /* Call modal buttons */
    on('callEndBtn', 'click', endCall);
    on('callMuteBtn', 'click', () => {
        CALL_MUTED = !CALL_MUTED;
        if ($('callMuteBtn')) $('callMuteBtn').style.background = CALL_MUTED ? '#e74c3c' : '#2c7da0';
        showToast(CALL_MUTED ? 'Muted' : 'Unmuted', 'info', 1200);
    });
    on('callCamBtn', 'click', () => {
        CALL_CAM_OFF = !CALL_CAM_OFF;
        if ($('callCamBtn')) $('callCamBtn').style.background = CALL_CAM_OFF ? '#e74c3c' : '#2c7da0';
        showToast(CALL_CAM_OFF ? 'Camera off' : 'Camera on', 'info', 1200);
    });

    /* Receipt close */
    on('receiptCloseXBtn', 'click', () => closeModal('receiptModal'));
    on('receiptCloseBtn', 'click', () => closeModal('receiptModal'));

    /* Global modal close */
    document.addEventListener('click', e => {
        if (e.target.classList && e.target.classList.contains('modal')) e.target.classList.remove('open');
        if (e.target.classList && e.target.classList.contains('close-modal')) {
            const m = e.target.closest('.modal'); if (m) m.classList.remove('open');
        }
    });

    /* Load data */
    loadAgents();
    loadQuickPayBusinesses();

    /* Realtime: businesses */
    try {
        supabase.channel('businesses_live')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, () => loadQuickPayBusinesses())
            .subscribe();
    } catch (e) { /* noop */ }

    /* Realtime: admin chat messages */
    try {
        supabase.channel('chat_live')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, payload => {
                const row = payload && payload.new;
                if (row && row.from_admin) {
                    ADMIN_MSG_COUNT++;
                    refreshAdminBadge();
                    if ($('chatWindow')?.classList.contains('open')) {
                        loadChatMessages();
                    }
                }
            })
            .subscribe();
    } catch (e) { /* noop */ }
}

/* Run */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}
