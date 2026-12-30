/* Shared navigation and contact form. No analytics or third-party scripts. */
document.documentElement.classList.add('js');
const menu = document.querySelector('.menu-toggle');
const navigation = document.getElementById('navigation');
if (menu && navigation) {
  const mobile = window.matchMedia('(max-width: 900px)');
  function closeMenu() {
    menu.setAttribute('aria-expanded', 'false');
    menu.textContent = 'Menü';
    navigation.hidden = mobile.matches;
  }
  menu.hidden = false;
  closeMenu();
  mobile.addEventListener('change', closeMenu);
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? 'Schließen' : 'Menü';
    navigation.hidden = !open;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menu.focus();
    }
  });
}
// Keep shared links to the previous private landing page useful.
if (location.pathname === '/' || location.pathname.endsWith('/index.html')) {
  const privateAnchors = ['kopf-herz-koerper', 'weg', 'landkarte', 'gespraech', 'fuer-wen', 'preis'];
  if (privateAnchors.includes(location.hash.slice(1))) {
    location.replace('standortbestimmung.html' + location.hash);
  }
}
const form = document.getElementById('kontakt-form');
if (form) {
  const api = 'https://kinkerlitzchen.info/kontakt/seiten.php';
  const sources = ['start', 'sparring', 'fuehrung', 'diagnostik', 'ueber-mich', 'kompass', 'standortbestimmung', 'buchung'];
  const wanted = new URLSearchParams(location.search).get('quelle');
  const source = sources.includes(wanted) ? wanted : 'kontakt';
  const button = document.getElementById('f-submit');
  const status = document.getElementById('f-msg');
  const question = document.getElementById('f-frage');
  const answer = form.elements.aufgabe;
  const direct = 'Bitte schreib mir direkt an mike@mindmike.de oder ruf unter 0561 / 43027276 an.';
  let task = null, busy = false, last = '', id = '';
  function message(text, kind) {
    status.textContent = text;
    status.className = 'form-message ' + kind;
  }
  async function request(query, data) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(api + query, {
        method: data ? 'POST' : 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error',
        referrerPolicy: 'no-referrer', signal: controller.signal,
        ...(data ? {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)} : {})
      });
      const json = await response.json();
      if (!response.ok || !json.ok) {
        const error = new Error('request');
        if (response.status >= 400 && response.status < 500) error.hint = json.error;
        throw error;
      }
      return json;
    } finally {
      clearTimeout(timer);
    }
  }
  async function newTask() {
    task = null;
    button.disabled = true;
    answer.value = '';
    question.textContent = 'lädt …';
    try {
      const data = await request('?challenge=1');
      task = data;
      question.textContent = data.a + ' + ' + data.b + ' =';
      button.disabled = false;
    } catch (error) {
      question.textContent = 'nicht verfügbar';
      message(error.hint || 'Das Formular ist gerade nicht verfügbar. ' + direct, 'error');
    }
  }
  async function receipt(ticket) {
    for (let i = 0; i < 15; i++) {
      await new Promise(resolve => setTimeout(resolve, i < 5 ? 1400 : 2300));
      const result = await request('?status=1', {ticket});
      if (result.state !== 'waiting') return result.state;
    }
    return 'waiting';
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !task || form.elements._hp.value) return;
    ['vorname', 'nachname', 'email', 'nachricht'].forEach(name => {
      form.elements[name].value = form.elements[name].value.trim();
    });
    form.elements.telefon.setCustomValidity('');
    if (form.elements.rueckruf.checked && !form.elements.telefon.value.trim()) {
      form.elements.telefon.setCustomValidity('Bitte gib für den Rückruf eine Telefonnummer an.');
    }
    if (!form.reportValidity()) return;
    if (Number(answer.value) !== task.a + task.b) {
      answer.setCustomValidity('Die Summe stimmt noch nicht. Bitte versuche es noch einmal.');
      answer.reportValidity();
      return;
    }
    const value = name => form.elements[name].value.trim();
    const data = {
      source, first: value('vorname'), last: value('nachname'), email: value('email'),
      phone: value('telefon'), company: value('firma'), callback: form.elements.rueckruf.checked,
      message: value('nachricht'), privacy: form.elements.dsgvo.checked
    };
    const current = JSON.stringify(data);
    if (last !== current) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join('');
      last = current;
    }
    busy = true;
    button.disabled = true;
    button.textContent = 'Wird gesendet …';
    form.setAttribute('aria-busy', 'true');
    message('Deine Nachricht wird übermittelt.', '');
    try {
      const {ticket} = await request('', {...data, id, website: '', challenge: task.challenge, answer: Number(answer.value)});
      message('Wir prüfen, ob deine Nachricht angekommen ist …', '');
      if (await receipt(ticket) !== 'stored') throw new Error('state');
      message('Danke! Deine Nachricht ist angekommen. Unsere KI-Assistentin Emma schickt dir gleich eine Eingangsbestätigung per E-Mail. Ich lese deine Nachricht und melde mich persönlich bei dir.', 'success');
      form.reset();
      last = '';
    } catch (error) {
      message(error.hint || 'Die Übermittlung konnte nicht bestätigt werden. Deine Eingaben bleiben erhalten. ' + direct, 'error');
    } finally {
      busy = false;
      button.textContent = 'Nachricht senden ↗';
      form.removeAttribute('aria-busy');
      status.focus();
      await newTask();
    }
  });
  answer.addEventListener('input', () => answer.setCustomValidity(''));
  form.elements.telefon.addEventListener('input', () => form.elements.telefon.setCustomValidity(''));
  form.elements.rueckruf.addEventListener('change', () => form.elements.telefon.setCustomValidity(''));
  newTask();
}
