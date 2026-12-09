const form=document.querySelector('#tool-form'), input=document.querySelector('#tool-input'), label=document.querySelector('#input-label'), hint=document.querySelector('#hint'), error=document.querySelector('#error'), result=document.querySelector('#result'), resultLink=document.querySelector('#result-link'), openLink=document.querySelector('#open-link'), copyButton=document.querySelector('#copy-link'), message=document.querySelector('#message'), qr=document.querySelector('#qr'), downloadQr=document.querySelector('#download-qr'), shareText=document.querySelector('#share-text');
const messenger = document.querySelector('#messenger');
messenger.addEventListener('change', () => {
  document.querySelector('.tabs').hidden = messenger.value !== 'telegram';
  document.querySelector('[data-mode="phone"]').click();
  if (messenger.value === 'max') {
    label.textContent = 'Ссылка на профиль MAX';
    input.placeholder = 'https://max.ru/u/…';
    input.type = 'url';
    input.inputMode = 'url';
    hint.textContent = 'Попросите собеседника поделиться ссылкой на профиль MAX и вставьте её сюда.';
  }
  message.value = '';
  document.querySelector('.message-label').firstChild.textContent =
    messenger.value === 'whatsapp' ? 'Текст сообщения ' : 'Текст приглашения ';
});
let mode='phone', currentLink='';
const modes={phone:['Номер телефона','+7 999 123-45-67','Для других стран укажите код с плюсом.'],username:['Имя пользователя Telegram','@username','Введите имя пользователя без пробелов.'],invite:['Ссылка-приглашение','https://t.me/+…','Вставьте ссылку-приглашение или адрес канала/группы.']};
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{mode=tab.dataset.mode;document.querySelectorAll('.tab').forEach(item=>item.classList.toggle('active',item===tab));[label.textContent,input.placeholder,hint.textContent]=modes[mode];input.value='';error.hidden=true;result.hidden=true;input.type=mode==='phone'?'tel':'text';input.inputMode=mode==='phone'?'tel':'text';input.focus()}));
function buildLink(value){
  if (messenger.value === 'max') {
    const link = value.trim();
    if (!/^https:\/\/max\.ru\/u\/[a-z0-9_-]+\/?$/i.test(link)) throw Error('Вставьте ссылку на профиль вида https://max.ru/u/…');
    return link;
  }
if(mode==='phone'){let compact=value.trim().replace(/[\s().-]/g,'');if(!/^\+?\d+$/.test(compact))throw Error('Введите номер, используя цифры и знак + в начале.');let digits=compact.replace(/\D/g,'');if(!compact.startsWith('+')){if(digits.length===10)digits='7'+digits;else if(digits.length===11&&digits[0]==='8')digits='7'+digits.slice(1);else if(!(digits.length===11&&digits[0]==='7'))throw Error('Введите российский номер из 10 цифр или международный номер с +.')}if(digits.length<8||digits.length>15||digits[0]==='0')throw Error('Проверьте международный формат номера.');if (messenger.value === 'whatsapp') {
  const text = message.value.trim();
  return 'https://wa.me/' + digits + (text ? '?text=' + encodeURIComponent(text) : '');
}return `https://t.me/+${digits}`}if(mode==='username'){const username=value.trim().replace(/^@/,'');if(!/^[a-zA-Z0-9_]{5,32}$/.test(username))throw Error('Укажите корректное имя Telegram: 5–32 символа, латиница, цифры или _.');return `https://t.me/${username}`}let url;try{url=new URL(value.trim())}catch{throw Error('Вставьте полную ссылку, начинающуюся с https://t.me/')}if(url.protocol!=='https:'||!['t.me','www.t.me','telegram.me'].includes(url.hostname))throw Error('Поддерживаются ссылки Telegram с домена t.me.');return url.href}
form.addEventListener('submit', event => {
  event.preventDefault();
  error.hidden = true;
  result.hidden = true;
  try {
    currentLink = buildLink(input.value);
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
    input.focus();
    return;
  }
  resultLink.textContent = currentLink;
  openLink.href = currentLink;
  const text = message.value.trim();
  shareText.textContent = text && messenger.value !== 'whatsapp' ? text + ' ' + currentLink : '';
  result.hidden = false;
  qr.replaceChildren();
  downloadQr.hidden = true;
  try {
    new QRCode(qr, { text: currentLink, width: 192, height: 192, correctLevel: QRCode.CorrectLevel.M });
    const canvas = qr.querySelector('canvas');
    const png = document.createElement('canvas');
    png.width = png.height = 240;
    const ctx = png.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 240, 240);
    ctx.drawImage(canvas, 24, 24);
    downloadQr.href = png.toDataURL('image/png');
    downloadQr.hidden = false;
  } catch {
    qr.textContent = 'QR-код создать не удалось. Можно открыть или скопировать ссылку выше. Для длинного сообщения попробуйте сократить текст.';
  }
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
copyButton.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(currentLink);copyButton.textContent='Скопировано'}catch{copyButton.textContent='Не удалось скопировать'}setTimeout(()=>copyButton.textContent='Скопировать',1800)});
message.addEventListener('input', () => {
  if (messenger.value === 'whatsapp') result.hidden = true;
  else if (!result.hidden) shareText.textContent = message.value.trim() ? message.value.trim() + ' ' + currentLink : '';
});
input.addEventListener('input', () => { result.hidden = true; error.hidden = true; });
