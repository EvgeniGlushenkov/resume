const form = document.querySelector('#card-form');
const result = document.querySelector('#result');
const qr = document.querySelector('#qr');
const status = document.querySelector('#status');
let fileUrl;
let file;

function escapeValue(value) {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, character => '\\' + character).trim();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const first = data.first.trim();
  const last = data.last.trim();
  if (!first || !last) return;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeValue(last)};${escapeValue(first)};;;`, `FN:${escapeValue(first + ' ' + last)}`];
  for (const [field, key] of [['company', 'ORG'], ['role', 'TITLE'], ['phone', 'TEL;TYPE=CELL'], ['email', 'EMAIL'], ['site', 'URL']]) {
    if (data[field].trim()) lines.push(`${key}:${escapeValue(data[field])}`);
  }
  lines.push('END:VCARD');
  const vcard = lines.join('\r\n') + '\r\n';
  file = new File([vcard], 'contact.vcf', { type: 'text/vcard' });
  if (fileUrl) URL.revokeObjectURL(fileUrl);
  fileUrl = URL.createObjectURL(file);
  document.querySelector('#download').href = fileUrl;
  document.querySelector('#card-name').textContent = first + ' ' + last;
  document.querySelector('#card-role').textContent = data.role;
  document.querySelector('#card-company').textContent = data.company;
  const details = document.querySelector('#card-details');
  details.replaceChildren();
  for (const field of ['phone', 'email', 'site']) {
    if (data[field].trim()) {
      const line = document.createElement('div');
      line.textContent = data[field].trim();
      details.append(line);
    }
  }
  qr.replaceChildren();
  status.textContent = '';
  try {
    new QRCode(qr, { text: vcard, width: 216, height: 216, correctLevel: QRCode.CorrectLevel.L });
  } catch {
    qr.textContent = 'Для этого объёма данных QR-код слишком велик. Сократите текст полей или отправьте файл контакта.';
  }
  result.hidden = false;
  result.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.querySelector('#share').addEventListener('click', async () => {
  if (!file) return;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Визитка' }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  document.querySelector('#download').click();
  status.textContent = 'Файл визитки скачан. Отправьте его адресату в мессенджере или по почте.';
});

document.querySelector('#save-qr').addEventListener('click', () => {
  const canvas = qr.querySelector('canvas');
  if (!canvas) { status.textContent = 'Сначала создайте QR-код.'; return; }
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'contact-qr.png';
  link.click();
});
