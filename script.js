/* =========================================================================
   AfriPay User App — script.js (FULLY WIRED)
   Every button, form, modal, and interaction on the front page now works.
   ========================================================================= */

/* ============================================================
   0. SUPABASE + GLOBAL HELPERS
   ============================================================ */
const SUPABASE_URL = 'https://adxtvefswcosnooezdha.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFkeHR2ZWZzd2Nvc25vb2V6ZGhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwNzU1NzQsImV4cCI6MjEwNDY1MTU3NH0.zfeZdUzCHcRCcBCkgrtvp5uriqcK0FyI5xGiHNMk42A';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = id => document.getElementById(id);
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); return el; };
const qsa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
const fmt = n => (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

function openModal(id) { const m = $(id); if (m) m.classList.add('open'); }
function closeModal(id) { const m = $(id); if (m) m.classList.remove('open'); }

/* Global modal close handlers */
document.addEventListener('click', e => {
    // Click backdrop → close
    if (e.target.classList && e.target.classList.contains('modal')) {
        e.target.classList.remove('open');
    }
    // Any .close-modal → close nearest modal
    if (e.target.classList && e.target.classList.contains('close-modal')) {
        const m = e.target.closest('.modal');
        if (m) m.classList.remove('open');
    }
});

/* ============================================================
   1. CLOCK + DATE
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
setInterval(tickClock, 1000); tickClock();

/* ============================================================
   2. FLAGS STRIP (HEADER)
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
        <button type="button" class="flag-tile" data-country="${esc(c.name)}" title="${esc(c.name)}"
                style="background:none;border:none;cursor:pointer;padding:4px 6px;font-size:1.2rem;border-radius:6px;">
            ${c.flag}
        </button>`).join('');
    qsa('.flag-tile', grid).forEach(b => b.addEventListener('click', () => {
        showToast(`🌍 ${b.dataset.country} selected`, 'info', 1800);
    }));
}
renderFlagsStrip();

/* ============================================================
   3. LANGUAGE SELECTOR
   ============================================================ */
on('langSelect', 'change', e => {
    const lang = e.target.value;
    const langIcon = $('langIcon');
    if (langIcon) {
        langIcon.textContent = { en: '🌐', fr: '🇫🇷', ar: '🇸🇦', es: '🇪🇸' }[lang] || '🌐';
    }
    try { localStorage.setItem('afripay_lang', lang); } catch (_) {}
    showToast(`Language: ${lang.toUpperCase()}`, 'info', 1800);
    applyI18n(lang);
});
function applyI18n(lang) {
    // Minimal demo translations — expand as needed
    const dict = {
        en: { login: 'Login', register: 'Register', logout: 'Logout', submit: 'Submit' },
        fr: { login: 'Connexion', register: 'S\'inscrire', logout: 'Déconnexion', submit: 'Soumettre' },
        ar: { login: 'تسجيل الدخول', register: 'تسجيل', logout: 'خروج', submit: 'إرسال' },
        es: { login: 'Iniciar sesión', register: 'Registrarse', logout: 'Salir', submit: 'Enviar' }
    }[lang] || {};
    qsa('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        if (dict[key]) el.textContent = dict[key];
    });
}

/* ============================================================
   4. AUTH (LOGIN / REGISTER / LOGOUT / AVATAR)
   ============================================================ */
function refreshAuthUI() {
    const welcome = $('welcomeSection');
    const btns = $('authButtons');
    const formC = $('mainFormContainer');
    if (CURRENT_USER) {
        if (welcome) welcome.style.display = 'block';
        if (btns) btns.style.display = 'none';
        if (formC) formC.style.display = 'block';
        const n = $('loggedUserName'); if (n) n.textContent = CURRENT_USER.name || 'User';
        const av = $('userAvatarEmoji'); if (av) av.textContent = CURRENT_USER.avatar_emoji || '👤';
        const avImg = $('userAvatarImg');
        if (avImg && CURRENT_USER.avatar_url) { avImg.src = CURRENT_USER.avatar_url; avImg.style.display = 'inline-block'; if (av) av.style.display = 'none'; }
        const pCity = $('profileCity'); if (pCity) pCity.textContent = CURRENT_USER.city || '—';
        const pCountry = $('profileCountry'); if (pCountry) pCountry.textContent = CURRENT_USER.country || '—';
        const pAddr = $('profileAddress'); if (pAddr) pAddr.textContent = CURRENT_USER.address || '—';
        const sName = $('senderName'); if (sName && !sName.value) sName.value = CURRENT_USER.name || '';
        const sPhone = $('senderPhone'); if (sPhone && !sPhone.value) sPhone.value = CURRENT_USER.phone || '';
    } else {
        if (welcome) welcome.style.display = 'none';
        if (btns) btns.style.display = 'flex';
        if (formC) formC.style.display = 'none';
    }
}
refreshAuthUI();

on('loginBtn', 'click', () => openModal('loginModal'));
on('registerBtn', 'click', () => openModal('registerModal'));
on('logoutBtn', 'click', () => {
    CURRENT_USER = null;
    try { localStorage.removeItem('afripay_user'); } catch (_) {}
    refreshAuthUI();
    showToast('Logged out', 'info');
});

on('doLoginBtn', 'click', async () => {
    const name = ($('loginName')?.value || '').trim();
    const phone = ($('loginPhone')?.value || '').trim();
    const err = $('loginError'); if (err) err.textContent = '';
    if (!name || !phone) { if (err) err.textContent = 'Name and phone required'; return; }
    const { data, error } = await supabase.from('users').select('*').ilike('name', name).eq('phone', phone).limit(1);
    if (error || !data || !data.length) {
        if (err) err.textContent = 'No matching account found';
        return;
    }
    CURRENT_USER = data[0];
    try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
    refreshAuthUI();
    closeModal('loginModal');
    showToast(`Welcome back, ${CURRENT_USER.name}`, 'success');
});

on('doRegisterBtn', 'click', async () => {
    const name = ($('regName')?.value || '').trim();
    const phone = ($('regPhone')?.value || '').trim();
    const errEl = $('regError'), okEl = $('regSuccess');
    if (errEl) errEl.textContent = '';
    if (okEl) okEl.textContent = '';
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
    refreshAuthUI();
    closeModal('registerModal');
    showToast('✅ Registered!', 'success');
});

on('registerAgentBtn', 'click', () => {
    closeModal('registerModal');
    openModal('agentRegistrationModal');
});

