
const cfg = window.RI_CONFIG || {};

const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  !cfg.SUPABASE_ANON_KEY.includes("PASTE_");

const db = configured
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
  : null;

document.getElementById('year').textContent = new Date().getFullYear();

const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

function card(item, extra = '') {
  return `
    <article class="data-card ${extra}">
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.body || '')}</p>
    </article>
  `;
}

// FORMAT TANGGAL
function formatDate(date) {
  if (!date) return '';

  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

// KATEGORI PENGUMUMAN
function getCategory(item) {
  const category = item.data?.kategori || item.data?.category || 'Lainnya';

  const allowed = ['Akademik', 'Tugas', 'Ujian', 'Lainnya'];

  return allowed.includes(category) ? category : 'Lainnya';
}

// TAMPILKAN KARTU INFORMASI
function announcementCard(item) {
  const category = getCategory(item);

  return `
    <article class="announcement-card">

      <div class="announcement-meta">
        <span class="announcement-tag">
          ${esc(category)}
        </span>
        <span>${esc(formatDate(item.created_at))}</span>
      </div>

      <h3>${esc(item.title)}</h3>

      <p>${esc(item.body || '').slice(0, 110)}...</p>

      <button class="announcement-read"
        type="button"
        data-detail-id="${esc(item.id)}">
        Baca Selengkapnya →
      </button>

    </article>
  `;
}

// FILTER INFORMASI
let allAnnouncements = [];
let activeCategory = 'Semua';
// MENAMPILKAN INFORMASI BERDASARKAN KATEGORI
function renderAnnouncements() {
  const container = document.getElementById('announcementList');

  const filtered = activeCategory === 'Semua'
    ? allAnnouncements
    : allAnnouncements.filter(item =>
        getCategory(item) === activeCategory
      );

  if (!filtered.length) {
    container.innerHTML = `
      <p class="muted">
        Belum ada informasi dalam kategori ini.
      </p>
    `;
    return;
  }

  container.innerHTML = filtered
    .map(item => announcementCard(item))
    .join('');
}

const modal = document.getElementById('announcementModal');
const detail = document.getElementById('announcementDetail');
const closeModal = document.getElementById('modalClose');

document.getElementById('announcementList')
  .addEventListener('click', event => {

    const button = event.target.closest('[data-detail-id]');
    if (!button) return;

    const item = allAnnouncements.find(
      x => String(x.id) === button.dataset.detailId
    );

    if (!item) return;

    const images = item.data?.images || item.data?.gambar || [];
    const imageList = Array.isArray(images) ? images : [images];

    const gallery = imageList
      .filter(url => typeof url === 'string' && /^https?:\/\//i.test(url));

    detail.innerHTML = `
      <span class="announcement-tag">
        ${esc(getCategory(item))}
      </span>

      <h2>${esc(item.title)}</h2>

      <small>${esc(formatDate(item.created_at))}</small>

      <div class="announcement-detail-body">
        ${esc(item.body || '').replace(/\n/g, '<br>')}
      </div>

      ${gallery.length ? `
        <div class="announcement-detail-images">
          ${gallery.map(url => `
            <img src="${esc(url)}" alt="Dokumentasi informasi">
          `).join('')}
        </div>
      ` : ''}
    `;

    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  });

function hideAnnouncementModal() {
  modal.classList.remove('show');
  document.body.style.overflow = '';
}

closeModal.addEventListener('click', hideAnnouncementModal);

modal.addEventListener('click', event => {
  if (event.target === modal) hideAnnouncementModal();
});

document.addEventListener('keydown', event => {
  if (
    event.key === 'Escape' &&
    modal.classList.contains('show')
  ) {
    hideAnnouncementModal();
  }
});

// TOMBOL KATEGORI
document.querySelectorAll('.announcement-tab').forEach(button => {
  button.addEventListener('click', () => {
    activeCategory = button.dataset.category;

    document.querySelectorAll('.announcement-tab').forEach(tab => {
      tab.classList.remove('active');
    });

    button.classList.add('active');
    renderAnnouncements();
  });
});
// AMBIL DATA DARI SUPABASE
async function loadPublicContent() {
  if (!db) return;

  const { data, error } = await db
    .from('site_content')
    .select('*')
    .eq('published', true)
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    return;
  }

  const items = data || [];

  // PROFIL
  const profile = items.find(x => x.section === 'profile');

  if (profile) {
    document.getElementById('profileContent').innerHTML = `
      <h3>${esc(profile.title)}</h3>
      <p>${esc(profile.body)}</p>
    `;
  }

  
// STRUKTUR KELAS
// STRUKTUR KELAS
const structures = items.filter(x => x.section === 'structure');

const hasStructuredData = structures.some(x =>
  ['core', 'course'].includes(x.data?.group)
);

if (hasStructuredData) {
  const core = structures
    .filter(x => x.data?.group === 'core')
    .sort((a, b) => (a.data?.order || 0) - (b.data?.order || 0));

  const courses = structures
    .filter(x => x.data?.group === 'course')
    .sort((a, b) => (a.data?.order || 0) - (b.data?.order || 0));

  const leader = core.filter(x =>
    x.data?.role?.toLowerCase() === 'ketua kelas'
  );

  const support = core.filter(x =>
    x.data?.role?.toLowerCase() !== 'ketua kelas'
  );

  const structureList = document.getElementById('structureList');

  structureList.innerHTML = `
    <div class="structure-main">

      ${leader.map(x => `
        <div class="structure-card main-leader">
          <span class="structure-role">${esc(x.data.role)}</span>
          <h3>${esc(x.title)}</h3>
        </div>
      `).join('')}

      <div class="structure-support">
        ${support.map(x => `
          <div class="structure-card">
            <span class="structure-role">${esc(x.data.role || 'PENGURUS')}</span>
            <h3>${esc(x.title)}</h3>
          </div>
        `).join('')}
      </div>

    </div>

    <div class="pj-heading">
      <h3>Penanggung Jawab Mata Kuliah</h3>
    </div>

    <div class="pj-grid">
      ${courses.map(x => `
        <div class="pj-card">
          <span>${esc(x.data?.course || x.body || '')}</span>
          <h3>${esc(x.title)}</h3>
        </div>
      `).join('')}
    </div>
  `;
}


  // INFORMASI PERKULIAHAN
  allAnnouncements = items.filter(x => x.section === 'announcement');

  renderAnnouncements();

  // JADWAL KULIAH
  const schedules = items.filter(x => x.section === 'schedule');

  if (schedules.length) {
    document.getElementById('scheduleRows').innerHTML =
      schedules.map(x => `
        <tr>
          <td>${esc(x.data?.hari || '')}</td>
          <td>${esc(x.data?.waktu || '')}</td>
          <td>${esc(x.data?.matkul || x.title)}</td>
          <td>${esc(x.data?.dosen || '')}</td>
          <td>${esc(x.data?.ruang || '')}</td>
        </tr>
      `).join('');
  }

  // ANGGOTA KELAS
  const members = items.filter(x => x.section === 'member');

  if (members.length) {
    document.getElementById('memberList').innerHTML =
      members.map(x => card({
        ...x,
        body: x.data?.peran || x.body
      }, 'person')).join('');
  }

  // GALERI
  const gallery = items.filter(x => x.section === 'gallery');

  if (gallery.length) {
    document.getElementById('galleryList').innerHTML =
      gallery.map(x => card(x)).join('');
  }
}

loadPublicContent();

// NAVBAR MOBILE
const toggle = document.getElementById('menuToggle');
const links = document.getElementById('navLinks');

toggle.addEventListener('click', () => {
  const open = links.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});

links.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    links.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  });
});
