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

/* Chú thích theo đúng thứ tự ảnh trong images/web/NN-*.webp */
const CAPTIONS=[
 'Sân rộng thế này mà vẫn không trốn được deadline.',
 'Đeo kính đen để giấu quầng thâm mùa thi.',
 'Đứng cao vậy rồi mà vẫn chưa thấy tương lai đâu.',
 'Nhạc công nghiệp dư, khán giả bỏ chạy hết rồi.',
 'Cười tươi vậy là do chưa xem điểm.',
 'Mặc vậy thôi chứ chưa cưới, đừng gửi phong bì vội.',
 'Đi chăn bò mà bò xin nghỉ phép.',
 'Vest thì xịn, ví thì mỏng.',
 'Tương lai ở hướng kia. Chắc vậy.',
 'Nhìn xa xăm cho sâu sắc, thật ra đang đói.',
 'Bảo đi dạo ngắm phố, cuối cùng toàn đi ăn.'
];
// Mô tả cho hai ảnh không có ảnh nhỏ trên trang (dùng cho trình đọc màn hình).
const EXTRA_ALT={1:'Khoanh tay, đeo kính râm bên hồ nước',8:'Chống hông, chỉ tay về phía trước bên hồ'};
const pad=n=>String(n).padStart(2,'0');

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

 const start=eventStart(),place=[data.venue,data.address].filter(Boolean).join(', ');
 if(start){
  const [y,m,d]=data.date.split('-').map(Number);
  const weekday=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'][new Date(Date.UTC(y,m-1,d)).getUTCDay()];
  $('when').textContent=`${weekday}, ${pad(d)}/${pad(m)}/${y}`+(data.time?' lúc '+data.time.replace(':','h'):'');
 }else $('when').textContent='Thời gian sẽ được cập nhật';
 $('map').hidden=!data.address;
 if(data.address)$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(data.address);
 $('calendar').hidden=!start||!data.time;
 if(start){
  const end=new Date(+start+EVENT_HOURS*36e5);
  $('calendar').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Lễ tốt nghiệp'+(data.name?' của '+data.name:''),dates:utc(start)+'/'+utc(end),ctz:'Asia/Ho_Chi_Minh',details:data.note||'',location:place});
 }
 tickCountdown();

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
 $('lb-img').alt=thumb?thumb.alt:EXTRA_ALT[lbIndex];$('lb-cap').textContent=CAPTIONS[lbIndex];
}
function openLightbox(i){showPhoto(i);lightbox.showModal();document.documentElement.style.overflow='hidden'}
document.querySelectorAll('.shot').forEach(b=>b.onclick=()=>openLightbox(+b.dataset.photo));
$('lb-prev').onclick=()=>showPhoto(lbIndex-1);$('lb-next').onclick=()=>showPhoto(lbIndex+1);
$('lb-close').onclick=()=>lightbox.close();
lightbox.addEventListener('close',()=>{document.documentElement.style.overflow=''});
lightbox.addEventListener('click',e=>{if(e.target===lightbox||e.target.tagName==='FIGURE')lightbox.close()});
lightbox.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')showPhoto(lbIndex-1);if(e.key==='ArrowRight')showPhoto(lbIndex+1)});
let touch=null;
lightbox.addEventListener('touchstart',e=>{touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true});
lightbox.addEventListener('touchend',e=>{
 if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;touch=null;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)showPhoto(lbIndex+(dx<0?1:-1));
},{passive:true});

/* ---------- Trình chỉnh sửa ---------- */
const fields=['name','guest','date','time','year','school','venue','address','note'];
function openEditor(){for(const field of fields)$('f-'+field).value=data[field]||'';$('editor').classList.add('open');$('editor-link-row').hidden=true}
for(const field of fields)$('f-'+field).addEventListener('input',e=>{data[field]=e.target.value;render()});
$('open-editor').onclick=openEditor;
$('close-editor').onclick=()=>{$('editor').classList.remove('open');$('editor-link-row').hidden=false};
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
