import {analyzeMessage, analyzeUrl, analyzeReceipt} from './analysis.mjs';

const el = id => document.getElementById(id);
const modes = [...document.querySelectorAll('[data-mode]')];
const form = el('scanner');
const input = el('input');
const image = el('image');
let mode = 'message';
let lang = 'en';
let latest;
let previewUrl;
function previewReceipt(file) {
  const img = el('preview');
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = file ? URL.createObjectURL(file) : null;
  img.hidden = !file;
  if (file) img.src = previewUrl; else img.removeAttribute('src');
}
let workerPromise;
let history = [];
try {
  const saved = JSON.parse(localStorage.getItem('scamlens-history-v1') ?? '[]');
  if (Array.isArray(saved)) history = saved.filter(item => item?.at && item?.mode && item?.level).slice(0, 12);
} catch {
  // Screening remains available with history kept in memory.
}

const labels = {
  en: {
    local:'On-device screening', headline:'Look closer.', intro:'Screen a message, link or payment screenshot for signs of a scam.',
    finding:'Risk assessment', placeholder:'Run a check to see the warning signs and what to do next.',
    limits:'For awareness. Check payment in your own bank or UPI app before handing anything over.',
    history:'Recent checks', clear:'Clear history', privacy:'History saves only the type, risk level and time on this device.',
    empty:'No checks yet.', run:'Scan message', example:'Try a sample', busy:'Reading the image on this device…',
    invalid:'Enter an HTTP or HTTPS link with a hostname.', fileError:'Choose a PNG, JPEG or WebP image under 8 MB.',
    ocrError:'Image recognition could not load. Check your connection and retry.',
    next:'Verify through an official app or contact you already trust.',
    modes:{message:'Message',url:'Link',receipt:'Screenshot'},
    inputs:{message:'Paste a message',url:'Paste a link',receipt:'Choose a payment screenshot'},
    risks:{low:'Low',medium:'Medium',high:'High',uncertain:'Uncertain'},
  },
  ta: {
    local:'சாதனத்திலேயே சோதனை', headline:'செயல்படும் முன் சரிபார்க்கவும்.', intro:'எதிர்பாராத செய்தி, இணைப்பு அல்லது பணப்பரிவர்த்தனைப் படத்தைச் சரிபார்க்கவும்.',
    finding:'அபாய மதிப்பீடு', placeholder:'எச்சரிக்கைகளையும் அடுத்த படியையும் காண சோதிக்கவும்.',
    limits:'விழிப்புணர்வுக்காக மட்டும். பொருளைக் கொடுக்கும் முன் உங்கள் வங்கி அல்லது UPI செயலியில் பணம் வந்ததா எனச் சரிபார்க்கவும்.',
    history:'சமீபத்திய சோதனைகள்', clear:'வரலாற்றை அழி', privacy:'வகை, அபாய நிலை, நேரம் மட்டுமே இச்சாதனத்தில் சேமிக்கப்படும்.',
    empty:'இதுவரை சோதனைகள் இல்லை.', run:'அபாயத்தைச் சோதி', example:'மாதிரியை முயற்சி செய்', busy:'இந்தச் சாதனத்தில் படத்தைப் படிக்கிறது…',
    invalid:'சரியான HTTP அல்லது HTTPS இணைப்பை உள்ளிடவும்.', fileError:'8 MB க்குக் குறைவான PNG, JPEG அல்லது WebP படத்தைத் தேர்ந்தெடுக்கவும்.',
    ocrError:'படத்தைப் படிக்க முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.',
    next:'உங்களுக்குத் தெரிந்த அதிகாரப்பூர்வ செயலி அல்லது தொடர்பு மூலம் சரிபார்க்கவும்.',
    modes:{message:'செய்தி',url:'இணைப்பு',receipt:'படம்'},
    inputs:{message:'செய்தியை ஒட்டவும்',url:'இணைப்பை ஒட்டவும்',receipt:'பணப்பரிவர்த்தனைப் படத்தைத் தேர்ந்தெடுக்கவும்'},
    risks:{low:'குறைவு',medium:'நடுத்தரம்',high:'அதிகம்',uncertain:'உறுதியற்றது'},
  },
};
const tamilReasons = {
  'Asks you to disclose a private code or password':'ரகசியக் குறியீடு அல்லது கடவுச்சொல்லைப் பகிருமாறு கேட்கிறது.',
  'Asks for money before releasing a benefit':'பலனை வழங்கும் முன் பணம் கேட்கிறது.',
  'Wording resembles unsolicited messages in the training examples':'பயிற்சி எடுத்துக்காட்டுகளில் உள்ள தேவையற்ற செய்திகளைப் போன்ற சொற்கள் உள்ளன.',
  'Mentions a credential or verification code':'ரகசியத் தகவல் அல்லது சரிபார்ப்புக் குறியீடு குறிப்பிடப்பட்டுள்ளது.',
  'Uses urgency or account-blocking language':'அவசரப்படுத்துகிறது அல்லது கணக்கு முடக்கப்படும் என்கிறது.',
  'Mentions a reward, refund, fee or deposit':'பரிசு, பணத்திருப்பம் அல்லது கட்டணம் குறிப்பிடப்பட்டுள்ளது.',
  'Contains a link with multiple or significant warning signals':'இணைப்பில் முக்கிய எச்சரிக்கை அறிகுறிகள் உள்ளன.',
  'Too little recognizable text to assess':'மதிப்பிடப் போதுமான தெளிவான உரை இல்லை.',
  'Few recognizable warning phrases':'சில எச்சரிக்கைச் சொற்கள் மட்டுமே கண்டறியப்பட்டன.',
  'Uses unencrypted HTTP':'மறையாக்கமற்ற HTTP பயன்படுத்தப்படுகிறது.',
  'Includes credentials in the URL':'இணைப்பிலேயே உள்நுழைவுத் தகவல் உள்ளது.',
  'Uses a numeric address':'எண் முகவரி பயன்படுத்தப்படுகிறது.',
  'Uses an encoded hostname':'குறியாக்கப்பட்ட தளப்பெயர் பயன்படுத்தப்படுகிறது.',
  'Shortener hides the destination':'சுருக்கப்பட்ட இணைப்பு இலக்கை மறைக்கிறது.',
  'Has several nested hostname parts':'தளப்பெயரில் பல துணைப் பகுதிகள் உள்ளன.',
  'Path mentions a sensitive action':'முக்கியமான செயலை இணைப்புப் பாதை குறிப்பிடுகிறது.',
  'No structural warning signals found; the destination was not checked':'வடிவத்தில் எச்சரிக்கை இல்லை. இலக்குத் தளம் சோதிக்கப்படவில்லை.',
  'Image text could not be read reliably':'படத்திலுள்ள உரையை நம்பகமாகப் படிக்க முடியவில்லை.',
  'The visible status suggests the transfer is incomplete or unsuccessful':'பரிவர்த்தனை முடிவடையவில்லை அல்லது தோல்வியடைந்ததாகப் படம் காட்டுகிறது.',
  'The image asks for an additional payment or credential':'கூடுதல் கட்டணம் அல்லது ரகசியத் தகவலைப் படம் கேட்கிறது.',
  'The screenshot alone cannot establish that the money arrived':'படத்தை மட்டும் வைத்து பணம் வந்ததை உறுதிப்படுத்த முடியாது.',
};

