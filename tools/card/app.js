const form = document.querySelector('#card-form');
const result = document.querySelector('#result');
const qr = document.querySelector('#qr');
const status = document.querySelector('#status');
let fileUrl;
let file;
let nfcCard;
let preparedPhoto;
const card = document.querySelector('.card');
document.querySelector('#print-card').addEventListener('click', () => window.print());
document.querySelectorAll('[data-design]').forEach(button => {
  if (button === card) return;
  button.addEventListener('click', () => {
    card.dataset.design = button.dataset.design;
    document.querySelectorAll('.design-options button').forEach(option => {
      const selected = option === button;
      option.classList.toggle('selected', selected);
      option.setAttribute('aria-pressed', String(selected));
    });
  });
});
const photoInput = form.elements.photo;
const photoPreview = document.querySelector('#photo-preview');
const photoError = document.querySelector('#photo-error');

function parseContact(source) {
  const unfolded = source.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
  const match = /^BEGIN:VCARD[ \t]*\n([\s\S]*?)^END:VCARD[ \t]*$/im.exec(unfolded);
  if (!match) throw new Error('Invalid vCard');
  const fields = new Map();
  for (const line of match[1].split('\n')) {
    const colon = line.indexOf(':');
    if (colon < 1) continue;
    const header = line.slice(0, colon);
    const key = header.split(';')[0].split('.').pop().toUpperCase();
    const raw = line.slice(colon + 1).trim();
    if (!raw) continue;
    const rank = /[;,=]PREF(?:=1)?(?:[,;]|$)/i.test(header) ? 2 :
      /[;,=]CELL(?:[,;]|$)/i.test(header) ? 1 : 0;
    if (!fields.has(key) || rank > fields.get(key).rank) fields.set(key, { raw, rank });
  }
  const get = key => fields.get(key)?.raw || '';
  const decode = value => value.replace(/\\([nN,;\\])/g, (_, c) => /[nN]/.test(c) ? ' ' : c).trim();
  const parts = key => (get(key).match(/(?:\\.|[^;\\])*(?:;|$)/g) || [])
    .map(part => decode(part.replace(/;$/, '')));
  let [last, first] = parts('N');
  if (!last && !first) {
    const words = decode(get('FN')).split(/\s+/);
    first = words.shift();
    last = words.join(' ');
  }
  const values = {
    first: first || '', last: last || '', company: parts('ORG').filter(Boolean).join(' · '),
    role: decode(get('TITLE') || get('ROLE')),
    phone: decode(get('TEL')).replace(/^tel:/i, ''),
    email: decode(get('EMAIL')).replace(/^mailto:/i, ''),
    site: decode(get('URL'))
  };
  if (!Object.values(values).some(Boolean) && !get('PHOTO')) throw new Error('Empty vCard');
  return { values, photo: get('PHOTO'), multiple: /^BEGIN:VCARD/im.test(unfolded.slice(match.index + match[0].length)) };
}

async function importPortrait(value) {
  // Only embedded images. Never request remote URLs found in a contact.
  const data = value.replace(/^data:image\/[\w.+-]+;base64,/i, '').replace(/\s/g, '');
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const type = bytes[0] === 255 && bytes[1] === 216 ? 'image/jpeg' :
    bytes[0] === 137 && bytes[1] === 80 ? 'image/png' :
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP' ? 'image/webp' : '';
  if (!type) throw new Error('Unsupported portrait');
  return preparePhoto(new Blob([bytes], { type }));
}

const importInput = document.querySelector('#import-vcf');
const importMessage = document.querySelector('#import-message');
let photoRevision = 0;
importInput?.addEventListener('change', async () => {
  const source = importInput.files[0];
  if (!source) return;
  if (source.size > 10 * 1024 * 1024) {
    importMessage.textContent = 'Выберите файл .vcf размером до 10 МБ.';
    return;
  }
  form.inert = true;
  importMessage.textContent = 'Читаем контакт…';
  try {
    const { values, photo, multiple } = parseContact(await source.text());
    let portrait = null;
    if (photo) {
      try { portrait = await importPortrait(photo); }
      catch { /* Keep the text and offer manual photo selection. */ }
    }
    photoRevision++;
    for (const [key, value] of Object.entries(values)) form.elements.namedItem(key).value = value;
    photoInput.value = '';
    preparedPhoto = portrait;
    photoPreview.hidden = !portrait;
    if (portrait) photoPreview.src = portrait;
    else photoPreview.removeAttribute('src');
    photoError.textContent = photo && !portrait ? 'Фото не удалось прочитать. Выберите его отдельно.' : '';
    file = null;
    result.hidden = true;
    qr.replaceChildren();
    importMessage.textContent = (multiple ? 'Загружен первый контакт из файла.' : 'Контакт загружен.') +
      (portrait ? ' Фото добавлено.' : '') + ' Проверьте поля и нажмите «Создать визитку».';
  } catch {
    importMessage.textContent = 'Не удалось прочитать контакт. Выберите файл vCard (.vcf).';
  } finally {
    form.inert = false;
    importInput.value = '';
  }
});

photoInput.addEventListener('change', async () => {
  const revision = ++photoRevision;
  preparedPhoto = null;
  photoPreview.hidden = true;
  photoError.textContent = '';
  if (!photoInput.files[0]) return;
  try {
    const next = await preparePhoto(photoInput.files[0]);
    if (revision !== photoRevision) return;
    preparedPhoto = next;
    photoPreview.src = preparedPhoto;
    photoPreview.hidden = false;
  } catch {
    if (revision !== photoRevision) return;
    photoError.textContent = 'Этот формат фото не открылся. Попробуйте JPG или PNG.';
  }
});

