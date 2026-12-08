const cfg = window.RI_CONFIG || {};
const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes("PASTE_") && !cfg.SUPABASE_ANON_KEY.includes("PASTE_");
const db = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const $ = id => document.getElementById(id);
const sectionNames = {profile:'Profil',structure:'Struktur',announcement:'Informasi',schedule:'Jadwal',member:'Anggota',gallery:'Galeri'};
let currentUser = null;

function message(id, text, bad=false) { $(id).textContent = text; $(id).className = bad ? 'message error' : 'message'; }
function resetForm() {
  $('contentForm').reset(); $('contentId').value=''; $('published').checked=true;
  $('data').value='{}'; $('formHeading').textContent='Tambah konten'; message('formMessage','');
}
function showDashboard(show) { $('loginPanel').hidden=show; $('dashboardPanel').hidden=!show; }
async function verifyAdmin(user) {
  const {data,error} = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (error || !data) return false;
  return true;
}
async function checkSession() {
  if (!db) { message('loginMessage','Isi konfigurasi Supabase di config.js terlebih dahulu.',true); return; }
  const {data:{session}} = await db.auth.getSession();
  if (session && await verifyAdmin(session.user)) {
    currentUser=session.user; showDashboard(true); await loadRows();
  } else {
    if (session) await db.auth.signOut();
    showDashboard(false);
  }
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!db) return message('loginMessage','Konfigurasi Supabase belum diisi.',true);
  message('loginMessage','Memeriksa akun...');
  const {data,error} = await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});
  if (error) return message('loginMessage',error.message,true);
  if (!await verifyAdmin(data.user)) {
    await db.auth.signOut();
    return message('loginMessage','Akun ini belum terdaftar sebagai admin RI 2025.',true);
  }
  currentUser=data.user; showDashboard(true); await loadRows();
});
$('logoutButton').addEventListener('click', async () => { await db.auth.signOut(); currentUser=null; showDashboard(false); });
$('contentForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!currentUser) return message('formMessage','Silakan login kembali.',true);
  let parsed;
  try { parsed=JSON.parse($('data').value || '{}'); }
  catch { return message('formMessage','Data tambahan harus berupa JSON yang valid.',true); }
  const record = {section:$('section').value,title:$('title').value.trim(),body:$('body').value.trim(),data:parsed,published:$('published').checked,updated_at:new Date().toISOString()};
  const id=$('contentId').value;
  const result = id ? await db.from('site_content').update(record).eq('id',id) : await db.from('site_content').insert(record);
  if (result.error) return message('formMessage',result.error.message,true);
  message('formMessage','Konten berhasil disimpan. Website publik akan menampilkan data terbaru.');
  resetForm(); await loadRows();
});
$('resetButton').addEventListener('click',resetForm);
$('refreshButton').addEventListener('click',loadRows);

async function loadRows() {
  const {data,error}=await db.from('site_content').select('*').order('created_at',{ascending:false});
  if (error) { $('contentRows').innerHTML=`<tr><td colspan="4">${error.message}</td></tr>`; return; }
  if (!data.length) { $('contentRows').innerHTML='<tr><td colspan="4">Belum ada konten. Tambahkan melalui formulir.</td></tr>'; return; }
  $('contentRows').innerHTML=data.map(x=>`<tr>
    <td>${sectionNames[x.section] || x.section}</td><td>${escapeHtml(x.title)}</td><td>${x.published?'Publik':'Draft'}</td>
    <td><button class="mini-button" data-edit="${x.id}">Edit</button> <button class="mini-button danger" data-delete="${x.id}">Hapus</button></td>
  </tr>`).join('');
  data.forEach(x=>{
    const edit=document.querySelector(`[data-edit="${x.id}"]`);
    const del=document.querySelector(`[data-delete="${x.id}"]`);
    edit.addEventListener('click',()=>{
      $('contentId').value=x.id; $('section').value=x.section; $('title').value=x.title;
      $('body').value=x.body || ''; $('data').value=JSON.stringify(x.data || {},null,2);
      $('published').checked=x.published; $('formHeading').textContent='Edit konten';
      window.scrollTo({top:0,behavior:'smooth'});
    });
    del.addEventListener('click',async()=>{
      if (!confirm(`Hapus "${x.title}"?`)) return;
      const {error}=await db.from('site_content').delete().eq('id',x.id);
      if (error) alert(error.message); else await loadRows();
    });
  });
}
function escapeHtml(s='') { return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
checkSession();
