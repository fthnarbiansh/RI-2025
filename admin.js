
const cfg = window.RI_CONFIG || {};
const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  !cfg.SUPABASE_ANON_KEY.includes("PASTE_");

const db = configured
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
  : null;

const $ = id => document.getElementById(id);

const sectionNames = {
  profile: 'Profil',
  structure: 'Struktur',
  announcement: 'Informasi',
  schedule: 'Jadwal',
  member: 'Anggota',
  gallery: 'Galeri'
};

let currentUser = null;

function message(id, text, bad = false) {
  $(id).textContent = text;
  $(id).className = bad ? 'message error' : 'message';
}

function toggleStructureFields() {
  const section = $('section').value;

  const isStructure = section === 'structure';
  const isMember = section === 'member';
  const isGallery = section === 'gallery';

  $('structureFields').hidden = !isStructure;
  $('memberPhotoField').hidden = !isMember;
  $('galleryFields').hidden = !isGallery;

  $('data').parentElement.hidden = isStructure || isGallery;
}

function resetForm() {
  $('contentForm').reset();
  $('contentId').value = '';
  $('published').checked = true;
  $('data').value = '{}';
  $('memberPhoto').value = '';
$('photoPreview').innerHTML = '';
$('galleryDate').value = '';
$('galleryPhotos').value = '';
$('galleryPreview').innerHTML = '';

  $('structureGroup').value = 'core';
  $('structureRole').value = '';
  $('structureCourse').value = '';
  $('structureOrder').value = 1;

  $('formHeading').textContent = 'Tambah konten';
  message('formMessage', '');
  toggleStructureFields();
}

$('section').addEventListener('change', toggleStructureFields);
toggleStructureFields();

function showDashboard(show) {
  $('loginPanel').hidden = show;
  $('dashboardPanel').hidden = !show;
}