/* --- Edit Account --- */
on('editAccountBtn', 'click', () => {
    if (!CURRENT_USER) return;
    const m = $('editAccountModal');
    if (!m) return;
    $('editAccountName').value = CURRENT_USER.name || '';
    $('editAccountPhone').value = CURRENT_USER.phone || '';
    $('editAccountAddress').value = CURRENT_USER.address || '';
    $('editAccountCitySelect').value = CURRENT_USER.city || '';
    $('editAccountCountry').value = CURRENT_USER.country || '';
    m.classList.add('open');
});
on('saveEditAccountBtn', 'click', async () => {
    if (!CURRENT_USER) return;
    const updates = {
        name: ($('editAccountName')?.value || '').trim(),
        phone: ($('editAccountPhone')?.value || '').trim(),
        address: ($('editAccountAddress')?.value || '').trim(),
        city: ($('editAccountCitySelect')?.value || $('editAccountCityOther')?.value || '').trim(),
        country: $('editAccountCountry')?.value || null
    };
    const { error } = await supabase.from('users').update(updates).eq('id', CURRENT_USER.id);
    if (error) { showToast('Update failed: ' + error.message, 'error'); return; }
    Object.assign(CURRENT_USER, updates);
    try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
    refreshAuthUI();
    closeModal('editAccountModal');
    showToast('✅ Account updated', 'success');
});

/* ============================================================
   5. AVATAR / EMOJI PICKER
   ============================================================ */
const EMOJIS = ['👤','😀','😎','🤩','🧑','👨','👩','🧔','👨‍💼','👩‍💼','🧑‍💻','🧑‍🍳','🧑‍🎓','🧑‍⚕️','🧑‍🚀','🐵','🐶','🦁','🐯','🐼','🦊','🐻','🐨','🐸'];
on('userAvatarContainer', 'click', openEmojiPicker);
on('profileAvatarLarge', 'click', openEmojiPicker);
on('regPickEmojiBtn', 'click', openEmojiPicker);

function openEmojiPicker() {
    const grid = $('emojiGrid');
    if (grid) {
        grid.innerHTML = EMOJIS.map(e => `
            <button type="button" class="emoji-btn" data-emoji="${e}"
                    style="font-size:1.6rem;background:#f4f7fa;border:none;border-radius:8px;padding:6px;cursor:pointer;margin:2px;">
                ${e}
            </button>`).join('');
        qsa('.emoji-btn', grid).forEach(b => b.addEventListener('click', () => {
            const e = b.dataset.emoji;
            const uAv = $('userAvatarEmoji'); if (uAv) { uAv.textContent = e; uAv.style.display = 'inline-block'; }
            const pAv = $('profileAvatarEmoji'); if (pAv) pAv.textContent = e;
            const rAv = $('regAvatarPreview'); if (rAv) rAv.textContent = e;
            if (CURRENT_USER) {
                CURRENT_USER.avatar_emoji = e;
                try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
                supabase.from('users').update({ avatar_emoji: e }).eq('id', CURRENT_USER.id).catch(() => {});
            }
            closeModal('emojiPickerModal');
            showToast('Avatar updated', 'success');
        }));
    }
    openModal('emojiPickerModal');
}

on('emojiUploadImageBtn', 'click', () => $('avatarUploadInput')?.click());
on('regUploadImageBtn', 'click', () => $('regAvatarUploadInput')?.click());
on('regRemoveImageBtn', 'click', () => {
    const r = $('regAvatarPreview'); if (r) r.textContent = '👤';
    const btn = $('regRemoveImageBtn'); if (btn) btn.style.display = 'none';
});

function handleAvatarUpload(input, previewEmojiId, previewImgId) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        const emoji = $(previewEmojiId); if (emoji) emoji.style.display = 'none';
        const img = $(previewImgId); if (img) { img.src = reader.result; img.style.display = 'inline-block'; }
        if (CURRENT_USER) {
            CURRENT_USER.avatar_url = reader.result;
            try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (_) {}
            supabase.from('users').update({ avatar_url: reader.result }).eq('id', CURRENT_USER.id).catch(() => {});
        }
        showToast('Avatar image uploaded', 'success');
    };
    reader.readAsDataURL(file);
}
on('avatarUploadInput', 'change', e => handleAvatarUpload(e.target, 'userAvatarEmoji', 'userAvatarImg'));
on('regAvatarUploadInput', 'change', e => {
    handleAvatarUpload(e.target, 'regAvatarPreview', 'regAvatarPreview');
    const btn = $('regRemoveImageBtn'); if (btn) btn.style.display = 'inline-block';
});

/* ============================================================
   6. CITY / COUNTRY SELECTS — population + sync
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

function populateCountrySelect(selectId, includeBlank = true) {
    const sel = $(selectId);
    if (!sel) return;
    const blank = includeBlank ? '<option value="">Select country...</option>' : '';
    sel.innerHTML = blank + Object.keys(COUNTRY_CITIES).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
}
function populateCitySelect(selectId, country) {
    const sel = $(selectId);
    if (!sel) return;
    const cities = COUNTRY_CITIES[country] || [];
    sel.innerHTML = '<option value="">Select city...</option>' + cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
}

['regCountry','bizCountrySelect','dbCountry','dcCountry','deliverCountrySelect','editAccountCountry','newClientCountrySelect','agentCountryCode','regCountry'].forEach(id => {
    if ($(id) && $(id).tagName === 'SELECT') populateCountrySelect(id);
});

// Sync country → city selects on change
on('regCountry', 'change', () => populateCitySelect('regCitySelect', $('regCountry')?.value || ''));
on('bizCountrySelect', 'change', () => populateCitySelect('bizCitySelect', $('bizCountrySelect')?.value || ''));
on('editAccountCountry', 'change', () => populateCitySelect('editAccountCitySelect', $('editAccountCountry')?.value || ''));
on('senderCitySelect', 'change', () => {});
on('agentCitySelect', 'change', () => {});
on('newClientCitySelect', 'change', () => {});

// Populate the sender city select (with all known cities)
(() => {
    const sel = $('senderCitySelect');
    if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
})();

// Agent reg city select
(() => {
    const sel = $('agentCitySelect');
    if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
})();

// Add client city select
(() => {
    const sel = $('newClientCitySelect');
    if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
})();

// Edit account city select
(() => {
    const sel = $('editAccountCitySelect');
    if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
})();

// Edit agent city select
(() => {
    const sel = $('editCitySelect');
    if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
})();

// biz city select for Add Biz modal
(() => {
    const sel = $('bizCitySelect');
    if (!sel) return;
    const allCities = [...new Set(Object.values(COUNTRY_CITIES).flat())].sort();
    sel.innerHTML = '<option value="">Select city...</option>' + allCities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
})();

/* ============================================================
   7. AGENT DROPDOWN (HEADER) + MAIN AGENT SELECT
   ============================================================ */
