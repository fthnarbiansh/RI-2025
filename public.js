function escapeHtml(text = '') {
  return String(text).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}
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
  const isPerson = extra === 'person';
  const isAnnouncement = extra === 'announcement';

  let photo = '';

  // FOTO ANGGOTA
  if (isPerson) {
    photo = item.data?.foto
      ? `
        <img
          class="member-photo"
          src="${esc(item.data.foto)}"
          alt="Foto ${esc(item.title)}"
          loading="lazy"
        >
      `
      : `
        <div class="member-photo-placeholder">
          <span>👤</span>
          <small>orangnya belum foto</small>
        </div>
      `;
  }

  // FOTO INFORMASI
  if (isAnnouncement && item.data?.foto) {
    photo = `
      <img
        class="announcement-photo"
        src="${esc(item.data.foto)}"
        alt="${esc(item.title)}"
        loading="lazy"
        onclick="openAnnouncementPhoto(this.src)"
      >
    `;
  }

  return `
    <article class="data-card ${extra}">
      ${photo}
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.body || '')}</p>
    </article>
  `;
}
function openAnnouncementPhoto(src) {
  const viewer = document.getElementById('photoViewer');
  const image = document.getElementById('photoViewerImage');

  image.src = src;
  viewer.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closePhotoViewer() {
  document.getElementById('photoViewer').classList.remove('active');
  document.body.style.overflow = '';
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

   const images = item.data?.images ||
               item.data?.gambar ||
               item.data?.foto ||
               [];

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
        <img
          src="${esc(url)}"
          alt="Dokumentasi informasi"
          onclick="openAnnouncementPhoto(this.src)"
        >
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
const structures = items.filter(x => x.section === 'structure');

const core = structures
  .filter(x => x.data?.group === 'core')
  .sort((a, b) => (a.data?.order || 0) - (b.data?.order || 0));

const courses = structures
  .filter(x => x.data?.group === 'course')
  .sort((a, b) => (a.data?.order || 0) - (b.data?.order || 0));

const hasStructuredData = core.length >= 4 && courses.length >= 8;

if (hasStructuredData) {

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

const dayOrder = {
  'senin': 1,
  'selasa': 2,
  'rabu': 3,
  'kamis': 4,
  'jumat': 5,
  'sabtu': 6,
  'minggu': 7
};

schedules.sort((a, b) => {
  const dayA = dayOrder[(a.data?.hari || '').toLowerCase()] || 99;
  const dayB = dayOrder[(b.data?.hari || '').toLowerCase()] || 99;

  if (dayA !== dayB) return dayA - dayB;

  const timeA = (a.data?.waktu || '').match(/\d{1,2}[.:]\d{2}/);
  const timeB = (b.data?.waktu || '').match(/\d{1,2}[.:]\d{2}/);

  const minutesA = timeA
    ? Number(timeA[0].replace('.', ':').split(':')[0]) * 60 +
      Number(timeA[0].replace('.', ':').split(':')[1])
    : 0;

  const minutesB = timeB
    ? Number(timeB[0].replace('.', ':').split(':')[0]) * 60 +
      Number(timeB[0].replace('.', ':').split(':')[1])
    : 0;

  return minutesA - minutesB;
});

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
  // PENCARIAN ANGGOTA
const memberSearch = document.getElementById('memberSearch');

if (memberSearch) {
  memberSearch.addEventListener('input', () => {
    const keyword = memberSearch.value.toLowerCase().trim();

    document.querySelectorAll('#memberList .data-card').forEach(card => {
      const name = card.querySelector('h3')?.textContent.toLowerCase() || '';
      card.style.display = name.includes(keyword) ? '' : 'none';
    });
  });
}


  // GALERI
  const gallery = items.filter(x => x.section === 'gallery' && x.published);
  console.log('DATA GALERI:', gallery);

if (gallery.length) {
  document.getElementById('galleryList').innerHTML = gallery.map((item, index) => {
    const images = item.data?.images || [];

    return `
      <article class="gallery-album">
        <div class="gallery-slider" data-index="${index}">
          ${images.map((url, i) => `
            <img
              src="${url}"
              class="gallery-photo ${i === 0 ? 'active' : ''}"
              alt="${item.title}"
              loading="lazy"
            >
          `).join('')}

          ${images.length > 1 ? `
            <button class="gallery-prev" type="button" aria-label="Foto sebelumnya">❮</button>
            <button class="gallery-next" type="button" aria-label="Foto berikutnya">❯</button>
          ` : ''}
        </div>

        <div class="gallery-info">
          <h3>${escapeHtml(item.title)}</h3>
          <small>${escapeHtml(item.data?.tanggal || '')}</small>
          <p>${escapeHtml(item.body || '')}</p>
        </div>
      </article>
    `;
  }).join('');

  // KONTROL SLIDESHOW GALERI
  document.querySelectorAll('.gallery-slider').forEach(slider => {
    const photos = slider.querySelectorAll('.gallery-photo');
    const prev = slider.querySelector('.gallery-prev');
    const next = slider.querySelector('.gallery-next');

    if (photos.length <= 1) return;

    let currentIndex = 0;

    function showPhoto(index) {
      photos[currentIndex].classList.remove('active');

      currentIndex = (index + photos.length) % photos.length;

      photos[currentIndex].classList.add('active');
    }

    // Tombol foto sebelumnya
    prev?.addEventListener('click', () => {
      showPhoto(currentIndex - 1);
    });

    // Tombol foto berikutnya
    next?.addEventListener('click', () => {
      showPhoto(currentIndex + 1);
    });

    // Pergantian otomatis setiap 4 detik
    setInterval(() => {
      showPhoto(currentIndex + 1);
    }, 4000);
  });
// LIGHTBOX GALERI
const lightbox = document.getElementById('galleryLightbox');
const lightboxImage = document.getElementById('lightboxImage');
const closeLightbox = document.querySelector('.lightbox-close');
const prevLightbox = document.querySelector('.lightbox-prev');
const nextLightbox = document.querySelector('.lightbox-next');

let lightboxPhotos = [];
let lightboxIndex = 0;

// Tampilkan foto berdasarkan index
function showLightboxPhoto(index) {
  lightboxIndex = (index + lightboxPhotos.length) % lightboxPhotos.length;

  lightboxImage.src = lightboxPhotos[lightboxIndex].src;
  lightboxImage.alt = lightboxPhotos[lightboxIndex].alt;
}

// Klik foto untuk membuka lightbox
document.querySelectorAll('.gallery-photo').forEach(photo => {
  photo.addEventListener('click', () => {
    const slider = photo.closest('.gallery-slider');

    lightboxPhotos = Array.from(
      slider.querySelectorAll('.gallery-photo')
    );

    lightboxIndex = lightboxPhotos.indexOf(photo);

    showLightboxPhoto(lightboxIndex);
    lightbox.hidden = false;

    requestAnimationFrame(() => {
      lightbox.classList.add('show');
    });
  });
});

// Foto sebelumnya
prevLightbox.addEventListener('click', () => {
  showLightboxPhoto(lightboxIndex - 1);
});

// Foto berikutnya
nextLightbox.addEventListener('click', () => {
  showLightboxPhoto(lightboxIndex + 1);
});

// Tutup lightbox
function hideLightbox() {
  lightbox.classList.remove('show');

  setTimeout(() => {
    lightbox.hidden = true;
    lightboxImage.src = '';
  }, 300);
}

closeLightbox.addEventListener('click', hideLightbox);

// Klik area gelap
lightbox.addEventListener('click', event => {
  if (event.target === lightbox) {
    hideLightbox();
  }
});
}
}


loadPublicContent();
// SISTEM PINDAH HALAMAN
// SISTEM PINDAH HALAMAN
const pageIds = [
  'profil',
  'struktur',
  'informasi',
  'jadwal',
  'anggota',
  'galeri'
];

function showPage(pageId) {
  pageIds.forEach(id => {
    const page = document.getElementById(id);

    if (!page) return;

    page.classList.remove('page-enter');
    page.hidden = id !== pageId;
  });

  const activePage = document.getElementById(pageId);

  if (activePage) {
    void activePage.offsetWidth;
    activePage.classList.add('page-enter');
  }

  window.scrollTo(0, 0);
}

// HALAMAN PERTAMA
showPage('profil');

// NAVIGASI SEMUA MENU
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    const pageId = link.getAttribute('href').substring(1);

    if (pageIds.includes(pageId)) {
      event.preventDefault();
      showPage(pageId);
    }
  });
});

// MOBILE SIDEBAR
const toggle = document.getElementById('menuToggle');
const links = document.getElementById('navLinks');
const closeBtn = document.getElementById('menuClose');
const overlay = document.getElementById('navOverlay');

function openMenu() {
  links.classList.add('open');
  overlay.classList.add('active');
  toggle.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

function closeMenu() {
  links.classList.remove('open');
  overlay.classList.remove('active');
  toggle.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}
toggle.addEventListener('click', openMenu);
closeBtn.addEventListener('click', closeMenu);
overlay.addEventListener('click', closeMenu);

links.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', closeMenu);
});