'use strict';
const $=id=>document.getElementById(id);
// Giữ bản gốc của trang trước mọi thay đổi, dùng khi tải HTML đã chỉnh sửa.
const original='<!doctype html>\n'+document.documentElement.outerHTML;
document.documentElement.classList.add('js');

const config=JSON.parse($('config').textContent);
const params=new URLSearchParams(location.search);
const editing=params.get('edit')==='1'||location.protocol==='file:';
const data={...config};
if(params.has('guest'))data.guest=params.get('guest').slice(0,90);

/* Chú thích theo đúng thứ tự ảnh trong #gallery và images/web/NN-*.webp */
const CAPTIONS=[
 'Một ngày nắng, một khoảng sân thật rộng.',
 'Những lúc muốn trông ngầu hơn một chút.',
 'Đứng trên cao để nhìn được thật xa.',
 'Dừng chân, thử gõ vài nốt đàn đá.',
 'Trời đầy mây, nhưng vẫn cười thật tươi.',
 'Áo đỏ, khăn đóng và nắng xuyên qua tán lá.',
 'Một buổi chiều xanh màu cỏ.',
 'Chỉnh tề cho những dịp quan trọng.',
 'Phía trước còn nhiều điều đang chờ.',
 'Gió núi và một lan can gỗ cũ.',
 'Phố lên đèn, tay cầm món ăn còn nóng.'
];
const pad=n=>String(n).padStart(2,'0');

/* ---------- Vòng ảnh ở màn hình chào ---------- */
const portrait=$('portrait');
let ringIndex=0,ringPaused=false;
const dots=CAPTIONS.map((_,i)=>{
 const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Đến ảnh '+(i+1));
 b.onclick=()=>ring.goTo(i);$('ring-dots').append(b);return b;
});
function markDot(i){ringIndex=i;dots.forEach((d,k)=>d.setAttribute('aria-current',k===i))}
portrait.addEventListener('ringchange',e=>markDot(e.detail));
const ring=createPhotoRing(portrait);
markDot(0);
$('ring-toggle').onclick=()=>{
 ringPaused=!ringPaused;ring.play(!ringPaused);
 $('ring-toggle').setAttribute('aria-pressed',ringPaused);
 $('ring-toggle').setAttribute('aria-label',ringPaused?'Chạy tiếp vòng ảnh':'Tạm dừng vòng ảnh');
};
$('portrait-open').onclick=()=>openLightbox(ringIndex);

/* ---------- Đổ dữ liệu vào thiệp ---------- */
const TZ='+07:00',EVENT_HOURS=2; // Google Calendar cần giờ kết thúc: mặc định 2 giờ sau giờ bắt đầu.
function eventStart(){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(data.date||''))return null;
 const d=new Date(data.date+'T'+(data.time||'00:00')+':00'+TZ);return isNaN(d)?null:d;
}
const utc=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
function render(){
 document.querySelectorAll('[data-field]').forEach(el=>{
  const value=(data[el.dataset.field]||'').trim(),row=el.closest('dl>div');
  el.textContent=value;
  // Thông tin chưa có: khách không thấy ô trống, người chỉnh sửa thấy nút nhắc.
  if(!value&&editing&&el.dataset.ask){
   const b=document.createElement('button');b.type='button';b.className='ask';b.textContent=el.dataset.ask;
   b.onclick=()=>{openEditor();$('f-'+el.dataset.field).focus()};el.append(b);
  }
  el.hidden=!el.firstChild;if(row)row.hidden=el.hidden;
 });
 const year=String(data.year||'').slice(0,4)||(data.date||'').slice(0,4);
 document.querySelectorAll('[data-year]').forEach(el=>el.textContent=year);
 $('hello').textContent=data.guest?'Gửi '+data.guest+',':'Bạn thân mến,';
 $('note').textContent=data.note||'';$('note').hidden=!data.note;

 const start=eventStart(),place=[data.venue,data.address].filter(Boolean).join(', ');
 $('day').classList.toggle('soon',!start);
 if(start){
  const [y,m,d]=data.date.split('-').map(Number);
  const weekday=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'][new Date(Date.UTC(y,m-1,d)).getUTCDay()];
  $('day').textContent=pad(d);$('month').textContent=`${weekday}, tháng ${m} năm ${y}`;
  $('clock').textContent=data.time?'Bắt đầu lúc '+data.time.replace(':','h'):'Giờ bắt đầu sẽ được cập nhật';
 }else{$('day').textContent='Hẹn bạn sớm nhé';$('month').textContent='';$('clock').textContent='Thời gian sẽ được cập nhật tại đây'}
 $('place-pending').hidden=!!place||editing;
 $('map').hidden=!data.address;
 if(data.address)$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place);
 $('calendar').hidden=!start||!data.time;
 if(start){
  const end=new Date(+start+EVENT_HOURS*36e5);
  $('calendar').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Lễ tốt nghiệp'+(data.name?' của '+data.name:''),dates:utc(start)+'/'+utc(end),ctz:'Asia/Ho_Chi_Minh',details:data.note||'',location:place});
 }
 tickCountdown();

 const photo=$('photo');
 if(data.photo){if(photo.getAttribute('src')!==data.photo)photo.src=data.photo;photo.hidden=false}
 else{photo.removeAttribute('src');photo.hidden=true}
 ring.show(!data.photo);$('ring-bar').hidden=$('portrait-open').hidden=!!data.photo;
 $('r-submit').textContent=data.rsvpEndpoint?'Gửi xác nhận':'Soạn tin xác nhận';
 document.title='Thiệp mời tốt nghiệp'+(data.name?' · '+data.name:'');
}
function tickCountdown(){
 const start=data.time&&eventStart(),left=start?Math.floor((start-Date.now())/1000):0;
 $('countdown').hidden=left<=0;if(left<=0)return;
 $('cd-d').textContent=Math.floor(left/86400);$('cd-h').textContent=pad(Math.floor(left/3600)%24);
 $('cd-m').textContent=pad(Math.floor(left/60)%60);$('cd-s').textContent=pad(left%60);
}
setInterval(tickCountdown,1000);