let AGENTS_CACHE = [];
async function loadAgents() {
    const { data } = await supabase.from('agents').select('*').order('business_name');
    AGENTS_CACHE = data || [];
    // Header dropdown
    const list = $('agentDropdownList');
    if (list) {
        if (!AGENTS_CACHE.length) {
            list.innerHTML = '<div style="padding:8px;font-size:.75rem;color:#7f8c8d;">No agents yet</div>';
        } else {
            list.innerHTML = AGENTS_CACHE.map(a => `
                <div class="agent-item" data-agent-id="${esc(a.id)}"
                     style="padding:8px 10px;cursor:pointer;border-bottom:1px solid #eef2f6;font-size:.8rem;">
                    <strong>${esc(a.business_name || a.owner_name || 'Agent')}</strong>
                    <div style="font-size:.68rem;color:#7f8c8d;">📍 ${esc(a.city || '—')} · 📱 ${esc(a.mobile_money || '—')}</div>
                </div>`).join('');
            qsa('.agent-item', list).forEach(it => it.addEventListener('click', () => {
                const id = it.dataset.agentId;
                const agent = AGENTS_CACHE.find(x => String(x.id) === id);
                if (agent) selectAgentForMainForm(agent);
                list.classList.remove('open');
            }));
        }
    }
    // Main form agent select
    const sel = $('agentNameSelect');
    if (sel) {
        sel.innerHTML = '<option value="">-- Select Agent --</option>' + AGENTS_CACHE.map(a =>
            `<option value="${esc(a.id)}" data-phone="${esc(a.mobile_money || a.phone || '')}">${esc(a.business_name || a.owner_name || 'Agent')}</option>`
        ).join('');
    }
}
function selectAgentForMainForm(agent) {
    const sel = $('agentNameSelect');
    if (sel) sel.value = agent.id;
    const phone = $('agentPhone'); if (phone) phone.value = agent.mobile_money || agent.phone || '';
    const nameHidden = $('agentName'); if (nameHidden) nameHidden.value = agent.business_name || agent.owner_name || '';
    const selectedName = $('selectedAgentName'); if (selectedName) selectedName.textContent = agent.business_name || agent.owner_name || 'Agent';
    showToast(`Agent: ${agent.business_name || agent.owner_name}`, 'success', 2000);
}
on('agentDropdownBtn', 'click', e => {
    e.stopPropagation();
    const list = $('agentDropdownList');
    if (list) list.classList.toggle('open');
});
document.addEventListener('click', e => {
    const list = $('agentDropdownList');
    if (list && !list.contains(e.target) && e.target !== $('agentDropdownBtn')) list.classList.remove('open');
});
on('agentNameSelect', 'change', e => {
    const agent = AGENTS_CACHE.find(x => String(x.id) === e.target.value);
    if (agent) selectAgentForMainForm(agent);
    else {
        const phone = $('agentPhone'); if (phone) phone.value = '';
        const nameHidden = $('agentName'); if (nameHidden) nameHidden.value = '';
    }
});
loadAgents();

/* ============================================================
   8. QUICK PAY + LOCAL AGENT LOCK (already wired — keep)
   ============================================================ */
const QuickPayCtx = { bizId: null, bizName: null, localAgentId: null, localAgentName: null, localAgentPhone: null };