async function preparePhoto(photo) {
  if (!photo?.size) return null;
  if (!photo.type.startsWith('image/')) throw new Error('Выберите файл изображения.');
  const sourceUrl = URL.createObjectURL(photo);
  const image = new Image();
  try {
    image.src = sourceUrl;
    await image.decode();
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
  const canvas = document.createElement('canvas');
  const size = 320;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const side = Math.min(image.width, image.height);
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.78);
}

function escapeValue(value) {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, character => '\\' + character).trim();
}

function withPhoto(text, photo) {
  const encoded = photo.split(',')[1];
  const folded = encoded.match(/.{1,72}/g).join('\r\n ');
  return text.replace(/END:VCARD\r\n$/, 'PHOTO;ENCODING=b;TYPE=JPEG:' + folded + '\r\nEND:VCARD\r\n');
}

// Version 40-L holds 2953 bytes. Prefer a smaller code for phone screens.
async function qrPayload(text, photo) {
  if (!photo) return text;
  const image = new Image();
  image.src = photo;
  await image.decode();
  const canvas = document.createElement('canvas');
  const encoder = new TextEncoder();
  let payload;
  for (const size of [64, 48, 40, 32, 24]) {
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(image, 0, 0, size, size);
    payload = withPhoto(text, canvas.toDataURL('image/jpeg', 0.52));
    if (encoder.encode(payload).length <= 2200) break;
  }
  return payload;
}

function renderQr(text) {
  const matrix = QRCode.matrix(text, QRCode.CorrectLevel.L);
  const canvas = document.createElement('canvas');
  const scale = 6;
  // Four clear modules on every side, including in the downloaded PNG.
  canvas.width = canvas.height = (matrix.length + 8) * scale;
  canvas.style.width = Math.min(420, canvas.width) + 'px';
  canvas.style.height = 'auto';
  canvas.style.display = 'block';
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  matrix.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
  }));
  qr.replaceChildren(canvas);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const first = data.first.trim();
  const last = data.last.trim();
  if (!first || !last) return;
  let photo = preparedPhoto;
  if (data.photo?.size && !photo) {
    try { photo = await preparePhoto(data.photo); }
    catch { photoError.textContent = 'Этот формат фото не открылся. Попробуйте JPG или PNG.'; return; }
  }
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeValue(last)};${escapeValue(first)};;;`, `FN:${escapeValue(first + ' ' + last)}`];
  for (const [field, key] of [['company', 'ORG'], ['role', 'TITLE'], ['phone', 'TEL;TYPE=CELL'], ['email', 'EMAIL'], ['site', 'URL']]) {
    if (data[field].trim()) lines.push(`${key}:${escapeValue(data[field])}`);
  }
  lines.push('END:VCARD');
  nfcCard = lines.join('\r\n') + '\r\n';
  const vcard = photo ? withPhoto(nfcCard, photo) : nfcCard;
  file = new File([vcard], 'contact.vcf', { type: 'text/vcard' });
  if (fileUrl) URL.revokeObjectURL(fileUrl);
  fileUrl = URL.createObjectURL(file);
  document.querySelector('#download').href = fileUrl;
  document.querySelector('#card-name').textContent = first + ' ' + last;
  document.querySelector('#card-role').textContent = data.role;
  document.querySelector('#card-company').textContent = data.company;
  const preview = document.querySelector('#card-photo');
  preview.hidden = !photo;
  if (photo) preview.src = photo;
  else preview.removeAttribute('src');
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
  const saveQr = document.querySelector('#save-qr');
  saveQr.disabled = true;
  const currentFile = file;
  try {
    const payload = await qrPayload(nfcCard, photo);
    if (file !== currentFile) return;
    if (new TextEncoder().encode(payload).length > 2953) throw new RangeError('QR capacity');
    renderQr(payload);
    saveQr.disabled = false;
  } catch (error) {
    if (file !== currentFile) return;
    qr.textContent = error instanceof RangeError
      ? 'Данные превышают предел QR-кода (2953 байта). Отправьте файл контакта.'
      : 'Не удалось создать QR-код. Отправьте файл контакта.';
  }
  result.hidden = false;
  result.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.querySelector('#write-nfc').addEventListener('click', async () => {
  if (!nfcCard) return;
  if (!('NDEFReader' in window)) {
    status.textContent = 'Этот браузер не поддерживает запись NFC. Скачайте файл контакта или покажите QR-код.';
    return;
  }
  status.textContent = 'Поднесите NFC-метку к телефону…';
  try {
    const writer = new NDEFReader();
    await writer.write({ records: [{ recordType: 'mime', mediaType: 'text/vcard', data: new TextEncoder().encode(nfcCard) }] });
    status.textContent = 'Контакт записан на NFC-метку. Проверьте чтение метки другим телефоном.';
  } catch (error) {
    status.textContent = error.name === 'NotAllowedError' ? 'Разрешите доступ к NFC и попробуйте ещё раз.' : 'Запись не удалась. Проверьте, что метка поддерживает NDEF и на ней хватает места.';
  }
});

const nfcButton = document.querySelector('#write-nfc');
if (!('NDEFReader' in window)) {
  nfcButton.hidden = true;
  document.querySelector('#nfc-help').textContent = 'Этот браузер не умеет записывать NFC-метки. Скопируйте данные контакта и запишите их через приложение для NFC на телефоне либо отправьте файл .vcf.';
}
document.querySelector('#copy-nfc').addEventListener('click', async () => {
  if (!nfcCard) return;
  try {
    await navigator.clipboard.writeText(nfcCard);
    status.textContent = 'Данные контакта скопированы. Вставьте их как текстовую запись в приложение для записи NFC.';
  } catch {
    status.textContent = 'Не удалось скопировать. Скачайте файл контакта .vcf.';
  }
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