/* ---------- Xuất hiện khi cuộn, mở thư ---------- */
document.querySelectorAll('.strip .shot,.lead-side .shot').forEach(b=>b.nextElementSibling.textContent=CAPTIONS[b.dataset.photo]);
$('thanks-figure').src=JSON.parse($('gallery').textContent)[8].src;
const seen=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(!e.isIntersecting)return;
 e.target.classList.add(e.target.id==='letter'?'open':'in');seen.unobserve(e.target);
}),{threshold:.12});
document.querySelectorAll('.reveal,#letter').forEach(el=>seen.observe(el));

/* ---------- Xem ảnh lớn ---------- */
const lightbox=$('lightbox');let lbIndex=0;
function showPhoto(i){
 lbIndex=(i+CAPTIONS.length)%CAPTIONS.length;
 const thumb=document.querySelector(`.shot[data-photo="${lbIndex}"] img`);
 $('lb-img').src=`images/web/${pad(lbIndex)}-l.webp`;
 $('lb-img').alt=thumb?thumb.alt:$('thanks-figure').alt;$('lb-cap').textContent=CAPTIONS[lbIndex];
}
function openLightbox(i){showPhoto(i);lightbox.showModal();document.documentElement.style.overflow='hidden';ring.play(false)}
document.querySelectorAll('.shot').forEach(b=>b.onclick=()=>openLightbox(+b.dataset.photo));
$('lb-prev').onclick=()=>showPhoto(lbIndex-1);$('lb-next').onclick=()=>showPhoto(lbIndex+1);
$('lb-close').onclick=()=>lightbox.close();
lightbox.addEventListener('close',()=>{document.documentElement.style.overflow='';ring.play(!ringPaused)});
lightbox.addEventListener('click',e=>{if(e.target===lightbox||e.target.tagName==='FIGURE')lightbox.close()});
lightbox.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')showPhoto(lbIndex-1);if(e.key==='ArrowRight')showPhoto(lbIndex+1)});
let touch=null;
lightbox.addEventListener('touchstart',e=>{touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true});
lightbox.addEventListener('touchend',e=>{
 if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;touch=null;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)showPhoto(lbIndex+(dx<0?1:-1));
},{passive:true});

/* ---------- Xác nhận tham dự ----------
   Có config.rsvpEndpoint: gửi POST JSON {name, attending, guests, wish, invitedAs}; chỉ báo thành công khi máy chủ trả 2xx.
   Google Sheet (google-sheet/Code.gs): Apps Script không nhận preflight nên gửi dạng text/plain, và phải trả về {ok:true}.
   Chưa có: soạn sẵn tin nhắn để khách tự gửi, không báo là đã gửi. */