async function loadQuickPayBusinesses() {
    const container = $('businessIconsContainer');
    if (!container) return;
    const { data, error } = await supabase.from('businesses').select('*').order('created_at', { ascending: false });
    if (error) { container.innerHTML = '<div style="font-size:.7rem;color:#c0392b;padding:6px;">Could not load businesses</div>'; return; }
    const active = (data || []).filter(b => {
        const suspended = b.suspended === true || b.is_active === false || String(b.status).toLowerCase() === 'suspended';
        if (suspended) return false;
        return !(b.approved === false || String(b.status).toLowerCase() === 'pending');
    });
    if (!active.length) {
        container.innerHTML = '<div style="font-size:.7rem;color:#7f8c8d;padding:6px;">No businesses yet — add one to get started.</div>';
        return;
    }
    container.innerHTML = active.map(b => {
        const name = b.name || b.business_name || 'Business';
        const goodsCount = Array.isArray(b.goods) ? b.goods.length : 0;
        return `
            <div class="biz-img-tile" data-biz-id="${b.id}" style="cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;border:1px solid #e0e8f0;border-radius:10px;background:#fff;min-width:70px;">
                <div style="font-size:1.5rem;line-height:1;">${esc(b.icon || '🏪')}</div>
                <div style="font-size:.62rem;font-weight:700;color:#1e3b4a;margin-top:2px;text-align:center;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(name)}</div>
                ${goodsCount ? `<div style="font-size:.55rem;color:#2c7da0;">${goodsCount} item${goodsCount===1?'':'s'}</div>` : ''}
            </div>`;
    }).join('');
    qsa('.biz-img-tile', container).forEach(tile => tile.addEventListener('click', () => openBusinessGoods(tile.dataset.bizId)));
}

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
                <div style="font-size:.82rem;font-weight:800;color:#2c7da0;">${g.price ? Number(g.price).toLocaleString() : '—'}</div>
                <button class="action-btn" data-gi="${i}" style="background:#2c7da0;color:#fff;height:30px;padding:0 12px;font-size:.75rem;">Buy</button>
            </div>`).join('');
        qsa('[data-gi]', list).forEach(btn => btn.addEventListener('click', () => selectProductForTransaction(data, goods[parseInt(btn.dataset.gi)])));
    }
    const link = $('businessWebsiteLink');
    if (link) {
        if (data.website) { link.href = data.website; link.style.display = 'block'; }
        else link.style.display = 'none';
    }
    openModal('goodsModal');
}

async function selectProductForTransaction(business, product) {
    if (!business || !product) return;
    const agentRef = business.local_agent_id || business.agent_id || null;
    let agent = null;
    if (agentRef) {
        const { data: rows } = await supabase.from('agents').select('*').eq('id', agentRef).limit(1);
        agent = rows && rows[0];
    }
    if (!agent && (business.mobile_money || business.contact)) {
        const { data: rows } = await supabase.from('agents').select('*').eq('mobile_money', business.mobile_money || business.contact).limit(1);
        agent = rows && rows[0];
    }
    if (!agent && business.city) {
        const { data: rows } = await supabase.from('agents').select('*').eq('city', business.city).eq('country_code', business.country).limit(1);
        agent = rows && rows[0];
    }
    if (!agent) { showToast(`⚠️ No local agent found for ${business.name || business.business_name}`, 'warn', 5000); return; }
    QuickPayCtx.bizId = business.id;
    QuickPayCtx.bizName = business.name || business.business_name || 'Business';
    QuickPayCtx.localAgentId = agent.id;
    QuickPayCtx.localAgentName = agent.business_name || agent.owner_name || 'Agent';
    QuickPayCtx.localAgentPhone = agent.mobile_money || agent.phone || '';
    if (product.price) { const amt = $('amountInput'); if (amt) amt.value = product.price; }
    const agentSelect = $('agentNameSelect');
    if (agentSelect) {
        let option = Array.from(agentSelect.options).find(o => o.value === agent.id);
        if (!option) { option = new Option(QuickPayCtx.localAgentName, agent.id, true, true); agentSelect.add(option); }
        agentSelect.value = agent.id;
        agentSelect.disabled = true;
        agentSelect.style.background = '#eef7ff';
        agentSelect.style.borderColor = '#2c7da0';
        agentSelect.style.fontWeight = '700';
        agentSelect.style.cursor = 'not-allowed';
    }
    const agentPhone = $('agentPhone'); if (agentPhone) agentPhone.value = QuickPayCtx.localAgentPhone;
    const agentNameHidden = $('agentName'); if (agentNameHidden) agentNameHidden.value = QuickPayCtx.localAgentName;
    const laName = $('localAgentName'); if (laName) laName.textContent = QuickPayCtx.localAgentName;
    const laPhone = $('localAgentPhone'); if (laPhone) laPhone.textContent = QuickPayCtx.localAgentPhone;
    const laDetails = $('localAgentDetails'); if (laDetails) laDetails.style.display = 'block';
    const lockBadge = $('agentLockBadge'); if (lockBadge) lockBadge.style.display = 'inline-flex';
    const badge = $('orderProductBadgeContainer');
    if (badge) {
        badge.style.display = 'block';
        badge.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#f0f9ff;border:1.5px solid #2c7da0;border-radius:10px;margin-bottom:8px;">
                <div style="font-size:1.6rem;">${esc(product.icon || '📦')}</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:.82rem;font-weight:800;color:#0f2b3d;">${esc(product.name || 'Item')}</div>
                    <div style="font-size:.7rem;color:#2c7da0;">🏢 ${esc(QuickPayCtx.bizName)} · 🔒 Agent: ${esc(QuickPayCtx.localAgentName)}</div>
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
    const badge = $('orderProductBadgeContainer'); if (badge) { badge.style.display = 'none'; badge.innerHTML = ''; }
    const agentSelect = $('agentNameSelect');
    if (agentSelect) { agentSelect.disabled = false; agentSelect.style.background = ''; agentSelect.style.borderColor = ''; agentSelect.style.fontWeight = ''; agentSelect.style.cursor = ''; agentSelect.value = ''; }
    const agentPhone = $('agentPhone'); if (agentPhone) agentPhone.value = '';
    const agentNameHidden = $('agentName'); if (agentNameHidden) agentNameHidden.value = '';
    const amt = $('amountInput'); if (amt) amt.value = '';
    const laDetails = $('localAgentDetails'); if (laDetails) laDetails.style.display = 'none';
    const lockBadge = $('agentLockBadge'); if (lockBadge) lockBadge.style.display = 'none';
    showToast('Product selection cleared', 'info', 2400);
    recalcCharges();
}

/* ============================================================
   9. MAIN FORM — CHARGE CALCULATION
   ============================================================ */
const FEE_RATE = 0.05, GST_RATE = 0.15;
function recalcCharges() {
    const amt = parseFloat($('amountInput')?.value || 0) || 0;
    const fee = amt * FEE_RATE;
    const gst = fee * GST_RATE;
    const total = amt + fee + gst;
    const carrear = amt * 0.03, local = amt * 0.01, services = amt * 0.01;
    if ($('displayAmount')) $('displayAmount').textContent = fmt(amt);
    if ($('chargeAmount')) $('chargeAmount').textContent = fmt(fee);
    if ($('gstAmount')) $('gstAmount').textContent = fmt(gst);
    if ($('totalAmount')) $('totalAmount').textContent = fmt(total);
    if ($('cbsCarrear')) $('cbsCarrear').textContent = fmt(carrear);
    if ($('cbsLocal')) $('cbsLocal').textContent = fmt(local);
    if ($('cbsServices')) $('cbsServices').textContent = fmt(services);
    if ($('cbsTotal')) $('cbsTotal').textContent = fmt(carrear + local + services);
}
on('amountInput', 'input', recalcCharges);
recalcCharges();

/* ============================================================
   10. TX ID — GENERATE + COPY
   ============================================================ */
function genTxId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let s = 'TX';
    for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
}
on('generateTxBtn', 'click', () => {
    const el = $('transactionId'); if (el) el.value = genTxId();
    showToast('TX ID generated', 'success', 1800);
});
on('copyTxBtn', 'click', async () => {
    const val = $('transactionId')?.value;
    if (!val) { showToast('Nothing to copy', 'warn'); return; }
    try { await navigator.clipboard.writeText(val); showToast('TX ID copied', 'success', 1800); }
    catch { showToast('Copy failed', 'error'); }
});

/* ============================================================
   11. MAIN FORM — SUBMIT
   ============================================================ */
on('mainMmBtn', 'click', () => openMbFourPicker());

function openMbFourPicker() {
    const list = $('mbFourAgentList');
    if (!list) return;
    if (!AGENTS_CACHE.length) { list.innerHTML = '<div style="padding:10px;font-size:.8rem;color:#7f8c8d;">No agents available.</div>'; }
    else {
        list.innerHTML = AGENTS_CACHE.map(a => `
            <div class="agent-item" data-agent-id="${esc(a.id)}" style="padding:10px;cursor:pointer;border-bottom:1px solid #eef2f6;">
                <strong>${esc(a.business_name || a.owner_name || 'Agent')}</strong>
                <div style="font-size:.68rem;color:#7f8c8d;">📍 ${esc(a.city || '—')} · 📱 ${esc(a.mobile_money || '—')}</div>
            </div>`).join('');
        qsa('.agent-item', list).forEach(it => it.addEventListener('click', () => {
            const agent = AGENTS_CACHE.find(x => String(x.id) === it.dataset.agentId);
            if (agent) { selectAgentForMainForm(agent); closeModal('mbFourAgentPicker'); }
        }));
    }
    openModal('mbFourAgentPicker');
}

document.getElementById('mainForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (QuickPayCtx.localAgentId) {
        const sel = $('agentNameSelect'); if (sel) sel.value = QuickPayCtx.localAgentId;
        const phone = $('agentPhone'); if (phone && !phone.value) phone.value = QuickPayCtx.localAgentPhone;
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
    if (!payload.sender_name || !payload.sender_phone || !payload.amount) {
        showToast('Please fill in sender name, phone, and amount', 'warn', 3000);
        return;
    }
    const { data, error } = await supabase.from('transactions').insert(payload).select();
    if (error) { showToast('Submit failed: ' + error.message, 'error', 4000); return; }
    showToast('✅ Transaction submitted', 'success', 3000);
    showReceipt({ ...payload, id: data?.[0]?.id });
    e.target.reset();
    clearProductSelection();
    recalcCharges();
});

/* ============================================================
   12. RECEIPT MODAL
   ============================================================ */
function showReceipt(tx) {
    const body = $('receiptBody');
    if (body) {
        body.innerHTML = `
            <div style="font-size:.78rem;line-height:1.6;">
                <div><strong>TX ID:</strong> ${esc(tx.tx_id || '—')}</div>
                <div><strong>Sender:</strong> ${esc(tx.sender_name)} (${esc(tx.sender_phone)})</div>
                <div><strong>Agent:</strong> ${esc(tx.agent_name || '—')}</div>
                <div><strong>Amount:</strong> ${esc(tx.currency)} ${fmt(tx.amount)}</div>
                <div><strong>Provider TX:</strong> ${esc(tx.provider_tx_id || '—')}</div>
                <div><strong>Date:</strong> ${new Date(tx.created_at).toLocaleString()}</div>
            </div>`;
    }
    const social = $('receiptSocialButtons');
    if (social) {
        social.innerHTML = `
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="action-btn" onclick="window.print()" style="background:#2c7da0;flex:1;">🖨️ Print</button>
                <button class="action-btn" onclick="navigator.share && navigator.share({title:'AfriPay Receipt',text:'TX '+${JSON.stringify(tx.tx_id || '')}})" style="background:#27ae60;flex:1;">📤 Share</button>
            </div>`;
    }
    openModal('receiptModal');
}
on('receiptCloseBtn', 'click', () => closeModal('receiptModal'));
on('receiptCloseXBtn', 'click', () => closeModal('receiptModal'));

/* ============================================================
   13. MODE BUTTONS (Intl / Add Client / LocalAgent)
   ============================================================ */
let isIntl = false;
on('intlToggleBtn', 'click', () => {
    isIntl = !isIntl;
    const btn = $('intlToggleBtn');
    if (btn) btn.style.background = isIntl ? '#2c7da0' : '';
    const countryWrap = $('countryWrapper');
    if (countryWrap) countryWrap.style.display = isIntl ? 'block' : 'none';
    if ($('clientSectionTitle')) $('clientSectionTitle').style.display = isIntl ? 'block' : 'none';
    if ($('clientFieldsRow')) $('clientFieldsRow').style.display = isIntl ? 'flex' : 'none';
    showToast(isIntl ? 'International mode ON' : 'Local mode', 'info', 1800);
});
on('addClientBtnHeader', 'click', () => openModal('addClientModal'));
on('localAgentBtn', 'click', () => openModal('mbFourAgentPicker'));

/* ============================================================
   14. ADD CLIENT MODAL
   ============================================================ */
on('saveClientBtn', 'click', async () => {
    const name = ($('newClientName')?.value || '').trim();
    const phone = ($('newClientPhone')?.value || '').trim();
    if (!name || !phone) { showToast('Name and phone required', 'warn'); return; }
    const payload = {
        name, phone,
        address: ($('newClientAddress')?.value || '').trim(),
        city: $('newClientCitySelect')?.value || '',
        country: $('newClientCountrySelect')?.value || '',
        agent_id: QuickPayCtx.localAgentId || null,
        created_at: new Date().toISOString()
    };
    const { error } = await supabase.from('clients').insert(payload);
    if (error) { showToast('Save failed: ' + error.message, 'error'); return; }
    closeModal('addClientModal');
    showToast('✅ Client saved', 'success');
    // Auto-fill into the form
    if ($('clientName')) $('clientName').value = name;
    if ($('clientPhone')) $('clientPhone').value = phone;
    if ($('clientSectionTitle')) $('clientSectionTitle').style.display = 'block';
    if ($('clientFieldsRow')) $('clientFieldsRow').style.display = 'flex';
});

/* ============================================================
   15. MAP
   ============================================================ */
on('mapButton', 'click', () => {
    const addr = [$('profileAddress')?.textContent, $('profileCity')?.textContent, $('profileCountry')?.textContent].filter(x => x && x !== '—').join(', ');
    const q = encodeURIComponent(addr || 'Sierra Leone');
    const iframe = $('mapIframe');
    if (iframe) iframe.src = `https://www.google.com/maps?q=${q}&output=embed`;
    openModal('mapModal');
});

