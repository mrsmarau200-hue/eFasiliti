// Dikongsi oleh index.html dan admin.html.
// URL Web App (berakhir dengan /exec) daripada Apps Script.
const API_URL = 'https://script.google.com/macros/s/AKfycbwDpb4YR3vpDKPcgH1xtg6-EIQnmHmQ416BeH2U8ZQR2tGB6vvrdcaT31iAKUeprrhZ/exec';

/* ---------- Alat bantu ---------- */
const $=i=>document.getElementById(i),p2=n=>String(n).padStart(2,'0');
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const btn=(c,x,f)=>{const b=el('button',c,x);b.type='button';b.onclick=f;return b};
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),kini=()=>iso(new Date());
const tgl=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const tambah=(s,n)=>{const d=tgl(s);d.setDate(d.getDate()+n);return iso(d)};
const PENUH={weekday:'long',day:'numeric',month:'long',year:'numeric'},RINGKAS={weekday:'short',day:'numeric',month:'short'};
const cantik=(s,o=PENUH)=>tgl(s).toLocaleDateString('ms-MY',o);
const jam=m=>{const h=Math.floor(m/60);return (h%12||12)+'.'+p2(m%60)+' '+(h===24||h===0?'tgh malam':h<12?'pagi':h<13?'tgh hari':h<19?'petang':'malam')};
const julat=(a,b)=>jam(a)+' – '+jam(b);
const akhir=b=>b.tarikhTamat||b.tarikh;
const tarikhTeks=(b,o)=>cantik(b.tarikh,o)+(akhir(b)>b.tarikh?' – '+cantik(akhir(b),o):'');
const minitKini=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const simpan={baca:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},tulis:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const butirDl=(d,l)=>d.replaceChildren(...l.filter(x=>x[1]).flatMap(([a,c])=>[el('dt','',a),el('dd','',c)]));

/* ---------- Pelayan ---------- */
// sesi: {jenis:'admin'} atau {jenis:'pic',nama,tempat:[ID fasiliti]}. Kebenaran sebenar disemak oleh Code.gs.
let admin=false,sesi=null;
const setSesi=j=>{admin=j.admin;sesi=j.sesi||(admin?{jenis:'admin'}:null)};
const bolehUrus=b=>admin||!!(sesi&&sesi.tempat&&sesi.tempat.includes(b.fid));
let tokenAdmin='';try{tokenAdmin=sessionStorage.getItem('tf_admin')||''}catch{}
class Ralat extends Error{constructor(kod,b){super(kod);this.kod=kod;this.b=b}}
const lupaAdmin=()=>{tokenAdmin='';admin=false;sesi=null;try{sessionStorage.removeItem('tf_admin')}catch{}};
async function api(aksi,isi={}){const c=new AbortController(),had=setTimeout(()=>c.abort(),45000);let j;
  try{const r=await fetch(API_URL,{method:'POST',body:JSON.stringify({...isi,aksi,token:tokenAdmin||undefined}),signal:c.signal});j=await r.json()}catch{throw new Ralat('sambungan')}finally{clearTimeout(had)}
  if(j.ok)return j;
  if(j.ralat==='token'){if(!tokenAdmin)throw new Ralat('lama');lupaAdmin()}
  throw new Ralat(j.ralat,j.dengan)}