function renderResult() {
  const box = el('result');
  box.replaceChildren();
  document.querySelector('.finding').dataset.risk = latest?.level ?? 'idle';
  if (!latest) {
    box.textContent = labels[lang].placeholder;
    return;
  }
  const badge = document.createElement('strong');
  badge.className = 'badge';
  badge.dataset.level = latest.level;
  badge.textContent = labels[lang].risks[latest.level];
  const list = document.createElement('ul');
  for (const reason of latest.reasons) {
    const item = document.createElement('li');
    item.textContent = lang === 'ta' ? tamilReasons[reason] ?? reason : reason;
    list.append(item);
  }
  const next = document.createElement('p');
  next.textContent = labels[lang].next;
  box.append(badge, list, next);
}

function renderHistory() {
  const list = el('history');
  list.replaceChildren();
  if (!history.length) list.append(Object.assign(document.createElement('li'), {textContent:labels[lang].empty}));
  for (const item of history) {
    const time = new Date(item.at).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN');
    const textContent = [labels[lang].modes[item.mode], labels[lang].risks[item.level], time].join(' · ');
    list.append(Object.assign(document.createElement('li'), {textContent}));
  }
  el('clear').disabled = !history.length;
}

function persist() {
  try { localStorage.setItem('scamlens-history-v1', JSON.stringify(history)); } catch { /* Optional persistence */ }
  renderHistory();
}