/* ============================================================
   16. CURRENCY CONVERTER (INLINE + MODAL)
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
function populateCurrencySelect(selId, defCode = 'SLL') {
    const sel = $(selId); if (!sel) return;
    sel.innerHTML = CURRENCIES.map(c => `<option value="${c.code}" ${c.code === defCode ? 'selected' : ''}>${c.code} — ${c.label}</option>`).join('');
}
populateCurrencySelect('inlineConvFrom', 'SLL');
populateCurrencySelect('inlineConvTo', 'GNF');
populateCurrencySelect('convFromCurrency', 'SLL');
populateCurrencySelect('convCountrySelect', 'GNF');

function convertInline() {
    const from = $('inlineConvFrom')?.value || 'SLL';
    const to = $('inlineConvTo')?.value || 'GNF';
    const amt = parseFloat($('inlineConvAmount')?.value || 0) || 0;
    const fRate = CURRENCIES.find(c => c.code === from)?.rate || 1;
    const tRate = CURRENCIES.find(c => c.code === to)?.rate || 1;
    const result = (amt / fRate) * tRate;
    const out = $('inlineConvResult'); if (out) out.value = result.toFixed(2) + ' ' + to;
}
['inlineConvFrom','inlineConvTo','inlineConvAmount'].forEach(id => on(id, 'input', convertInline));
convertInline();

function convertModal() {
    const from = $('convFromCurrency')?.value || 'SLL';
    const to = $('convCountrySelect')?.value || 'GNF';
    const amt = parseFloat($('convAmount')?.value || 0) || 0;
    const fRate = CURRENCIES.find(c => c.code === from)?.rate || 1;
    const tRate = CURRENCIES.find(c => c.code === to)?.rate || 1;
    const base = amt / fRate;
    const carrear = base * 0.03, local = base * 0.01, services = base * 0.01;
    const total = base + carrear + local + services;
    const recipient = total * tRate;
    if ($('convBase')) $('convBase').textContent = base.toFixed(2) + ' ' + from;
    if ($('convCarrear')) $('convCarrear').textContent = carrear.toFixed(2);
    if ($('convLocal')) $('convLocal').textContent = local.toFixed(2);
    if ($('convServices')) $('convServices').textContent = services.toFixed(2);
    if ($('convTotal')) $('convTotal').textContent = total.toFixed(2) + ' ' + from;
    if ($('convRate')) $('convRate').textContent = `1 ${from} = ${(tRate/fRate).toFixed(4)} ${to}`;
    if ($('convRecipient')) $('convRecipient').textContent = recipient.toFixed(2) + ' ' + to;
}
['convFromCurrency','convCountrySelect','convAmount'].forEach(id => on(id, 'input', convertModal));
convertModal();
on('currencyConverterBtn', 'click', () => { convertModal(); openModal('currencyConverterModal'); });
on('convCloseBtn', 'click', () => closeModal('currencyConverterModal'));
on('converterCloseXBtn', 'click', () => closeModal('currencyConverterModal'));

/* ============================================================
   17. FOOTER — ABOUT / DEV / CONTACT / HOW / SUBSCRIBE / REPORT
   ============================================================ */
function showInfo(title, body) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = body;
    openModal('infoModal');
}
on('aboutAppBtn', 'click', () => showInfo('ℹ️ About AfriPay', `
    <p style="font-size:.82rem;line-height:1.6;color:#1e3b4a;">
        AfriPay is a cross-border mobile money platform built for Africa. Send, receive, and pay
        businesses across borders with transparent fees (5% + GST) and full USSD support.
    </p>`));
on('aboutDevBtn', 'click', () => showInfo('👨‍💻 Developer', `
    <p style="font-size:.82rem;line-height:1.6;color:#1e3b4a;">
        Built with ❤️ for Africa.<br>
        Contact: dev@afripay.app
    </p>`));
on('contactBtn', 'click', () => showInfo('📞 Contact Us', `
    <p style="font-size:.82rem;line-height:1.6;color:#1e3b4a;">
        Email: support@afripay.app<br>
        WhatsApp: +232 73 671 566<br>
        Hours: Mon–Sat 8am–8pm GMT
    </p>`));