const ralatTeks=e=>e.kod==='bertindih'?`Maaf, “${e.b.tujuan}” sudah memohon dahulu${e.b.tarikh?' pada '+tarikhTeks(e.b,RINGKAS):''}, ${julat(e.b.mula,e.b.tamat)}. Pilih masa atau tempat lain.`:({sibuk:'Orang lain sedang menempah. Cuba sekali lagi.',token:'Sesi tamat. Log masuk semula.',lama:'Code.gs dalam Google Sheet perlu dikemas kini kepada versi terbaharu.',kebenaran:'Kod tempahan salah, atau anda tidak dibenarkan membuat perubahan ini.',tiada:'Rekod ini sudah tiada. Muat semula halaman.',tutup:'Fasiliti ini tidak dibuka pada masa itu.',lepas:'Masa ini sudah berlalu. Pilih masa lain.',input:'Maklumat tidak lengkap atau tidak sah.',nama:'Nama ini sudah digunakan.',adaTempahan:'Tempat ini masih ada tempahan akan datang. Batalkan dahulu, atau guna Tutup sementara.',emel:'Alamat e-mel tidak sah.',kataPic:'E-mel atau kata laluan salah. Kalau ini kali pertama, tetapkan kata laluan dahulu.',dikunci:'Terlalu banyak percubaan. Cuba lagi selepas 10 minit.',kodSalah:'Kod salah. Semak e-mel dan cuba lagi.',kodTamat:'Kod sudah tamat atau telah digunakan. Minta kod baharu.',had:'Terlalu banyak permintaan kod. Cuba lagi selepas beberapa jam, atau tetapkan melalui menu Tempahan dalam Google Sheet.',pendek:'Kata laluan mesti sekurang-kurangnya 12 aksara.',emelGagal:'E-mel tidak dapat dihantar. Buka Apps Script, pilih fungsi benarkanEmel, tekan Run dan benarkan akses, kemudian cuba lagi.',aksi:'Code.gs dalam Google Sheet perlu dikemas kini kepada versi terbaharu.',pelayan:'Ralat pada Google Sheet. Hubungi admin.'})[e.kod]||'Tidak dapat menghubungi pelayan. Semak kalendar sebelum mencuba lagi.';

/* ---------- PIC ---------- */
// Beberapa PIC disimpan sebagai "Nama 1; Nama 2" dan "Telefon 1; Telefon 2".
const senaraiPic=f=>{if(!f)return[];const n=(f.pic||'').split(';'),t=(f.picTel||'').split(';');return Array.from({length:Math.max(n.length,t.length)},(_,i)=>({nama:(n[i]||'').trim(),tel:(t[i]||'').trim()})).filter(p=>p.nama||p.tel)};
const picTeks=f=>{const l=senaraiPic(f);return l.length?'PIC: '+l.map(p=>[p.nama,p.tel].filter(Boolean).join(' ')).join(', '):''};
function picKotak(d,f){const l=senaraiPic(f);d.replaceChildren(...(l.length?l.map(p=>{const x=el('div');x.append(el('small','','PIC'),el('b','',p.nama||'PIC'));if(p.tel){const a=el('a','',p.tel);a.href='tel:'+p.tel.replace(/[^+\d]/g,'');x.append(a)}else x.append(el('small','','No. telefon belum diisi'));return x}):[el('small','','PIC belum ditetapkan')]))}

/* ---------- Skrin paparan ---------- */
// Pautan skrin menggunakan nama sahaja, contohnya paparan.html?skrin=pentadbiran. Nama yang menghasilkan pautan sama mendapat nombor: lobi, lobi-2.
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const kunciSemua=l=>{const guna=new Set(['guard']);return new Map(l.map(s=>{if(s.id==='guard')return[s,'guard'];const a=slug(s.nama)||'skrin';let k=a;for(let n=2;guna.has(k);n++)k=a+'-'+n;guna.add(k);return[s,k]}))};
const kunciSkrin=(l,s)=>kunciSemua(l).get(s),cariSkrin=(l,k)=>{const m=kunciSemua(l);return l.find(s=>m.get(s)===slug(k))};

/* ---------- Warna tempat ---------- */
const G=[['#1b5fb8','#257de0'],['#b4400c','#d1541a'],['#00705a','#008a70'],['#8a5a00','#a86f00'],['#a82f68','#c8437f'],['#00690f','#0a8420'],['#4c32b8','#6a4ce2'],['#b02a2b','#d23c3d']];
// Warna mengikut tempat, sama di seluruh halaman. Tempat kesembilan dan seterusnya kelabu.
const warna=(e,i)=>{const g=G[i]||['#55625a','#6b7870'];e.style.setProperty('--w',`var(--c${i>=0&&i<8?i+1:0})`);e.style.setProperty('--g1',g[0]);e.style.setProperty('--g2',g[1]);return e};