function renderLabels() {
  const copy = labels[lang];
  document.documentElement.lang = lang;
  for (const id of ['local','headline','intro','finding','limits','clear','privacy','run','example']) el(id).textContent = copy[id];
  el('history-title').textContent = copy.history;
  el('input-label').textContent = copy.inputs[mode];
  el('nav-scan').textContent = lang === 'en' ? 'Scanner' : 'சோதனை';
  el('nav-history').textContent = lang === 'en' ? 'History' : 'வரலாறு';
  el('run').textContent = lang === 'en' ? {message:'Scan message',url:'Inspect link',receipt:'Read screenshot'}[mode] : copy.run;
  input.placeholder = mode === 'url' ? 'https://example.org/…' : lang === 'en' ? 'Paste the SMS or chat message here…' : 'SMS அல்லது உரையாடல் செய்தியை இங்கே ஒட்டவும்…';
  el('limits').textContent = mode === 'receipt' ? copy.limits : lang === 'en' ? 'A scan can miss a scam. Verify sensitive requests through a contact you already trust.' : 'சோதனையில் மோசடி தவறவிடப்படலாம். முக்கியக் கோரிக்கைகளை நம்பகமான தொடர்பு மூலம் சரிபார்க்கவும்.';
  el('language').textContent = lang === 'en' ? 'தமிழ்' : 'English';
  el('language').lang = lang === 'en' ? 'ta' : 'en';
  for (const button of modes) button.textContent = copy.modes[button.dataset.mode];
  renderHistory();
  renderResult();
}

function setMode(next) {
  mode = next;
  previewReceipt(null);
  const receipt = mode === 'receipt';
  input.value = '';
  image.value = '';
  input.hidden = receipt;
  input.required = !receipt;
  image.hidden = !receipt;
  image.required = receipt;
  el('input-label').htmlFor = receipt ? 'image' : 'input';
  for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  el('status').textContent = '';
  latest = null;
  renderLabels();
}

async function recognizeReceipt(file) {
  if (!workerPromise) {
    workerPromise = import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js')
      .then(({default: engine}) => engine.createWorker(['eng', 'tam']))
      .catch(error => { workerPromise = null; throw error; });
  }
  const worker = await workerPromise;
  const {data} = await worker.recognize(file);
  return analyzeReceipt(data.text, data.confidence);
}

async function runCheck(file) {
  const copy = labels[lang];
  const currentMode = mode;
  el('status').textContent = '';
  for (const control of [...modes, el('run'), el('example'), el('language')]) control.disabled = true;
  try {
    if (currentMode === 'receipt') {
      const chosen = file ?? image.files[0];
      if (!chosen || !/^image\/(png|jpeg|webp)$/.test(chosen.type) || chosen.size > 8 * 1024 * 1024) {
        el('status').textContent = copy.fileError;
        return;
      }
      previewReceipt(chosen);
      el('status').textContent = copy.busy;
      latest = await recognizeReceipt(chosen);
    } else {
      latest = (currentMode === 'message' ? analyzeMessage : analyzeUrl)(input.value);
    }
    el('status').textContent = '';
    history = [{mode:currentMode, level:latest.level, at:new Date().toISOString()}, ...history].slice(0, 12);
    renderResult();
    persist();
    if (matchMedia('(max-width:740px)').matches) document.querySelector('.finding').scrollIntoView({block:'nearest'});
  } catch {
    latest = null;
    renderResult();
    el('status').textContent = currentMode === 'receipt' ? copy.ocrError : copy.invalid;
  } finally {
    for (const control of [...modes, el('run'), el('example'), el('language')]) control.disabled = false;
  }
}

function sampleReceipt() {
  const canvas = document.createElement('canvas');
  canvas.width = 820;
  canvas.height = 330;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#151515';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('DEMO RECEIPT', 35, 70);
  ctx.font = '34px sans-serif';
  ctx.fillText('Status: Payment pending', 35, 145);
  ctx.fillText('Amount: INR 450', 35, 215);
  ctx.fillText('Synthetic sample', 35, 285);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

for (const button of modes) button.addEventListener('click', () => setMode(button.dataset.mode));
el('language').addEventListener('click', () => { lang = lang === 'en' ? 'ta' : 'en'; renderLabels(); });
el('clear').addEventListener('click', () => { history = []; persist(); });
for (const control of [input, image]) control.addEventListener('input', () => {
  latest = null;
  el('status').textContent = '';
  if (control === image) previewReceipt(null);
  renderResult();
});
form.addEventListener('submit', event => { event.preventDefault(); void runCheck(); });
el('example').addEventListener('click', async () => {
  if (mode === 'receipt') { await runCheck(await sampleReceipt()); return; }
  input.value = mode === 'url' ? 'http://parcel.example/claim/refund'
    : lang === 'ta' ? 'அவசரம்! உங்கள் வங்கி கணக்கு முடக்கப்படும். உங்கள் OTP எண்ணை உடனே அனுப்புங்கள்.'
      : 'Urgent: Your bank account will be blocked. Send your OTP immediately to verify your account.';
  await runCheck();
});
renderLabels();