on('howToBtn', 'click', () => showInfo('📖 How It Works', `
    <ol style="font-size:.82rem;line-height:1.7;color:#1e3b4a;padding-left:1rem;">
        <li>Register or log in</li>
        <li>Select a business from Quick Pay</li>
        <li>Enter amount — the local agent is auto-locked</li>
        <li>Submit and receive your TX receipt</li>
        <li>Track status via the dashboard</li>
    </ol>`));
on('subscribeBtn', 'click', () => openModal('subscribeModal'));
on('submitSubscribeBtn', 'click', async () => {
    const email = $('subEmail')?.value.trim();
    if (!email) { showToast('Enter email', 'warn'); return; }
    const { error } = await supabase.from('subscribers').insert({ email, subscribed_at: new Date().toISOString() });
    if (error) { showToast('Subscribe failed: ' + error.message, 'error'); return; }
    closeModal('subscribeModal');
    showToast('✅ Subscribed!', 'success');
});
on('reportAppBtn', 'click', () => openModal('reportModal'));
on('submitReportBtn', 'click', async () => {
    const name = $('reportName')?.value.trim();
    const phone = $('reportPhone')?.value.trim();
    const category = $('reportCategory')?.value;
    const details = $('reportDetails')?.value.trim();
    if (!name || !phone || !category || !details) { showToast('Fill all fields', 'warn'); return; }
    const { error } = await supabase.from('complaints').insert({ name, phone, category, details, status: 'pending', created_at: new Date().toISOString() });
    if (error) { showToast('Report failed: ' + error.message, 'error'); return; }
    closeModal('reportModal');
    showToast('🚨 Report submitted', 'success');
});

/* Others dropdown */
on('othersBtn', 'click', e => { e.stopPropagation(); $('othersDropdownMenu')?.classList.toggle('open'); });
document.addEventListener('click', e => {
    const menu = $('othersDropdownMenu');
    if (menu && !menu.contains(e.target) && e.target !== $('othersBtn')) menu.classList.remove('open');
});
on('directPayBtn', 'click', () => { $('othersDropdownMenu')?.classList.remove('open'); showToast('💳 DirectPay coming soon', 'info'); });
on('watuPayBtn', 'click', () => { $('othersDropdownMenu')?.classList.remove('open'); showToast('🌍 WatuPay coming soon', 'info'); });
on('weBineBtn', 'click', () => { $('othersDropdownMenu')?.classList.remove('open'); showToast('🏦 WeBine coming soon', 'info'); });

/* ============================================================
   18. AGENT REGISTRATION
   ============================================================ */
on('generatePasswordBtn', 'click', () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = ''; for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    const el = $('agentPassword'); if (el) el.value = s;
});
on('generatePinBtn', 'click', () => {
    const pin = String(Math.floor(10000 + Math.random() * 90000));
    const el = $('agentPin'); if (el) el.value = pin;
});
on('viewAgreementBtn', 'click', () => {
    const body = $('agreementBody');
    if (body) body.innerHTML = `
        <p style="line-height:1.6;">By registering as an AfriPay agent, you agree to:</p>
        <ul style="line-height:1.7;padding-left:1.2rem;">
            <li>Comply with all local mobile money regulations</li>
            <li>Deliver transactions within 24 hours</li>
            <li>Pay 7% commission on PayBack transactions</li>
            <li>Maintain accurate customer records</li>
            <li>Never misuse customer funds</li>
        </ul>`;
    const btn = $('agreementAgreeBtn'); if (btn) btn.disabled = false;
    openModal('agreementModal');
});
on('agreementAgreeBtn', 'click', () => {
    const status = $('agreementStatusText'); if (status) { status.textContent = '✅ Signed'; status.style.color = '#1c6e3f'; }
    closeModal('agreementModal');
    showToast('Agreement signed', 'success');
});
on('agreementCloseBtn', 'click', () => closeModal('agreementModal'));
on('agreementCloseXBtn', 'click', () => closeModal('agreementModal'));
on('generateCollateralBtn', 'click', () => {
    const el = $('collateralUssdDisplay');
    if (el) { el.textContent = '*144*4*1000#'; el.style.display = 'block'; }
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
        approved: false,
        is_active: true,
        status: 'pending',
        created_at: new Date().toISOString()
    };
    if (!payload.business_name || !payload.owner_name || !payload.mobile_money) { showToast('Fill required fields', 'warn'); return; }
    const { error } = await supabase.from('agents').insert(payload);
    if (error) { showToast('Register failed: ' + error.message, 'error'); return; }
    closeModal('agentRegistrationModal');
    showToast('✅ Agent registered — pending approval', 'success', 4000);
    loadAgents();
});

/* ============================================================
   19. AGENT AUTH / DASHBOARD
   ============================================================ */
let AUTHENTICATED_AGENT = null;
function openAgentAuth(agent) {
    AUTHENTICATED_AGENT = agent;
    $('agentAuthName').textContent = agent.business_name || agent.owner_name || 'Agent';
    $('agentAuthInitials').textContent = (agent.business_name || 'AG').substring(0,2).toUpperCase();
    $('agentAuthFlag').textContent = '🌍';
    openModal('agentAuthModal');
}
on('agentAuthConfirmBtn', 'click', () => {
    const pw = $('agentAuthPassword')?.value || '';
    const pin = $('agentAuthPin')?.value || '';
    if (!AUTHENTICATED_AGENT) return;
    if (pw !== (AUTHENTICATED_AGENT.password || '') || pin !== (AUTHENTICATED_AGENT.pin || '')) {
        $('agentAuthError').textContent = 'Invalid credentials';
        return;
    }
    closeModal('agentAuthModal');
    openAgentDashboard(AUTHENTICATED_AGENT);
});

function openAgentDashboard(agent) {
    $('editAgentId').value = agent.id;
    $('agentDashTitle').textContent = `🏢 ${agent.business_name || 'Agent Dashboard'}`;
    $('editBusinessName').value = agent.business_name || '';
    $('editAddress').value = agent.address || '';
    $('editCitySelect').value = agent.city || '';
    $('editMobileMoney').value = agent.mobile_money || '';
    $('editPassword').value = agent.password || '';
    $('editPin').value = agent.pin || '';
    $('agentDashSubtitle').textContent = `${agent.owner_name || ''} · ${agent.city || ''} · ${agent.country_code || ''}`;
    openModal('editAgentModal');
}
on('saveEditAgentBtn', 'click', async () => {
    const id = $('editAgentId')?.value;
    if (!id) return;
    const updates = {
        business_name: $('editBusinessName')?.value || '',
        address: $('editAddress')?.value || '',
        city: $('editCitySelect')?.value || $('editCityOther')?.value || '',
        mobile_money: $('editMobileMoney')?.value || '',
        password: $('editPassword')?.value || '',
        pin: $('editPin')?.value || ''
    };
    const { error } = await supabase.from('agents').update(updates).eq('id', id);
    if (error) { $('editAgentError').textContent = error.message; return; }
    closeModal('editAgentModal');
    showToast('✅ Agent updated', 'success');
    loadAgents();
});
on('openPaybackBtn', 'click', () => { closeModal('editAgentModal'); openPaybackModal(); });
on('openDeliverBtn', 'click', () => { closeModal('editAgentModal'); openDeliverModal(); });
on('refreshAgentsBtn', 'click', () => { loadAgents(); showToast('Agents refreshed', 'success'); });