async function verifyAdmin(user) {
  const { data, error } = await db
    .from('admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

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

async function uploadMemberPhoto(file) {
  if (!file) return null;

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  }

  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran foto maksimal 2 MB.');
  }

  const extension = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  }[file.type];

  const filePath =
    `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

  const { error } = await db.storage
    .from('ri-2025-members')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  const { data } = db.storage
    .from('ri-2025-members')
    .getPublicUrl(filePath);

  return data.publicUrl;
}
async function uploadGalleryPhotos(files) {
  const uploadedUrls = [];

  for (const file of files) {
    const url = await uploadMemberPhoto(file);
    uploadedUrls.push(url);
  }

  return uploadedUrls;
}
$('contentForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!currentUser) return message('formMessage','Silakan login kembali.',true);
  let parsed;
  try { parsed=JSON.parse($('data').value || '{}'); }
  catch { return message('formMessage','Data tambahan harus berupa JSON yang valid.',true); }
  
const selectedSection = $('section').value;

if (selectedSection === 'structure') {
  const group = $('structureGroup').value;
  const role = $('structureRole').value.trim();
  const course = $('structureCourse').value.trim();
  const order = Number($('structureOrder').value);

  if (group === 'core' && !role) {
    return message('formMessage', 'Jabatan wajib diisi.', true);
  }

  if (group === 'course' && !course) {
    return message('formMessage', 'Mata kuliah wajib diisi.', true);
  }

  parsed = { group, role, course, order };
}

const oldData = parsed || {};
let photoUrl = oldData.foto || '';

let galleryImages = oldData.images || [];

if (selectedSection === 'gallery') {
  const galleryDate = $('galleryDate').value;
  const galleryFiles = Array.from($('galleryPhotos').files);

  if (!galleryDate) {
    return message('formMessage', 'Tanggal kegiatan wajib diisi.', true);
  }

  if (!galleryImages.length && !galleryFiles.length) {
    return message('formMessage', 'Pilih minimal satu foto untuk album.', true);
  }

  if (galleryFiles.length) {
    try {
      message('formMessage', 'Sedang mengunggah foto galeri...');

      const uploadedUrls = await uploadGalleryPhotos(galleryFiles);
      galleryImages = [...galleryImages, ...uploadedUrls];
    } catch (error) {
      return message('formMessage', error.message, true);
    }
  }

  parsed = {
    tanggal: galleryDate,
    images: galleryImages
  };
}

if (selectedSection === 'member') {
  const photoFile = $('memberPhoto').files[0];

  if (photoFile) {
    try {
      message('formMessage', 'Mengunggah foto anggota...');
      photoUrl = await uploadMemberPhoto(photoFile);
    } catch (error) {
      return message('formMessage', error.message, true);
    }
  }

  parsed = {
    ...oldData,
    foto: photoUrl
  };
}

const record = {
  section: selectedSection,
  title: $('title').value.trim(),
  body: $('body').value.trim(),
  data: parsed,
  published: $('published').checked,
  updated_at: new Date().toISOString()
};

  const id=$('contentId').value;
  const result = id ? await db.from('site_content').update(record).eq('id',id) : await db.from('site_content').insert(record);
  if (result.error) return message('formMessage',result.error.message,true);
  message('formMessage','Konten berhasil disimpan. Website publik akan menampilkan data terbaru.');
  resetForm(); await loadRows();
});
$('resetButton').addEventListener('click',resetForm);
let memberPreviewUrl = null;

$('memberPhoto').addEventListener('change', () => {
  const file = $('memberPhoto').files[0];

  if (memberPreviewUrl) {
    URL.revokeObjectURL(memberPreviewUrl);
    memberPreviewUrl = null;
  }

  if (!file) {
    $('photoPreview').innerHTML = '';
    return;
  }

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    $('memberPhoto').value = '';
    $('photoPreview').innerHTML = '';
    return message('formMessage', 'Format foto tidak didukung.', true);
  }

  if (file.size > 2 * 1024 * 1024) {
    $('memberPhoto').value = '';
    $('photoPreview').innerHTML = '';
    return message('formMessage', 'Ukuran foto maksimal 2 MB.', true);
  }
  let galleryPreviewUrls = [];

$('galleryPhotos').addEventListener('change', () => {
  const files = Array.from($('galleryPhotos').files);
  const preview = $('galleryPreview');

  galleryPreviewUrls.forEach(url => URL.revokeObjectURL(url));
  galleryPreviewUrls = [];

  preview.innerHTML = '';

  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      preview.innerHTML = 'Format foto harus JPG, PNG, atau WEBP.';
      $('galleryPhotos').value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      preview.innerHTML = 'Setiap foto maksimal 2 MB.';
      $('galleryPhotos').value = '';
      return;
    }

    const url = URL.createObjectURL(file);
    galleryPreviewUrls.push(url);

    const img = document.createElement('img');
    img.src = url;
    img.alt = 'Preview foto galeri';
    img.style.width = '120px';
    img.style.height = '90px';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '8px';
    img.style.margin = '5px';

    preview.appendChild(img);
  }
});

  memberPreviewUrl = URL.createObjectURL(file);

  $('photoPreview').innerHTML = `
    <img src="${memberPreviewUrl}"
      alt="Preview foto anggota"
      style="width:150px;height:150px;object-fit:cover;
      border-radius:14px;margin-top:12px;">
  `;
});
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
     
$('body').value=x.body || '';
$('galleryDate').value = x.data?.tanggal || '';
$('galleryPhotos').value = '';
$('galleryPreview').innerHTML = '';
$('data').value=JSON.stringify(x.data || {},null,2);

$('structureGroup').value=x.data?.group || 'core';
$('structureRole').value=x.data?.role || '';
$('structureCourse').value=x.data?.course || '';
$('structureOrder').value=x.data?.order || 1;

$('published').checked=x.published;
toggleStructureFields();
 $('formHeading').textContent='Edit konten';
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
