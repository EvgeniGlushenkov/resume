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

photoInput.addEventListener('change', async () => {
  preparedPhoto = null;
  photoPreview.hidden = true;
  photoError.textContent = '';
  if (!photoInput.files[0]) return;
  try {
    preparedPhoto = await preparePhoto(photoInput.files[0]);
    photoPreview.src = preparedPhoto;
    photoPreview.hidden = false;
  } catch {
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
  if (photo) {
    const encoded = photo.split(',')[1];
    const folded = encoded.match(/.{1,72}/g).join('\r\n ');
    lines.splice(-1, 0, 'PHOTO;ENCODING=b;TYPE=JPEG:' + folded);
  }
  const vcard = lines.join('\r\n') + '\r\n';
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
  try {
    new QRCode(qr, { text: nfcCard, width: 216, height: 216, correctLevel: QRCode.CorrectLevel.L });
  } catch {
    qr.textContent = 'Для этого объёма данных QR-код слишком велик. Сократите текст полей или отправьте файл контакта.';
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