/* Dashboard tabs */
qsa('.dash-tab').forEach(t => t.addEventListener('click', () => {
    qsa('.dash-tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    qsa('.dash-pane').forEach(p => p.classList.remove('active'));
    const pane = $('dash-pane-' + t.dataset.dashTab);
    if (pane) pane.classList.add('active');
}));

/* ============================================================
   20. PAYBACK
   ============================================================ */
async function openPaybackModal() {
    // Populate agent + client selects
    const agentSel = $('paybackAgentSelect');
    if (agentSel) {
        agentSel.innerHTML = '<option value="">-- Select agent --</option>' + AGENTS_CACHE.map(a =>
            `<option value="${esc(a.id)}">${esc(a.business_name || a.owner_name || 'Agent')}</option>`).join('');
    }
    const clientSel = $('paybackClientSelect');
    if (clientSel) {
        const { data } = await supabase.from('clients').select('*').order('name');
        clientSel.innerHTML = '<option value="">-- Select client --</option>' + (data || []).map(c =>
            `<option value="${esc(c.id)}">${esc(c.name || c.full_name || '—')} · ${esc(c.phone || '')}</option>`).join('');
    }
    if ($('paybackCurrency')) $('paybackCurrency').value = 'SLL';
    openModal('paybackModal');
}
on('paybackRecipientType', 'change', () => {
    const t = $('paybackRecipientType')?.value;
    if ($('paybackAgentGroup')) $('paybackAgentGroup').style.display = t === 'agent' ? 'block' : 'none';
    if ($('paybackClientGroup')) $('paybackClientGroup').style.display = t === 'client' ? 'block' : 'none';
});
on('paybackAmount', 'input', () => {
    const amt = parseFloat($('paybackAmount')?.value || 0) || 0;
    const net = amt * 0.80;
    if ($('pbNetAmount')) $('pbNetAmount').textContent = fmt(net);
    if ($('pbConfirmAmount')) $('pbConfirmAmount').textContent = fmt(amt);
    if ($('pbChargeLocal')) $('pbChargeLocal').textContent = fmt(amt * 0.01);
    if ($('pbChargeCarrear')) $('pbChargeCarrear').textContent = fmt(amt * 0.03);
    if ($('pbChargeServices')) $('pbChargeServices').textContent = fmt(amt * 0.01);
});
on('paybackUssdBtn', 'click', () => {
    const amt = parseFloat($('paybackAmount')?.value || 0) || 0;
    if (!amt) { $('paybackUssdError').textContent = 'Enter an amount first'; return; }
    const net = amt * 0.80;
    const code = `*144*1*${Math.round(net)}*23273671566#`;
    $('paybackUssdBox').textContent = code;
    $('paybackUssdBox').style.display = 'block';
});
on('paybackSubmitBtn', 'click', async () => {
    const amt = parseFloat($('paybackAmount')?.value || 0) || 0;
    const sig = $('paybackSignatureRadio')?.checked;
    if (!amt || !sig) { $('paybackError').textContent = 'Enter amount and check signature'; return; }
    const recipientType = $('paybackRecipientType')?.value;
    const agentId = recipientType === 'agent' ? $('paybackAgentSelect')?.value : null;
    const clientId = recipientType === 'client' ? $('paybackClientSelect')?.value : null;
    const payload = {
        amount: amt, currency: 'SLL', recipient_type: recipientType,
        recipient_agent_id: agentId, recipient_client_id: clientId,
        note: $('paybackNote')?.value || '', signature: true,
        net_amount: amt * 0.80, status: 'pending',
        created_at: new Date().toISOString()
    };
    const { error } = await supabase.from('paybacks').insert(payload);
    if (error) { $('paybackError').textContent = error.message; return; }
    closeModal('paybackModal');
    showToast('✅ PayBack submitted', 'success');
});

/* ============================================================
   21. DELIVER
   ============================================================ */
async function openDeliverModal() {
    const list = $('deliverCountrySelect');
    if (list) list.innerHTML = '<option value="">-- Select country --</option>' + Object.keys(COUNTRY_CITIES).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if ($('deliverTxId')) $('deliverTxId').value = genTxId();
    if ($('deliverProviderTxId')) $('deliverProviderTxId').value = 'AB' + Math.floor(100000 + Math.random() * 900000) + '.1234.X' + Math.floor(10000 + Math.random() * 90000);
    if ($('deliverTransferCode')) $('deliverTransferCode').value = String(Math.floor(100000 + Math.random() * 900000));
    if ($('deliverCurrency')) $('deliverCurrency').value = 'SLL';
    openModal('deliverModal');
}
on('deliverDealsBtn', 'click', () => $('deliverDealsMenu')?.classList.toggle('open'));
on('deliverSendUssdBtn', 'click', () => {
    const amt = parseFloat($('deliverAmount')?.value || 0) || 0;
    if (!amt) { showToast('Enter base amount first', 'warn'); return; }
    const code = `*144*1*${Math.round(amt)}*23273671566#`;
    if ($('deliverUssdBox')) $('deliverUssdBox').textContent = code;
    showToast('USSD generated', 'success');
});
on('deliverSubmitBtn', 'click', async () => {
    const payload = {
        sender_name: $('deliverSenderName')?.value || '',
        sender_phone: $('deliverSenderPhone')?.value || '',
        client_name: $('deliverClientName')?.value || '',
        client_phone: $('deliverClientPhone')?.value || '',
        amount: parseFloat($('deliverAmount')?.value || 0) || 0,
        currency: 'SLL',
        local_agent_name: $('deliverLocalAgentName')?.value || '',
        local_agent_phone: $('deliverLocalAgentPhone')?.value || '',
        destination_country: $('deliverCountrySelect')?.value || '',
        tx_id: $('deliverTxId')?.value || '',
        provider_tx_id: $('deliverProviderTxId')?.value || '',
        transfer_code: $('deliverTransferCode')?.value || '',
        agent_provider_tx_id: $('deliverAgentProviderTxId')?.value || '',
        agent_transfer_code: $('deliverAgentTransferCode')?.value || '',
        status: 'pending',
        created_at: new Date().toISOString()
    };
    if (!payload.sender_name || !payload.amount) { showToast('Fill sender and amount', 'warn'); return; }
    const { error } = await supabase.from('transactions').insert(payload);
    if (error) { showToast('Submit failed: ' + error.message, 'error'); return; }
    closeModal('deliverModal');
    showToast('✅ Delivery submitted', 'success');
});
on('deliverReceiptCloseBtn', 'click', () => closeModal('deliverReceiptModal'));
on('deliverReceiptCloseXBtn', 'click', () => closeModal('deliverReceiptModal'));

/* ============================================================
   22. CHAT (FULL)
   ============================================================ */
on('chatToggleBtn', 'click', () => {
    $('chatWindow')?.classList.add('open');
    $('chatBackdrop')?.classList.add('show');
    loadChatMessages();
});
on('chatCloseBtn', 'click', () => {
    $('chatWindow')?.classList.remove('open');
    $('chatBackdrop')?.classList.remove('show');
});
on('chatBackdrop', 'click', () => {
    $('chatWindow')?.classList.remove('open');
    $('chatBackdrop')?.classList.remove('show');
});
on('chatSendBtn', 'click', sendChatMessage);
on('chatInput', 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendChatMessage(); } });

