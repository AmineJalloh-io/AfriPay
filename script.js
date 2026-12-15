/* ============================================================
   AfriPay User App — script.js (COMPLETE)
   ============================================================ */
(function() {
    'use strict';

    function setBoot(msg, type) {
        var el = document.getElementById('bootStatus');
        if (!el) return;
        el.textContent = msg;
        el.className = type || '';
        if (type === 'ok') setTimeout(function(){ el.style.opacity = '0'; }, 4000);
    }

    window.addEventListener('error', function(e) {
        setBoot('❌ JS Error: ' + (e.message || 'unknown'), 'error');
        console.error('JS error:', e);
    });
    window.addEventListener('unhandledrejection', function(e) {
        setBoot('❌ Async error: ' + (e.reason && e.reason.message || e.reason || 'unknown'), 'error');
    });

    setBoot('✅ Script executing...', 'ok');

    /* Supabase init */
    var SUPABASE_URL = 'https://adxtvefswcosnooezdha.supabase.co';
    var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFkeHR2ZWZzd2Nvc25vb2V6ZGhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwNzU1NzQsImV4cCI6MjEwNDY1MTU3NH0.zfeZdUzCHcRCcBCkgrtvp5uriqcK0FyI5xGiHNMk42A';
    var supabase = null;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        try { supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); }
        catch (e) { console.warn('Supabase init failed, using mock'); }
    }
    if (!supabase) {
        var noop = function() { return Promise.resolve({ data: [], error: null }); };
        supabase = {
            from: function() { return {
                select: function() { return {
                    order: function() { return { limit: noop }; },
                    eq: function() { return { limit: noop, single: function(){ return Promise.resolve({data:null,error:{message:'offline'}}); } }; },
                    ilike: function() { return { eq: function() { return { limit: noop }; } }; },
                    or: function() { return { limit: noop }; }
                }; },
                insert: function() { return { select: noop }; },
                update: function() { return { eq: noop }; }
            }; },
            channel: function() { return { on: function() { return { subscribe: function(){} }; } }; }
        };
    }

    /* Helpers */
    function $(id) { return document.getElementById(id); }
    function on(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); return el; }
    function qsa(sel, ctx) { return Array.prototype.slice.call((ctx||document).querySelectorAll(sel)); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
    function fmt(n) { return (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function openModal(id) { var m = $(id); if (m) m.classList.add('open'); }
    function closeModal(id) { var m = $(id); if (m) m.classList.remove('open'); }

    var CURRENT_USER = null;
    try { var raw = localStorage.getItem('afripay_user'); if (raw) CURRENT_USER = JSON.parse(raw); } catch (e) {}

    function showToast(msg, type, dur) {
        var el = $('toastMsg');
        if (!el) { console.log('[toast]', msg); return; }
        el.textContent = msg;
        el.className = 'toast-msg show ' + (type || 'info');
        clearTimeout(el._t);
        el._t = setTimeout(function(){ el.className = 'toast-msg ' + (type || 'info'); }, dur || 2800);
    }

    var FLAGS = [
        ['Sierra Leone','🇸🇱'],['Guinea','🇬🇳'],['Senegal','🇸🇳'],['Gambia','🇬🇲'],['Liberia','🇱🇷'],
        ['Nigeria','🇳🇬'],['Ghana','🇬🇭'],['Ivory Coast','🇨🇮'],['Mali','🇲🇱'],['Burkina Faso','🇧🇫'],
        ['Niger','🇳🇪'],['Benin','🇧🇯'],['Togo','🇹🇬'],['Cameroon','🇨🇲'],['Kenya','🇰🇪'],
        ['Uganda','🇺🇬'],['Rwanda','🇷🇼'],['South Africa','🇿🇦']
    ];

    var COUNTRY_CITIES = {
        'Sierra Leone':['Freetown','Bo','Kenema','Makeni','Koidu','Lunsar','Port Loko','Kabala'],
        'Guinea':['Conakry','Nzérékoré','Kankan','Kindia','Labé','Boké','Mamou','Faranah'],
        'Senegal':['Dakar','Touba','Thiès','Saint-Louis','Kaolack','Ziguinchor'],
        'Gambia':['Banjul','Serekunda','Brikama','Bakau','Farafenni'],
        'Liberia':['Monrovia','Gbarnga','Kakata','Buchanan','Harper'],
        'Nigeria':['Lagos','Abuja','Kano','Ibadan','Port Harcourt','Benin City'],
        'Ghana':['Accra','Kumasi','Tamale','Takoradi','Cape Coast'],
        'Ivory Coast':['Abidjan','Bouaké','Yamoussoukro','Daloa','Korhogo'],
        'Mali':['Bamako','Sikasso','Mopti','Koutiala','Ségou'],
        'Burkina Faso':['Ouagadougou','Bobo-Dioulasso','Koudougou','Ouahigouya'],
        'Niger':['Niamey','Zinder','Maradi','Agadez','Tahoua'],
        'Benin':['Cotonou','Porto-Novo','Parakou','Djougou'],
        'Togo':['Lomé','Sokodé','Kara','Kpalimé'],
        'Cameroon':['Douala','Yaoundé','Bamenda','Garoua','Maroua'],
        'Kenya':['Nairobi','Mombasa','Kisumu','Nakuru','Eldoret'],
        'Uganda':['Kampala','Gulu','Lira','Mbarara','Jinja'],
        'Rwanda':['Kigali','Butare','Gitarama','Ruhengeri'],
        'South Africa':['Johannesburg','Cape Town','Durban','Pretoria','Port Elizabeth']
    };

    var CURRENCIES = [
        {code:'SLL',label:'Sierra Leone',rate:1},
        {code:'GNF',label:'Guinea',rate:8.7},
        {code:'XOF',label:'Senegal',rate:60},
        {code:'GMD',label:'Gambia',rate:71},
        {code:'LRD',label:'Liberia',rate:190},
        {code:'NGN',label:'Nigeria',rate:1.5},
        {code:'GHS',label:'Ghana',rate:0.15},
        {code:'KES',label:'Kenya',rate:0.13},
        {code:'USD',label:'USA',rate:0.000044},
        {code:'EUR',label:'Euro',rate:0.000041}
    ];

    var QuickPayCtx = { bizId:null, bizName:null, localAgentId:null, localAgentName:null, localAgentPhone:null };
    var AGENTS_CACHE = [];

    /* Clock */
    function tick() {
        var d = new Date();
        var de = $('currentDate'); if (de) de.textContent = d.toLocaleDateString(undefined, {weekday:'short',year:'numeric',month:'short',day:'numeric'});
        var te = $('currentTime'); if (te) te.textContent = d.toLocaleTimeString();
        var cd = $('chatDatetime'); if (cd) cd.textContent = d.toLocaleTimeString();
    }

    function renderFlags() {
        var g = $('headerFlagGrid'); if (!g) return;
        g.innerHTML = FLAGS.map(function(f) {
            return '<button type="button" class="flag-icon" data-c="' + esc(f[0]) + '" style="background:none;border:none;cursor:pointer;">' + f[1] + '</button>';
        }).join('');
        qsa('.flag-icon', g).forEach(function(b) {
            b.addEventListener('click', function(){ showToast('🌍 ' + b.dataset.c, 'info', 1500); });
        });
    }

    function populateCountrySelect(id) {
        var s = $(id); if (!s) return;
        s.innerHTML = '<option value="">Select country...</option>' + Object.keys(COUNTRY_CITIES).map(function(c){ return '<option value="'+esc(c)+'">'+esc(c)+'</option>'; }).join('');
    }
    function populateAllCities(id) {
        var s = $(id); if (!s) return;
        var all = Object.keys(COUNTRY_CITIES).reduce(function(a,k){ return a.concat(COUNTRY_CITIES[k]); }, []);
        var uniq = all.filter(function(v,i,self){ return self.indexOf(v) === i; }).sort();
        s.innerHTML = '<option value="">Select city...</option>' + uniq.map(function(c){ return '<option value="'+esc(c)+'">'+esc(c)+'</option>'; }).join('');
    }
    function populateCurrencySelect(id, def) {
        var s = $(id); if (!s) return;
        s.innerHTML = CURRENCIES.map(function(c){ return '<option value="'+c.code+'"'+(c.code===def?' selected':'')+'>'+c.code+' — '+c.label+'</option>'; }).join('');
    }

    function recalc() {
        var amt = parseFloat(($('amountInput')||{}).value || 0) || 0;
        var fee = amt * 0.05, gst = fee * 0.15, total = amt + fee + gst;
        if ($('displayAmount')) $('displayAmount').textContent = fmt(amt);
        if ($('chargeAmount')) $('chargeAmount').textContent = fmt(fee);
        if ($('gstAmount')) $('gstAmount').textContent = fmt(gst);
        if ($('totalAmount')) $('totalAmount').textContent = fmt(total);
        if ($('cbsCarrear')) $('cbsCarrear').textContent = fmt(amt*0.03);
        if ($('cbsLocal')) $('cbsLocal').textContent = fmt(amt*0.01);
        if ($('cbsServices')) $('cbsServices').textContent = fmt(amt*0.01);
        if ($('cbsTotal')) $('cbsTotal').textContent = fmt(amt*0.05);
    }

    function convertInline() {
        var from = ($('inlineConvFrom')||{}).value || 'SLL', to = ($('inlineConvTo')||{}).value || 'GNF';
        var amt = parseFloat(($('inlineConvAmount')||{}).value || 0) || 0;
        var fr = 1, tr = 1;
        CURRENCIES.forEach(function(c){ if(c.code===from)fr=c.rate; if(c.code===to)tr=c.rate; });
        if ($('inlineConvResult')) $('inlineConvResult').value = ((amt/fr)*tr).toFixed(2) + ' ' + to;
    }

    function convertModal() {
        var from = ($('convFromCurrency')||{}).value || 'SLL', to = ($('convCountrySelect')||{}).value || 'GNF';
        var amt = parseFloat(($('convAmount')||{}).value || 0) || 0;
        var fr = 1, tr = 1;
        CURRENCIES.forEach(function(c){ if(c.code===from)fr=c.rate; if(c.code===to)tr=c.rate; });
        var base = amt/fr, carrear = base*0.03, local = base*0.01, services = base*0.01;
        var total = base + carrear + local + services;
        if ($('convBase')) $('convBase').textContent = base.toFixed(2) + ' ' + from;
        if ($('convCarrear')) $('convCarrear').textContent = carrear.toFixed(2);
        if ($('convLocal')) $('convLocal').textContent = local.toFixed(2);
        if ($('convServices')) $('convServices').textContent = services.toFixed(2);
        if ($('convTotal')) $('convTotal').textContent = total.toFixed(2) + ' ' + from;
        if ($('convRate')) $('convRate').textContent = '1 ' + from + ' = ' + (tr/fr).toFixed(4) + ' ' + to;
        if ($('convRecipient')) $('convRecipient').textContent = (total*tr).toFixed(2) + ' ' + to;
    }

    function refreshAuth() {
        var w = $('welcomeSection'), b = $('authButtons'), f = $('mainFormContainer');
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

    function genTxId() {
        var c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', s = 'TX';
        for (var i=0; i<10; i++) s += c[Math.floor(Math.random()*c.length)];
        return s;
    }

    async function loadAgents() {
        try {
            var r = await supabase.from('agents').select('*').order('business_name');
            AGENTS_CACHE = (r && r.data) || [];
        } catch (e) { AGENTS_CACHE = []; }
        var list = $('agentDropdownList');
        if (list) {
            if (!AGENTS_CACHE.length) list.innerHTML = '<div style="padding:8px;font-size:.75rem;color:#7f8c8d;">No agents yet</div>';
            else list.innerHTML = AGENTS_CACHE.map(function(a){
                return '<div class="agent-dropdown-item" data-aid="'+esc(a.id)+'"><div class="agent-logo-fallback">'+esc((a.business_name||'AG').substring(0,2).toUpperCase())+'</div><div class="agent-info"><div class="agent-name">'+esc(a.business_name||a.owner_name||'Agent')+'</div></div><div class="agent-flag">📍</div></div>';
            }).join('');
            qsa('.agent-dropdown-item', list).forEach(function(it){
                it.addEventListener('click', function(){
                    var a = AGENTS_CACHE.find(function(x){ return String(x.id) === it.dataset.aid; });
                    if (a) selectAgent(a);
                    list.classList.remove('open');
                });
            });
        }
        var sel = $('agentNameSelect');
        if (sel) {
            sel.innerHTML = '<option value="">-- Select Agent --</option>' + AGENTS_CACHE.map(function(a){
                return '<option value="'+esc(a.id)+'">'+esc(a.business_name||a.owner_name||'Agent')+'</option>';
            }).join('');
        }
    }

    function selectAgent(a) {
        var sel = $('agentNameSelect'); if (sel) sel.value = a.id;
        if ($('agentPhone')) $('agentPhone').value = a.mobile_money || a.phone || '';
        if ($('agentName')) $('agentName').value = a.business_name || a.owner_name || '';
        if ($('selectedAgentName')) $('selectedAgentName').textContent = a.business_name || a.owner_name || 'Agent';
        showToast('Agent: ' + (a.business_name || a.owner_name), 'success', 2000);
    }

    async function loadBiz() {
        var c = $('businessIconsContainer'); if (!c) return;
        try {
            var r = await supabase.from('businesses').select('*').order('created_at', {ascending:false});
            var data = (r && r.data) || [];
            var active = data.filter(function(b){
                if (b.suspended === true || b.is_active === false || String(b.status||'').toLowerCase() === 'suspended') return false;
                return !(b.approved === false || String(b.status||'').toLowerCase() === 'pending');
            });
            if (!active.length) { c.innerHTML = '<div style="font-size:.7rem;color:#7f8c8d;padding:6px;">No businesses yet.</div>'; return; }
            c.innerHTML = active.map(function(b){
                var name = b.name || b.business_name || 'Business';
                var goods = Array.isArray(b.goods) ? b.goods.length : 0;
                return '<div class="biz-img-tile" data-bid="'+b.id+'" style="cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;border:1px solid #e0e8f0;border-radius:10px;background:#fff;min-width:70px;"><div style="font-size:1.5rem;line-height:1;">'+esc(b.icon||'🏪')+'</div><div style="font-size:.62rem;font-weight:700;color:#1e3b4a;margin-top:2px;text-align:center;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+esc(name)+'</div>'+(goods?'<div style="font-size:.55rem;color:#2c7da0;">'+goods+' item'+(goods===1?'':'s')+'</div>':'')+'</div>';
            }).join('');
            qsa('.biz-img-tile', c).forEach(function(t){
                t.addEventListener('click', function(){ openGoods(t.dataset.bid); });
            });
        } catch (e) {
            c.innerHTML = '<div style="font-size:.7rem;color:#c0392b;padding:6px;">Could not load businesses</div>';
        }
    }

    async function openGoods(bid) {
        if (!bid) return;
        try {
            var r = await supabase.from('businesses').select('*').eq('id', bid).single();
            if (!r || !r.data) { showToast('Could not load business', 'error'); return; }
            var data = r.data, goods = Array.isArray(data.goods) ? data.goods : [];
            if ($('goodsModalTitle')) $('goodsModalTitle').textContent = (data.icon||'🏪') + ' ' + (data.name||data.business_name||'Business');
            var list = $('goodsList');
            if (!goods.length) list.innerHTML = '<div style="padding:10px;font-size:.8rem;color:#7f8c8d;">No items yet.</div>';
            else {
                list.innerHTML = goods.map(function(g,i){
                    return '<div class="goods-item" style="display:flex;align-items:center;gap:8px;padding:8px;border-bottom:1px solid #eef2f6;"><div style="font-size:1.4rem;">'+esc(g.icon||'📦')+'</div><div style="flex:1;min-width:0;"><div style="font-size:.82rem;font-weight:700;color:#1e3b4a;">'+esc(g.name||'Item')+'</div><div style="font-size:.7rem;color:#7f8c8d;">'+esc(g.category||'')+'</div></div><div style="font-size:.82rem;font-weight:800;color:#2c7da0;">'+(g.price?Number(g.price).toLocaleString():'—')+'</div><button class="action-btn" data-gi="'+i+'" style="background:#2c7da0;color:#fff;height:30px;padding:0 12px;font-size:.75rem;">Buy</button></div>';
                }).join('');
                qsa('[data-gi]', list).forEach(function(btn){
                    btn.addEventListener('click', function(){ selectProduct(data, goods[parseInt(btn.dataset.gi)]); });
                });
            }
            openModal('goodsModal');
        } catch (e) { showToast('Could not load business', 'error'); }
    }

    async function selectProduct(business, product) {
        if (!business || !product) return;
        var agent = null;
        try {
            if (business.local_agent_id || business.agent_id) {
                var r = await supabase.from('agents').select('*').eq('id', business.local_agent_id || business.agent_id).limit(1);
                agent = r && r.data && r.data[0];
            }
            if (!agent && business.mobile_money) {
                var r2 = await supabase.from('agents').select('*').eq('mobile_money', business.mobile_money).limit(1);
                agent = r2 && r2.data && r2.data[0];
            }
        } catch (e) {}
        if (!agent) { showToast('⚠️ No local agent assigned', 'warn', 4500); return; }
        QuickPayCtx.bizId = business.id;
        QuickPayCtx.bizName = business.name || business.business_name || 'Business';
        QuickPayCtx.localAgentId = agent.id;
        QuickPayCtx.localAgentName = agent.business_name || agent.owner_name || 'Agent';
        QuickPayCtx.localAgentPhone = agent.mobile_money || agent.phone || '';
        if (product.price && $('amountInput')) $('amountInput').value = product.price;
        var sel = $('agentNameSelect');
        if (sel) {
            if (!Array.prototype.some.call(sel.options, function(o){ return o.value === agent.id; })) {
                sel.appendChild(new Option(QuickPayCtx.localAgentName, agent.id, true, true));
            }
            sel.value = agent.id; sel.disabled = true;
            sel.style.background = '#eef7ff'; sel.style.borderColor = '#2c7da0'; sel.style.fontWeight = '700'; sel.style.cursor = 'not-allowed';
        }
        if ($('agentPhone')) $('agentPhone').value = QuickPayCtx.localAgentPhone;
        if ($('agentName')) $('agentName').value = QuickPayCtx.localAgentName;
        if ($('localAgentName')) $('localAgentName').textContent = QuickPayCtx.localAgentName;
        if ($('localAgentPhone')) $('localAgentPhone').textContent = QuickPayCtx.localAgentPhone;
        if ($('localAgentDetails')) $('localAgentDetails').style.display = 'block';
        if ($('agentLockBadge')) $('agentLockBadge').style.display = 'inline-flex';
        var badge = $('orderProductBadgeContainer');
        if (badge) {
            badge.style.display = 'block';
            badge.innerHTML = '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#f0f9ff;border:1.5px solid #2c7da0;border-radius:10px;margin-bottom:8px;"><div style="font-size:1.6rem;">'+esc(product.icon||'📦')+'</div><div style="flex:1;min-width:0;"><div style="font-size:.82rem;font-weight:800;color:#0f2b3d;">'+esc(product.name||'Item')+'</div><div style="font-size:.7rem;color:#2c7da0;">🏢 '+esc(QuickPayCtx.bizName)+' · 🔒 '+esc(QuickPayCtx.localAgentName)+'</div></div><button id="clearProdBtn" style="background:#e74c3c;color:#fff;border:none;border-radius:50%;width:26px;height:26px;cursor:pointer;font-size:.85rem;">✕</button></div>';
            var cb = $('clearProdBtn'); if (cb) cb.addEventListener('click', clearProduct);
        }
        closeModal('goodsModal');
        showToast('✅ ' + product.name + ' → agent ' + QuickPayCtx.localAgentName, 'success', 3600);
        recalc();
    }

    function clearProduct() {
        QuickPayCtx = { bizId:null, bizName:null, localAgentId:null, localAgentName:null, localAgentPhone:null };
        if ($('orderProductBadgeContainer')) { $('orderProductBadgeContainer').style.display = 'none'; $('orderProductBadgeContainer').innerHTML = ''; }
        var sel = $('agentNameSelect');
        if (sel) { sel.disabled = false; sel.style.background = ''; sel.style.borderColor = ''; sel.style.fontWeight = ''; sel.style.cursor = ''; sel.value = ''; }
        if ($('agentPhone')) $('agentPhone').value = '';
        if ($('agentName')) $('agentName').value = '';
        if ($('amountInput')) $('amountInput').value = '';
        if ($('localAgentDetails')) $('localAgentDetails').style.display = 'none';
        if ($('agentLockBadge')) $('agentLockBadge').style.display = 'none';
        showToast('Product cleared', 'info', 2000);
        recalc();
    }

    async function sendChat() {
        var inp = $('chatInput'); if (!inp) return;
        var text = inp.value.trim(); if (!text) return;
        inp.value = '';
        try {
            await supabase.from('chat_messages').insert({
                sender: (CURRENT_USER && CURRENT_USER.name) || 'User',
                sender_name: (CURRENT_USER && CURRENT_USER.name) || 'User',
                message: text, from_admin: false, created_at: new Date().toISOString()
            });
        } catch (e) {}
        loadChat();
    }
    async function loadChat() {
        var box = $('chatMessages'); if (!box) return;
        try {
            var r = await supabase.from('chat_messages').select('*').order('created_at', {ascending:true}).limit(200);
            var data = (r && r.data) || [];
            if (!data.length) { box.innerHTML = '<div class="chat-empty-hint">No messages yet.</div>'; return; }
            box.innerHTML = data.map(function(m){
                return '<div class="chat-msg '+(m.from_admin?'mine':'theirs')+'"><div class="msg-head"><strong>'+esc(m.sender_name||m.sender||'User')+'</strong></div><div>'+esc(m.message||m.text||'')+'</div></div>';
            }).join('');
            box.scrollTop = box.scrollHeight;
        } catch (e) {}
    }

    /* ============== WIRE EVERYTHING ============== */
    function wire() {
        tick(); setInterval(tick, 1000);
        renderFlags();

        ['regCountry','bizCountrySelect','newClientCountrySelect','editAccountCountry'].forEach(populateCountrySelect);
        ['senderCitySelect','newClientCitySelect','editAccountCitySelect','bizCitySelect'].forEach(populateAllCities);
        populateCurrencySelect('inlineConvFrom', 'SLL');
        populateCurrencySelect('inlineConvTo', 'GNF');
        populateCurrencySelect('convFromCurrency', 'SLL');
        populateCurrencySelect('convCountrySelect', 'GNF');

        refreshAuth();

        /* ★ LOGIN */
        on('loginBtn', 'click', function(){ console.log('Login clicked'); openModal('loginModal'); });
        on('doLoginBtn', 'click', async function(){
            var name = ($('loginName')||{}).value || '', phone = ($('loginPhone')||{}).value || '';
            var err = $('loginError'); if (err) err.textContent = '';
            if (!name || !phone) { if (err) err.textContent = 'Name and phone required'; return; }
            try {
                var r = await supabase.from('users').select('*').ilike('name', name).eq('phone', phone).limit(1);
                if (r && r.data && r.data.length) {
                    CURRENT_USER = r.data[0];
                    try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (e) {}
                    refreshAuth(); closeModal('loginModal');
                    showToast('Welcome, ' + CURRENT_USER.name, 'success');
                } else { if (err) err.textContent = 'No matching account'; }
            } catch (e) { if (err) err.textContent = 'Login failed'; }
        });

        /* ★ REGISTER */
        on('registerBtn', 'click', function(){ console.log('Register clicked'); openModal('registerModal'); });
        on('doRegisterBtn', 'click', async function(){
            var name = ($('regName')||{}).value || '', phone = ($('regPhone')||{}).value || '';
            var err = $('regError'), ok = $('regSuccess');
            if (err) err.textContent = ''; if (ok) ok.textContent = '';
            if (!name || !phone) { if (err) err.textContent = 'Name and phone required'; return; }
            try {
                var payload = {
                    name: name, phone: phone,
                    address: (($('regAddress')||{}).value || '').trim() || null,
                    city: (($('regCitySelect')||{}).value || ($('regCityOther')||{}).value || '') || null,
                    country: ($('regCountry')||{}).value || null,
                    created_at: new Date().toISOString()
                };
                var r = await supabase.from('users').insert(payload).select();
                if (r && r.error) { if (err) err.textContent = 'Register failed: ' + r.error.message; return; }
                CURRENT_USER = (r && r.data && r.data[0]) || payload;
                try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (e) {}
                refreshAuth(); closeModal('registerModal');
                showToast('✅ Registered!', 'success');
            } catch (e) { if (err) err.textContent = 'Register failed'; }
        });

        /* ★ HOW TO */
        on('howToBtn', 'click', function(){
            console.log('HowTo clicked');
            if ($('modalTitle')) $('modalTitle').textContent = '📖 How It Works';
            if ($('modalBody')) $('modalBody').innerHTML = '<ol style="font-size:.82rem;line-height:1.7;color:#1e3b4a;padding-left:1rem;"><li><strong>Register</strong> or log in.</li><li>Pick a business from <strong>Quick Pay</strong>.</li><li>Select a product — the local agent locks.</li><li>Fill sender details and submit.</li><li>Get your receipt with TX ID.</li></ol>';
            openModal('infoModal');
        });

        /* ★ CONVERTER */
        on('currencyConverterBtn', 'click', function(){
            console.log('Converter clicked');
            convertModal(); openModal('currencyConverterModal');
        });
        on('convCloseBtn', 'click', function(){ closeModal('currencyConverterModal'); });
        on('converterCloseXBtn', 'click', function(){ closeModal('currencyConverterModal'); });
        on('convFromCurrency', 'change', convertModal);
        on('convCountrySelect', 'change', convertModal);
        on('convAmount', 'input', convertModal);
        convertModal();

        /* Other footer */
        function showInfo(title, body) {
            if ($('modalTitle')) $('modalTitle').textContent = title;
            if ($('modalBody')) $('modalBody').innerHTML = body;
            openModal('infoModal');
        }
        on('aboutAppBtn', 'click', function(){ showInfo('ℹ️ About AfriPay', '<p style="font-size:.82rem;line-height:1.6;">AfriPay is a cross-border mobile money platform built for Africa.</p>'); });
        on('aboutDevBtn', 'click', function(){ showInfo('👨‍💻 Developer', '<p style="font-size:.82rem;line-height:1.6;">dev@afripay.app</p>'); });
        on('contactBtn', 'click', function(){ showInfo('📞 Contact Us', '<p style="font-size:.82rem;line-height:1.6;">support@afripay.app<br>+232 73 671 566</p>'); });

        on('subscribeBtn', 'click', function(){ openModal('subscribeModal'); });
        on('submitSubscribeBtn', 'click', async function(){
            var email = ($('subEmail')||{}).value || ''; if (!email) return showToast('Email required', 'warn');
            try {
                await supabase.from('subscribers').insert({email: email, subscribed_at: new Date().toISOString()});
                closeModal('subscribeModal'); showToast('✅ Subscribed!', 'success');
            } catch (e) { showToast('Subscribe failed', 'error'); }
        });

        on('reportAppBtn', 'click', function(){ openModal('reportModal'); });
        on('submitReportBtn', 'click', async function(){
            var name = ($('reportName')||{}).value, phone = ($('reportPhone')||{}).value;
            var cat = ($('reportCategory')||{}).value, det = ($('reportDetails')||{}).value;
            if (!name || !phone || !cat || !det) return showToast('Fill all fields', 'warn');
            try {
                await supabase.from('complaints').insert({name:name,phone:phone,category:cat,details:det,status:'pending',created_at:new Date().toISOString()});
                closeModal('reportModal'); showToast('🚨 Report submitted', 'success');
            } catch (e) { showToast('Report failed', 'error'); }
        });

        /* Others dropdown */
        on('othersBtn', 'click', function(e){ e.stopPropagation(); var m = $('othersDropdownMenu'); if (m) m.classList.toggle('open'); });
        document.addEventListener('click', function(e){
            var m = $('othersDropdownMenu');
            if (m && !m.contains(e.target) && e.target !== $('othersBtn')) m.classList.remove('open');
        });
        on('directPayBtn', 'click', function(){ $('othersDropdownMenu').classList.remove('open'); showToast('💳 DirectPay soon', 'info'); });
        on('watuPayBtn', 'click', function(){ $('othersDropdownMenu').classList.remove('open'); showToast('🌍 WatuPay soon', 'info'); });
        on('weBineBtn', 'click', function(){ $('othersDropdownMenu').classList.remove('open'); showToast('🏦 WeBine soon', 'info'); });

        /* Agent dropdown */
        on('agentDropdownBtn', 'click', function(e){ e.stopPropagation(); $('agentDropdownList').classList.toggle('open'); });
        document.addEventListener('click', function(e){
            var l = $('agentDropdownList');
            if (l && !l.contains(e.target) && e.target !== $('agentDropdownBtn')) l.classList.remove('open');
        });
        on('agentNameSelect', 'change', function(e){
            var a = AGENTS_CACHE.find(function(x){ return String(x.id) === e.target.value; });
            if (a) selectAgent(a);
        });

        /* Auth extras */
        on('logoutBtn', 'click', function(){
            CURRENT_USER = null;
            try { localStorage.removeItem('afripay_user'); } catch (e) {}
            refreshAuth(); showToast('Logged out', 'info');
        });
        on('editAccountBtn', 'click', function(){
            if (!CURRENT_USER) return;
            if ($('editAccountName')) $('editAccountName').value = CURRENT_USER.name || '';
            if ($('editAccountPhone')) $('editAccountPhone').value = CURRENT_USER.phone || '';
            openModal('editAccountModal');
        });
        on('saveEditAccountBtn', 'click', async function(){
            if (!CURRENT_USER) return;
            var upd = {
                name: ($('editAccountName')||{}).value || '',
                phone: ($('editAccountPhone')||{}).value || '',
                address: ($('editAccountAddress')||{}).value || ''
            };
            try {
                await supabase.from('users').update(upd).eq('id', CURRENT_USER.id);
                Object.assign(CURRENT_USER, upd);
                try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (e) {}
                refreshAuth(); closeModal('editAccountModal');
                showToast('✅ Updated', 'success');
            } catch (e) { showToast('Update failed', 'error'); }
        });

        /* Emoji picker */
        var EMOJIS = ['👤','😀','😎','🤩','🧑','👨','👩','🧔','👨‍💼','👩‍💼','🧑‍💻','🐵','🐶','🦁','🐯','🐼','🦊','🐻','🐨','🐸'];
        function openEmoji() {
            var g = $('emojiGrid');
            if (g) {
                g.innerHTML = EMOJIS.map(function(e){ return '<button type="button" class="emoji-option" data-e="'+e+'">'+e+'</button>'; }).join('');
                qsa('.emoji-option', g).forEach(function(b){
                    b.addEventListener('click', function(){
                        var e = b.dataset.e;
                        if ($('userAvatarEmoji')) $('userAvatarEmoji').textContent = e;
                        if ($('profileAvatarEmoji')) $('profileAvatarEmoji').textContent = e;
                        if (CURRENT_USER) { CURRENT_USER.avatar_emoji = e; try { localStorage.setItem('afripay_user', JSON.stringify(CURRENT_USER)); } catch (er) {} }
                        closeModal('emojiPickerModal'); showToast('Avatar updated', 'success');
                    });
                });
            }
            openModal('emojiPickerModal');
        }
        on('userAvatarContainer', 'click', openEmoji);
        on('profileAvatarLarge', 'click', openEmoji);

        /* Map */
        on('mapButton', 'click', function(){
            var q = encodeURIComponent(($('profileCity')||{}).textContent || 'Sierra Leone');
            if ($('mapIframe')) $('mapIframe').src = 'https://www.google.com/maps?q=' + q + '&output=embed';
            openModal('mapModal');
        });

        /* Amount */
        on('amountInput', 'input', recalc);
        recalc();

        /* TX ID */
        on('generateTxBtn', 'click', function(){ if ($('transactionId')) $('transactionId').value = genTxId(); showToast('TX ID generated', 'success', 1500); });
        on('copyTxBtn', 'click', function(){
            var v = ($('transactionId')||{}).value; if (!v) return showToast('Nothing to copy', 'warn');
            navigator.clipboard.writeText(v).then(function(){ showToast('Copied', 'success', 1500); }).catch(function(){ showToast('Copy failed', 'error'); });
        });

        /* Mode buttons */
        var isIntl = false;
        on('intlToggleBtn', 'click', function(){
            isIntl = !isIntl;
            if ($('intlToggleBtn')) $('intlToggleBtn').style.background = isIntl ? '#2c7da0' : '';
            if ($('countryWrapper')) $('countryWrapper').style.display = isIntl ? 'block' : 'none';
            showToast(isIntl ? 'Intl mode' : 'Local mode', 'info', 1500);
        });
        on('addClientBtnHeader', 'click', function(){ openModal('addClientModal'); });
        on('localAgentBtn', 'click', function(){
            var list = $('mbFourAgentList');
            if (list) {
                if (!AGENTS_CACHE.length) list.innerHTML = '<div style="padding:10px;font-size:.8rem;color:#7f8c8d;">No agents</div>';
                else list.innerHTML = AGENTS_CACHE.map(function(a){
                    return '<div class="agent-dropdown-item" data-aid="'+esc(a.id)+'" style="background:#f8fafc;color:#1e3b4a;margin-bottom:6px;border-radius:8px;padding:10px;"><div class="agent-logo-fallback" style="background:#2c7da0;color:#fff;">'+esc((a.business_name||'AG').substring(0,2).toUpperCase())+'</div><div class="agent-info"><div class="agent-name" style="color:#1e3b4a;font-weight:700;">'+esc(a.business_name||a.owner_name||'Agent')+'</div></div></div>';
                }).join('');
                qsa('.agent-dropdown-item', list).forEach(function(it){
                    it.addEventListener('click', function(){
                        var a = AGENTS_CACHE.find(function(x){ return String(x.id) === it.dataset.aid; });
                        if (a) { selectAgent(a); closeModal('mbFourAgentPicker'); }
                    });
                });
            }
            openModal('mbFourAgentPicker');
        });

        /* Add Client */
        on('saveClientBtn', 'click', async function(){
            var name = ($('newClientName')||{}).value, phone = ($('newClientPhone')||{}).value;
            if (!name || !phone) return showToast('Name + phone required', 'warn');
            try {
                await supabase.from('clients').insert({name:name,phone:phone,address:(($('newClientAddress')||{}).value||''),city:(($('newClientCitySelect')||{}).value||''),country:(($('newClientCountrySelect')||{}).value||''),agent_id:QuickPayCtx.localAgentId||null,created_at:new Date().toISOString()});
                closeModal('addClientModal'); showToast('✅ Client saved', 'success');
                if ($('clientName')) $('clientName').value = name;
                if ($('clientPhone')) $('clientPhone').value = phone;
                if ($('clientSectionTitle')) $('clientSectionTitle').style.display = 'block';
                if ($('clientFieldsRow')) $('clientFieldsRow').style.display = 'flex';
            } catch (e) { showToast('Save failed', 'error'); }
        });

        /* Local agent panel */
        on('localAgentClearBtn', 'click', clearProduct);
        on('localAgentWhatsAppBtn', 'click', function(){ if (QuickPayCtx.localAgentPhone) window.open('https://wa.me/' + QuickPayCtx.localAgentPhone.replace(/\D/g,''), '_blank'); });
        on('localAgentSmsBtn', 'click', function(){ if (QuickPayCtx.localAgentPhone) window.open('sms:' + QuickPayCtx.localAgentPhone, '_blank'); });

        /* Inline converter */
        ['inlineConvFrom','inlineConvTo','inlineConvAmount'].forEach(function(id){ on(id, 'input', convertInline); });
        convertInline();

        /* Main form submit */
        var mf = $('mainForm');
        if (mf) mf.addEventListener('submit', async function(e){
            e.preventDefault();
            if (QuickPayCtx.localAgentId && $('agentNameSelect')) $('agentNameSelect').value = QuickPayCtx.localAgentId;
            var payload = {
                sender_name: ($('senderName')||{}).value || '',
                sender_phone: ($('senderPhone')||{}).value || '',
                sender_address: ($('senderAddress')||{}).value || '',
                sender_city: ($('senderCitySelect')||{}).value || ($('senderCityOther')||{}).value || '',
                amount: parseFloat(($('amountInput')||{}).value || 0) || 0,
                agent_name: ($('agentName')||{}).value || '',
                agent_phone: ($('agentPhone')||{}).value || '',
                tx_id: ($('transactionId')||{}).value || '',
                provider_tx_id: ($('providerTxId')||{}).value || '',
                currency: 'SLL', status: 'pending', created_at: new Date().toISOString(),
                user_id: CURRENT_USER ? CURRENT_USER.id : null
            };
            if (!payload.sender_name || !payload.sender_phone || !payload.amount) return showToast('Fill required fields', 'warn', 3000);
            try {
                await supabase.from('transactions').insert(payload);
                showToast('✅ Submitted', 'success', 3000);
                e.target.reset(); clearProduct(); recalc();
            } catch (er) { showToast('Submit failed', 'error'); }
        });

        /* Add Biz */
        on('addBizBtn', 'click', function(){ openModal('addBizModal'); });
        on('submitAddBizBtn', 'click', async function(){
            var name = ($('bizName')||{}).value, contact = ($('bizContact')||{}).value;
            var money = ($('bizMobileMoney')||{}).value, city = ($('bizCitySelect')||{}).value || ($('bizCityOther')||{}).value;
            var country = ($('bizCountrySelect')||{}).value;
            if (!name || !contact || !money || !city || !country) return showToast('Fill required fields', 'warn');
            try {
                await supabase.from('pending_items').insert({
                    type:'business', submitted_by: CURRENT_USER ? CURRENT_USER.name : 'user', country: country, status:'pending', submitted_at:new Date().toISOString(),
                    data: { name:name, contact:contact, mobile_money:money, type:(($('bizType')||{}).value||'Other'), icon:(($('bizIcon')||{}).value||'🏪'), city:city, country:country, address:(($('bizAddress')||{}).value||''), website:(($('bizWebsite')||{}).value||''), goods:[] }
                });
                showToast('✅ Submitted for approval', 'success');
                closeModal('addBizModal');
            } catch (e) { showToast('Submit failed', 'error'); }
        });

        /* Edit Biz auth */
        on('editBizStripBtn', 'click', function(){
            if ($('editBizAuthError')) $('editBizAuthError').textContent = '';
            openModal('editBizAuthModal');
        });
        on('editBizAuthCancelBtn', 'click', function(){ closeModal('editBizAuthModal'); });
        on('editBizAuthConfirmBtn', 'click', async function(){
            var name = ($('editBizAuthName')||{}).value, phone = ($('editBizAuthPhone')||{}).value;
            if (!name || !phone) { if ($('editBizAuthError')) $('editBizAuthError').textContent = 'Fill fields'; return; }
            closeModal('editBizAuthModal'); showToast('Unlocked', 'success');
        });

        /* Chat */
        on('chatToggleBtn', 'click', function(){
            if ($('chatWindow')) $('chatWindow').classList.add('open');
            if ($('chatBackdrop')) $('chatBackdrop').style.display = 'block';
            loadChat();
        });
        on('chatCloseBtn', 'click', function(){
            if ($('chatWindow')) $('chatWindow').classList.remove('open');
            if ($('chatBackdrop')) $('chatBackdrop').style.display = 'none';
        });
        on('chatBackdrop', 'click', function(){
            if ($('chatWindow')) $('chatWindow').classList.remove('open');
            if ($('chatBackdrop')) $('chatBackdrop').style.display = 'none';
        });
        on('chatSendBtn', 'click', sendChat);
        on('chatInput', 'keydown', function(e){ if (e.key === 'Enter') { e.preventDefault(); sendChat(); } });
        on('chatGroupsBtn', 'click', function(e){ e.stopPropagation(); $('chatGroupsMenu').classList.toggle('open'); });
        document.addEventListener('click', function(e){
            var m = $('chatGroupsMenu');
            if (m && !m.contains(e.target) && e.target !== $('chatGroupsBtn')) m.classList.remove('open');
        });
        qsa('#chatGroupsMenu button').forEach(function(b){
            b.addEventListener('click', function(){
                if ($('chatContact')) $('chatContact').textContent = b.textContent.trim();
                $('chatGroupsMenu').classList.remove('open');
            });
        });

        /* Agent registration */
        on('submitAgentRegistrationBtn', 'click', async function(){
            var payload = {
                business_name: ($('agentBusinessName')||{}).value || '',
                owner_name: ($('agentOwnerName')||{}).value || '',
                mobile_money: ($('agentMobileMoney')||{}).value || '',
                city: ($('agentCityInput')||{}).value || '',
                approved: false, is_active: true, status: 'pending',
                created_at: new Date().toISOString()
            };
            if (!payload.business_name || !payload.owner_name || !payload.mobile_money) return showToast('Fill required fields', 'warn');
            try {
                await supabase.from('agents').insert(payload);
                closeModal('agentRegistrationModal');
                showToast('✅ Agent registered — pending approval', 'success', 4000);
                loadAgents();
            } catch (e) { showToast('Register failed', 'error'); }
        });

        /* Global modal close */
        document.addEventListener('click', function(e){
            if (e.target.classList && e.target.classList.contains('modal')) e.target.classList.remove('open');
            if (e.target.classList && e.target.classList.contains('close-modal')) {
                var m = e.target.closest('.modal'); if (m) m.classList.remove('open');
            }
        });

        /* Language */
        on('langSelect', 'change', function(e){
            if ($('langIcon')) $('langIcon').textContent = ({en:'🌐',fr:'🇫🇷',ar:'🇸🇦',es:'🇪🇸'})[e.target.value] || '🌐';
            showToast('Language: ' + e.target.value.toUpperCase(), 'info', 1500);
        });

        loadAgents();
        loadBiz();

        try {
            supabase.channel('biz_live').on('postgres_changes', {event:'*',schema:'public',table:'businesses'}, function(){ loadBiz(); }).subscribe();
        } catch (e) {}

        setBoot('✅ App ready — try clicking Login', 'ok');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wire);
    } else {
        wire();
    }
})();
