/* BASD Enterprises V2 — shared behaviour: navigation, two-step lead forms, CRM submission.
   CONFIGURATION POINTS (set on the production host, never put private API keys here):
   - BASD_CONFIG.leadEndpoints: one GoHighLevel inbound-webhook URL per form type
     (construction, consulting, multifamily, diy), in Brett's CRM "P&B Holdings Ventures".
     Empty = staging: forms validate but nothing is sent, and the visitor is told so.
   - BASD_CONFIG.consultCalendarUrl / siteVisitCalendarUrl: GoHighLevel booking widget URLs. */
window.BASD_CONFIG = Object.assign({leadEndpoints: {construction: 'https://services.leadconnectorhq.com/hooks/vipP8BH86xezb6O8tbJS/webhook-trigger/10408cdb-2e7a-5d86-b854-508a05b9e756', consulting: 'https://services.leadconnectorhq.com/hooks/vipP8BH86xezb6O8tbJS/webhook-trigger/6d9a72a7-944d-52b3-9543-52b06318a63c', multifamily: 'https://services.leadconnectorhq.com/hooks/vipP8BH86xezb6O8tbJS/webhook-trigger/26235fe4-7d34-53ca-9cbc-2fa8a3a457ea', diy: 'https://services.leadconnectorhq.com/hooks/vipP8BH86xezb6O8tbJS/webhook-trigger/0293fe06-33bf-5da1-91e4-937c604c4634'}, consultCalendarUrl: '', siteVisitCalendarUrl: '', phone: '724-269-2342', tel: '+17242692342'}, window.BASD_CONFIG || {});
{
  const nav = document.querySelector('.nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('solid', scrollY > 30);
    addEventListener('scroll', onScroll, {passive: true}); onScroll();
    const menu = nav.querySelector('.menu');
    menu && menu.addEventListener('click', () => { const o = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', o); menu.textContent = o ? '✕' : '☰'; });
    nav.querySelectorAll('.links a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); menu && (menu.setAttribute('aria-expanded', false), menu.textContent = '☰'); }));
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) menu.click(); });
  }

  // ---------- two-step lead form ----------
  document.querySelectorAll('form[data-lead]').forEach(form => {
    const s1 = form.querySelector('[data-step="1"]'), s2 = form.querySelector('[data-step="2"]');
    const ind = form.querySelectorAll('.steps-ind span');
    const status = form.querySelector('.status');
    const fixedType = form.dataset.lead !== 'any' ? form.dataset.lead : null;
    const typeOf = () => fixedType || (form.querySelector('input[name="category"]:checked') || {}).value || '';
    const show = el => { status.hidden = false; status.className = 'status ' + (el.cls || ''); status.textContent = el.msg; status.focus(); };
    const setErr = (f, msg) => {
      const e = f.closest('label')?.querySelector('.err') || f.closest('.chooser')?.parentElement.querySelector('.err');
      f.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (e) e.textContent = msg || '';
    };
    const check = scope => {
      let first = null;
      scope.querySelectorAll('[required]').forEach(f => {
        if (f.closest('[hidden]')) return;
        let msg = '';
        if (f.type === 'radio') { if (!scope.querySelector(`input[name="${f.name}"]:checked`)) msg = 'Please choose one.'; }
        else if (f.type === 'checkbox') { if (!f.checked) msg = 'Please confirm to continue.'; }
        else if (!f.value.trim()) msg = 'This field is required.';
        else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value)) msg = 'Enter a valid email address.';
        else if (f.type === 'tel' && f.value.replace(/\D/g, '').length < 10) msg = 'Enter a 10-digit phone number.';
        setErr(f, msg); if (msg && !first) first = f;
      });
      if (first) first.focus();
      return !first;
    };
    form.querySelectorAll('input,select,textarea').forEach(f => f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && setErr(f, '')));
    const toStep = n => {
      s1.hidden = n !== 1; s2.hidden = n !== 2; status.hidden = true;
      ind.forEach((s, i) => s.classList.toggle('on', i < n));
      if (n === 2) {
        const t = typeOf();
        s2.querySelectorAll('[data-for]').forEach(g => { g.hidden = !g.dataset.for.split(' ').includes(t); });
        const sub = s2.querySelector('[data-submit]'); if (sub) sub.firstChild.textContent = t === 'consulting' ? 'Request a Consultation ' : t === 'multifamily' ? 'Request a Proposal ' : 'Request an Estimate ';
        (s2.querySelector('[data-for]:not([hidden]) input, [data-for]:not([hidden]) select, [data-for]:not([hidden]) textarea') || s2).focus();
      } else s1.querySelector('input').focus();
    };
    form.querySelector('[data-next]').addEventListener('click', () => { if (check(s1)) toStep(2); });
    form.querySelector('[data-back]').addEventListener('click', () => toStep(1));
    form.querySelectorAll('input[type=file]').forEach(fi => fi.addEventListener('change', () => {
      const out = fi.parentElement.querySelector('.files');
      if (out) out.textContent = [...fi.files].map(f => `${f.name} (${Math.round(f.size / 1024)} KB)`).join(', ');
    }));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!check(s2)) return;
      const isDiy = /diy-project-rescue/.test(location.pathname);
      const data = {category: isDiy ? 'diy' : typeOf(), page: location.pathname, submittedAt: new Date().toString()};
      new FormData(form).forEach((v, k) => { if (!(v instanceof File)) data[k] = v; });
      data.sms_customer_care = data.sms_customer_care === 'yes' ? 'yes' : 'no';
      data.sms_marketing = data.sms_marketing === 'yes' ? 'yes' : 'no';
      const svc = {svc_paint: 'Painting', svc_floor: 'Flooring', svc_drywall: 'Drywall', svc_kb: 'Kitchen and bath', svc_fixtures: 'Fixtures', svc_punch: 'Punch lists'};
      data.services = Object.keys(svc).filter(k => data[k]).map(k => svc[k]).join(', ');
      data.file_names = data.file_names || 'No';
      const eps = window.BASD_CONFIG.leadEndpoints || {};
      const ep = eps[data.category] || eps.construction;
      if (!ep) {
        show({cls: 'bad', msg: `Not sent. This is a staging copy that isn't connected to BASD's CRM yet, so your request was not submitted. Please call ${window.BASD_CONFIG.phone} or email info@basd-inc.com.`});
        return;
      }
      const btn = form.querySelector('[data-submit]');
      form.classList.add('busy'); btn.disabled = true;
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
        const res = await fetch(ep, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data), signal: ctl.signal});
        clearTimeout(tm);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        form.querySelectorAll('.fstep').forEach(s => s.hidden = true);
        show({cls: 'good', msg: data.category === 'consulting' ? 'Thank you. Your request was received. We\'ll email you to confirm the format, length and fee before anything is scheduled.' : 'Thank you. Your request was received, and a member of the BASD team will follow up with you directly.'});
      } catch (err) {
        show({cls: 'bad', msg: `Sorry, your request didn't go through. Please try again, or call ${window.BASD_CONFIG.phone}.`});
      } finally { form.classList.remove('busy'); btn.disabled = false; }
    });
  });

  // preselect project type from links like data-cat="multifamily"
  document.querySelectorAll('[data-cat]').forEach(a => a.addEventListener('click', () => {
    const r = document.querySelector(`form[data-lead="any"] input[name="category"][value="${a.dataset.cat}"]`); if (r) r.checked = true;
  }));

  // booking embeds
  document.querySelectorAll('[data-calendar]').forEach(box => {
    const url = window.BASD_CONFIG[box.dataset.calendar];
    if (url) box.innerHTML = `<iframe src="${encodeURI(url)}" title="Book a time" style="width:100%;min-height:680px;border:0" loading="lazy"></iframe>`;
  });
}