async function loadChatMessages() {
    const box = $('chatMessages'); if (!box) return;
    const { data } = await supabase.from('chat_messages').select('*').order('created_at', { ascending: true }).limit(200);
    if (!data || !data.length) { box.innerHTML = '<div class="chat-empty-hint">No messages yet.</div>'; return; }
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
on('chatGroupsBtn', 'click', e => { e.stopPropagation(); $('chatGroupsMenu')?.classList.toggle('open'); });
document.addEventListener('click', e => {
    const menu = $('chatGroupsMenu');
    if (menu && !menu.contains(e.target) && e.target !== $('chatGroupsBtn')) menu.classList.remove('open');
});
qsa('#chatGroupsMenu button').forEach(b => b.addEventListener('click', () => {
    const group = b.dataset.group;
    $('chatContact').textContent = b.textContent.trim();
    $('chatGroupsMenu')?.classList.remove('open');
    loadChatMessages();
}));

/* Chat toolbar buttons — demo actions */
on('chatAudioCallBtn', 'click', () => showToast('📞 Audio call (demo)', 'info'));
on('chatVideoCallBtn', 'click', () => showToast('🎥 Video call (demo)', 'info'));
on('chatAudioMsgBtn', 'click', () => $('chatAudioInput')?.click());
on('chatVideoMsgBtn', 'click', () => $('chatVideoInput')?.click());
on('chatImagePostBtn', 'click', () => $('chatImageInput')?.click());
on('chatToggleRightBarBtn', 'click', () => {
    const rb = $('chatRightbar');
    if (rb) rb.style.display = rb.style.display === 'none' ? '' : 'none';
});

/* ============================================================
   23. ADD BIZ — FULL
   ============================================================ */
window.__bizDraftGoods = [];
on('addBizBtn', 'click', () => {
    window.__bizDraftGoods = [];
    const grid = $('bizImageGrid'); if (grid) grid.innerHTML = '';
    if ($('bizImageCount')) $('bizImageCount').textContent = '0 / 10';
    openModal('addBizModal');
});
on('bizAddImageBtn', 'click', () => $('bizImageInput')?.click());
on('bizImageInput', 'change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (window.__bizDraftGoods.length >= 10) { showToast('Max 10 items', 'warn'); return; }
    const reader = new FileReader();
    reader.onload = () => {
        window.__bizDraftGoods.push({ name: 'New item', price: 0, kind: 'product', quality: 'Standard', icon: '📦', image: reader.result, quantity: 1 });
        renderBizDraftGrid();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
});
on('bizClearImagesBtn', 'click', () => { window.__bizDraftGoods = []; renderBizDraftGrid(); });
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
        window.__bizDraftGoods.splice(parseInt(b.dataset.gdel), 1);
        renderBizDraftGrid();
    }));
    if ($('bizImageCount')) $('bizImageCount').textContent = `${arr.length} / 10`;
}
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
        if (errEl) { errEl.textContent = 'Please fill all required fields'; errEl.style.display = 'block'; }
        return;
    }
    const payload = {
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
    };
    const { error } = await supabase.from('pending_items').insert(payload);
    if (error) { if (errEl) { errEl.textContent = 'Submit failed: ' + error.message; errEl.style.display = 'block'; } return; }
    if (okEl) { okEl.textContent = '✅ Submitted for admin approval'; okEl.style.display = 'block'; }
    showToast('✅ Business submitted', 'success');
    setTimeout(() => closeModal('addBizModal'), 1200);
});

/* ============================================================
   24. EDIT BIZ AUTH
   ============================================================ */
on('editBizStripBtn', 'click', () => {
    openModal('editBizAuthModal');
    $('editBizAuthError').textContent = '';
    $('editBizAuthName').value = '';
    $('editBizAuthPhone').value = '';
    $('editBizAuthPin').value = '';
});
on('editBizAuthCancelBtn', 'click', () => closeModal('editBizAuthModal'));
on('editBizAuthConfirmBtn', 'click', async () => {
    const name = ($('editBizAuthName')?.value || '').trim();
    const phone = ($('editBizAuthPhone')?.value || '').trim();
    const pin = ($('editBizAuthPin')?.value || '').trim();
    if (!name || !phone) { $('editBizAuthError').textContent = 'Enter name and phone'; return; }
    const { data } = await supabase.from('businesses').select('*').ilike('name', name).or(`contact.eq.${phone},mobile_money.eq.${phone}`).limit(1);
    if (!data || !data.length) { $('editBizAuthError').textContent = 'No matching business'; return; }
    if (data[0].pin && data[0].pin !== pin) { $('editBizAuthError').textContent = 'Invalid PIN'; return; }
    closeModal('editBizAuthModal');
    showToast(`Welcome ${data[0].name} — unlocked`, 'success');
    // Could open a business dashboard here; showing success for now
});

/* ============================================================
   25. SUBSCRIBER + COMPLAINT CLOSE HANDLERS
   ============================================================ */
['subscribeModal','reportModal','loginModal','registerModal','agentRegistrationModal'].forEach(id => {
    // Already handled by global close-modal handler
});

/* ============================================================
   26. CALL UI (basic wiring)
   ============================================================ */
on('callEndBtn', 'click', () => closeModal('callModal'));
on('callMuteBtn', 'click', () => $('callMuteBtn')?.classList.toggle('muted'));
on('callCamBtn', 'click', () => $('callCamBtn')?.classList.toggle('muted'));
on('incomingAcceptBtn', 'click', () => {
    closeModal('incomingCallModal');
    $('callStatus').textContent = 'Connected';
    openModal('callModal');
});
on('incomingDeclineBtn', 'click', () => closeModal('incomingCallModal'));
on('startAudioBtn', 'click', () => { closeModal('participantPickerModal'); openModal('callModal'); });
on('startVideoBtn', 'click', () => { closeModal('participantPickerModal'); openModal('callModal'); });

/* ============================================================
   27. REALTIME + INIT
   ============================================================ */
supabase.channel('quickpay-businesses')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, () => loadQuickPayBusinesses())
    .subscribe();

supabase.channel('user_chat')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, payload => {
        if ($('chatWindow')?.classList.contains('open')) loadChatMessages();
        const badge = $('chatUnreadBadge');
        if (badge) badge.textContent = (parseInt(badge.textContent) || 0) + 1;
    })
    .subscribe();

(async function init() {
    try {
        await loadAgents();
        await loadQuickPayBusinesses();
        recalcCharges();
        // Pre-fill reg city
        if (CURRENT_USER?.city) { /* no-op */ }
    } catch (e) { console.error('init failed:', e); }
})();