const form=$('rsvp-form');let guests=1;
if(data.guest)$('r-name').value=data.guest;
function setGuests(n){guests=Math.min(10,Math.max(1,n));$('r-count').textContent=guests;$('r-minus').disabled=guests===1;$('r-plus').disabled=guests===10}
$('r-minus').onclick=()=>setGuests(guests-1);$('r-plus').onclick=()=>setGuests(guests+1);setGuests(1);
form.addEventListener('change',()=>{$('r-count-row').hidden=form.elements.attending.value==='no';if(form.elements.attending.value)$('r-attend-error').hidden=true});
$('r-name').addEventListener('input',()=>{$('r-name-error').hidden=true;$('r-name').removeAttribute('aria-invalid')});
function showResult(title,text,message){
 $('result-title').textContent=title;$('result-text').textContent=text;$('copy-status').textContent='';
 $('result-message').textContent=message||'';$('result-message').hidden=$('result-copy').hidden=!message;
 $('result-share').hidden=!message||!navigator.share;$('result-back').hidden=!message;
 form.hidden=true;$('rsvp-result').hidden=false;$('rsvp-result').focus();
}
form.addEventListener('submit',async e=>{
 e.preventDefault();
 const name=$('r-name').value.trim(),attending=form.elements.attending.value,wish=$('r-wish').value.trim();
 $('r-name-error').hidden=!!name;$('r-name').toggleAttribute('aria-invalid',!name);if(!name)$('r-name').setAttribute('aria-invalid','true');
 $('r-attend-error').hidden=!!attending;$('r-error').hidden=true;
 if(!name){$('r-name').focus();return}
 if(!attending){form.querySelector('[name=attending]').focus();return}
 const yes=attending==='yes';
 if(!data.rsvpEndpoint){
  const message=[`Mình là ${name}.`,yes?`Mình sẽ đến dự lễ tốt nghiệp (${guests} người).`:'Tiếc quá, mình không đến dự lễ tốt nghiệp được.',wish&&'Lời chúc: '+wish].filter(Boolean).join('\n');
  showResult('Còn một bước nữa','Lời xác nhận chưa được gửi đi. Bạn sao chép tin nhắn này rồi gửi lại cho tôi qua Messenger hoặc Zalo nhé.',message);return;
 }
 const google=/^https:\/\/script\.google\.com\//.test(data.rsvpEndpoint);
 const button=$('r-submit');button.disabled=true;button.textContent='Đang gửi…';
 try{
  const response=await fetch(data.rsvpEndpoint,{method:'POST',headers:{'Content-Type':google?'text/plain;charset=utf-8':'application/json',Accept:'application/json'},body:JSON.stringify({name,attending:yes,guests:yes?guests:0,wish,invitedAs:data.guest||''})});
  if(!response.ok)throw new Error('HTTP '+response.status);
  if(google&&(await response.json()).ok!==true)throw new Error('Google Sheet chưa ghi được');
  showResult(yes?'Hẹn gặp bạn nhé!':'Cảm ơn bạn đã báo tin',yes?'Tôi đã nhận được xác nhận của bạn.':'Tôi đã nhận được câu trả lời. Hẹn bạn một dịp khác!');
 }catch{
  $('r-error').textContent='Chưa gửi được. Bạn kiểm tra kết nối mạng rồi thử lại nhé; nội dung vẫn còn nguyên.';$('r-error').hidden=false;
 }finally{button.disabled=false;button.textContent='Gửi xác nhận'}
});
$('result-back').onclick=()=>{$('rsvp-result').hidden=true;form.hidden=false;$('r-name').focus()};
$('result-copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('result-message').textContent);$('copy-status').textContent='Đã sao chép. Giờ bạn dán vào tin nhắn là xong.'}
 catch{getSelection().selectAllChildren($('result-message'));$('copy-status').textContent='Tin nhắn đã được chọn, bạn nhấn giữ hoặc Ctrl+C để sao chép.'}
};
$('result-share').onclick=()=>navigator.share({text:$('result-message').textContent}).catch(()=>{});

/* ---------- Trình chỉnh sửa ---------- */
const fields=['name','guest','date','time','year','school','venue','address','note','rsvpEndpoint'];
function openEditor(){for(const field of fields)$('f-'+field).value=data[field]||'';$('editor').classList.add('open');$('editor-link-row').hidden=true}
for(const field of fields)$('f-'+field).addEventListener('input',e=>{data[field]=e.target.value;render()});
$('open-editor').onclick=openEditor;
$('close-editor').onclick=()=>{$('editor').classList.remove('open');$('editor-link-row').hidden=false};
let photoSequence=0;
$('remove-photo').onclick=()=>{photoSequence++;data.photo='';$('photo-input').value='';render()};
$('photo-input').onchange=async e=>{
 const file=e.target.files[0],seq=++photoSequence;
 if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){$('editor-status').textContent='Vui lòng chọn ảnh JPEG, PNG hoặc WEBP.';return}
 if(file.size>20*1024*1024){$('editor-status').textContent='Vui lòng chọn ảnh dưới 20 MB.';return}
 try{
  const bitmap=await createImageBitmap(file);if(seq!==photoSequence){bitmap.close();return}
  const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  data.photo=canvas.toDataURL('image/webp',.92);render();$('editor-status').textContent='Đã thêm ảnh. Tải file HTML để lưu ảnh cùng thiệp.';
 }catch{$('editor-status').textContent='Không đọc được ảnh. Hãy thử ảnh khác.'}
};
function download(content,mime,filename){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
$('export').onclick=()=>{
 const doc=new DOMParser().parseFromString(original,'text/html');
 doc.getElementById('config').textContent='\n'+JSON.stringify(data).replace(/</g,'\\u003c')+'\n';
 download('<!doctype html>\n'+doc.documentElement.outerHTML,'text/html;charset=utf-8','index.html');
 $('editor-status').textContent='Đã tạo file HTML để tải xuống. Hãy thay index.html của dự án bằng file vừa tải.';
};

render();
if(editing)$('editor-link-row').hidden=false;
if(params.get('edit')==='1')openEditor();
