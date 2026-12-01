const unsikaCoords = {
    'Kampus UNSIKA 1': [-6.3235, 107.3065],
    'Fasilkom UNSIKA': [-6.3242, 107.3058],
    'Kampus UNSIKA 2': [-6.3310, 107.2985],
    'Perumnas Telukjambe': [-6.3285, 107.2890],
    'Galuh Mas Karawang': [-6.3195, 107.2925],
    'Stasiun Karawang': [-6.3053, 107.3002],
    'Remote': [-6.3235, 107.3065]
};

let currentUser = null;
let allGigsCache = [];
let trackedGig = null;

let forumMode = 'request';
let forumCategory = 'Semua';

let draftCoords = {
    lat_awal: -6.3235,
    lng_awal: 107.3065,
    lat_tujuan: -6.3310,
    lng_tujuan: 107.2985
};

let pinTarget = 'awal';

let currentChat = {
    gig_id: 0,
    partner_nama: '',
    partner_email: '',
    kategori: '',
    judul: ''
};

let modalMapInstance = null;
let trackDetailMapInstance = null;
let etaInterval = null;
let chatPollInterval = null;
let activeOrderId = null;

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ================= WAKTU BERJALAN REAL-TIME =================
function startLiveClock() {
    const updateClock = () => {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        const el = document.getElementById('live-clock');
        if (el) el.textContent = `${hh}:${mm}:${ss}`;
    };
    updateClock();
    setInterval(updateClock, 1000);
}

function startEtaCountdown(totalSeconds = 240) {
    if (etaInterval) clearInterval(etaInterval);
    let remaining = totalSeconds;

    const tick = () => {
        const etaEl = document.getElementById('active-eta');
        const statusEl = document.getElementById('active-status');
        const trackEtaEl = document.getElementById('track-eta-text');

        const mins = String(Math.floor(Math.max(0, remaining) / 60)).padStart(2, '0');
        const secs = String(Math.max(0, remaining) % 60).padStart(2, '0');

        if (remaining <= 0) {
            if (etaEl) etaEl.textContent = '00:00 (Tiba!)';
            if (statusEl) statusEl.textContent = 'Driver sudah tiba di titik jemput';
            if (trackEtaEl) trackEtaEl.textContent = 'Driver tiba di lokasi';
            clearInterval(etaInterval);
            return;
        }

        if (etaEl) etaEl.textContent = `${mins}:${secs} menit`;
        if (trackEtaEl) trackEtaEl.textContent = `Estimasi ${mins}:${secs} menit`;
        remaining--;
    };

    tick();
    etaInterval = setInterval(tick, 1000);
}

function getCurrentTimeLabel() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
}

function formatRelativeTime(timestampStr) {
    if (!timestampStr) return '5 menit yang lalu';
    const created = new Date(timestampStr.replace(' ', 'T'));
    const diffSec = Math.floor((new Date() - created) / 1000);
    if (isNaN(diffSec) || diffSec < 60) return '1 menit yang lalu';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} menit yang lalu`;
    const diffHour = Math.floor(diffMin / 60);
    return `${diffHour} jam yang lalu`;
}

function getCategoryIcon(kategori) {
    if (kategori === 'UG-Food') return '🍔';
    if (kategori === 'UG-Help') return '🤝';
    if (kategori === 'UG-Tutor') return '📖';
    if (kategori === 'UG-Design') return '🎨';
    return '🛵';
}

function getCategoryThumbBg(kategori) {
    if (kategori === 'UG-Design') return 'thumb-purple';
    if (kategori === 'UG-Ride') return 'thumb-pink';
    if (kategori === 'UG-Tutor') return 'thumb-yellow';
    if (kategori === 'UG-Food') return 'thumb-peach';
    return 'thumb-lilac';
}

function stopChatPolling() {
    if (chatPollInterval) {
        clearInterval(chatPollInterval);
        chatPollInterval = null;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    startLiveClock();

    setTimeout(async () => {
        try {
            const res = await fetch('api.php?action=check_session');
            const data = await res.json();
            if (data.status === 'success' && data.user) {
                currentUser = data.user;
                masukAplikasi();
                return;
            }
        } catch (err) {}
        goScreen('screen-welcome');
    }, 1800);

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const kw = e.target.value.trim().toLowerCase();
            document.querySelectorAll('.gig-card, .dm-row, .riwayat-card, .proses-card-wrap, .forum-item-card').forEach((card) => {
                card.style.display = card.textContent.toLowerCase().includes(kw) ? '' : 'none';
            });
        });
    }
});

// ================= LOGIN & LOGOUT =================
document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = document.getElementById('login-nama').value.trim();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-pass').value;
    const errEl = document.getElementById('login-error');

    if (!email.endsWith('@student.unsika.ac.id')) {
        errEl.classList.remove('hidden');
        return;
    }
    errEl.classList.add('hidden');

    try {
        const res = await fetch('api.php?action=login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nama, email, password })
        });
        const data = await res.json();
        if (data.status === 'success') {
            currentUser = data.user;
            masukAplikasi();
        } else {
            alert(data.message);
        }
    } catch (err) {
        alert('Gagal terhubung ke server PHP. Pastikan Apache & MySQL di XAMPP aktif.');
    }
});

async function handleGoogleCredentialResponse(response) {
    if (!response || !response.credential) {
        alert('Gagal mendapatkan token dari Google.');
        return;
    }

    try {
        const res = await fetch('api.php?action=google_login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential })
        });
        const data = await res.json();

        if (data.status === 'success') {
            currentUser = data.user;
            masukAplikasi();
        } else {
            alert(data.message);
        }
    } catch (err) {
        alert('Gagal memverifikasi akun Google ke server PHP.');
    }
}

async function logoutNow() {
    if (!confirm('Keluar dari akun UnsiGigs sekarang?')) return;
    try {
        await fetch('api.php?action=logout');
    } catch (err) {}
    currentUser = null;
    activeOrderId = null;
    trackedGig = null;
    stopChatPolling();
    if (etaInterval) clearInterval(etaInterval);
    document.getElementById('active-order').classList.add('hidden');
    document.getElementById('form-login').reset();
    goScreen('screen-welcome');
}

function masukAplikasi() {
    syncProfileUI();
    goScreen('screen-main');
    switchTab('home');
}

function goScreen(targetId) {
    document.querySelectorAll('.screen').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });

    const target = document.getElementById(targetId);
    if (target) {
        target.classList.remove('hidden');
        target.classList.add('active');
    }
}

function switchTab(tabName) {
    stopChatPolling();
    document.getElementById('main-top-bar').classList.remove('hidden');

    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });

    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const targetView = document.getElementById('tab-' + tabName);
    const targetNav = document.getElementById('nav-' + tabName);
    if (targetView) {
        targetView.classList.remove('hidden');
        targetView.classList.add('active');
    }
    if (targetNav) {
        targetNav.classList.add('active');
    }

    if (tabName === 'orders' || tabName === 'home' || tabName === 'forum' || tabName === 'chats') {
        loadGigs('');
    }
}

// ================= HALAMAN PROFIL (DETAIL, EDIT, TENTANG, BANTUAN) =================
function renderAvatarBox(containerId, fotoUrl) {
    const box = document.getElementById(containerId);
    if (!box) return;
    if (fotoUrl) {
        box.innerHTML = `<img src="${escapeHtml(fotoUrl)}" alt="Foto Profil">`;
    } else {
        box.innerHTML = `<span class="avatar-silhouette">👤</span>`;
    }
}

function syncProfileUI() {
    if (!currentUser) return;
    const topBtn = document.getElementById('btn-user-profile');
    if (topBtn) {
        topBtn.innerHTML = currentUser.foto
            ? `<img src="${escapeHtml(currentUser.foto)}" alt="Avatar" class="top-avatar-img">`
            : '👤';
    }

    document.getElementById('prof-display-name').textContent = currentUser.nama || 'Mahasiswa';
    document.getElementById('prof-display-username').textContent = currentUser.username || ('@' + currentUser.email.split('@')[0]);
    renderAvatarBox('prof-display-avatar', currentUser.foto);
    renderAvatarBox('edit-avatar-preview', currentUser.foto);

    document.getElementById('edit-nama').value = currentUser.nama || '';
    document.getElementById('edit-username').value = currentUser.username || ('@' + currentUser.email.split('@')[0]);
    document.getElementById('edit-bio').value = currentUser.bio || '';
    document.getElementById('edit-email').value = currentUser.email || '';
    document.getElementById('edit-nohp').value = currentUser.no_hp || '';
}

function openProfilePage() {
    stopChatPolling();
    syncProfileUI();
    document.getElementById('main-top-bar').classList.add('hidden');

    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const profView = document.getElementById('tab-profile');
    profView.classList.remove('hidden');
    profView.classList.add('active');
}

function openProfileSubpage(sub) {
    document.getElementById('main-top-bar').classList.add('hidden');
    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });

    const target = document.getElementById('tab-profile-' + sub);
    if (target) {
        target.classList.remove('hidden');
        target.classList.add('active');
    }
}

function previewProfilePhoto(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        const box = document.getElementById('edit-avatar-preview');
        box.innerHTML = `<img src="${e.target.result}" alt="Preview">`;
    };
    reader.readAsDataURL(file);
}

document.getElementById('form-edit-profile').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const formData = new FormData();
    formData.append('nama', document.getElementById('edit-nama').value.trim());
    formData.append('username', document.getElementById('edit-username').value.trim());
    formData.append('bio', document.getElementById('edit-bio').value.trim());
    formData.append('no_hp', document.getElementById('edit-nohp').value.trim());

    const fotoInput = document.getElementById('edit-foto-input');
    if (fotoInput.files.length > 0) {
        formData.append('foto', fotoInput.files[0]);
    }

    try {
        const res = await fetch('api.php?action=update_profile', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (data.status === 'success') {
            currentUser = data.user;
            syncProfileUI();
            alert('Profil berhasil disimpan!');
            openProfilePage();
        } else {
            alert(data.message);
        }
    } catch (err) {
        alert('Gagal menyimpan perubahan profil.');
    }
});

function onHelpFileSelected(event) {
    const file = event.target.files[0];
    const lbl = document.getElementById('help-upload-label');
    lbl.textContent = file ? `Lampiran dipilih: ${file.name}` : 'Upload lampiran bukti';
}

document.getElementById('form-help').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const formData = new FormData();
    formData.append('judul', document.getElementById('help-judul').value.trim());
    formData.append('keluhan', document.getElementById('help-keluhan').value.trim());

    const fileInput = document.getElementById('help-lampiran');
    if (fileInput.files.length > 0) {
        formData.append('lampiran', fileInput.files[0]);
    }

    try {
        const res = await fetch('api.php?action=submit_help', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (data.status === 'success') {
            alert('Laporan bantuan berhasil dikirim! Tim UnsiGigs akan segera menindaklanjuti.');
            document.getElementById('form-help').reset();
            document.getElementById('help-upload-label').textContent = 'Upload lampiran bukti';
            openProfilePage();
        } else {
            alert(data.message);
        }
    } catch (err) {
        alert('Gagal mengirim laporan bantuan.');
    }
});

// ================= ORDERS SUBTABS =================
function switchOrderSubtab(mode) {
    const btnRiwayat = document.getElementById('order-tab-riwayat');
    const btnProses = document.getElementById('order-tab-proses');
    const viewRiwayat = document.getElementById('order-view-riwayat');
    const viewProses = document.getElementById('order-view-proses');

    if (mode === 'riwayat') {
        btnRiwayat.classList.add('active');
        btnProses.classList.remove('active');
        viewRiwayat.classList.remove('hidden');
        viewProses.classList.add('hidden');
    } else {
        btnProses.classList.add('active');
        btnRiwayat.classList.remove('active');
        viewProses.classList.remove('hidden');
        viewRiwayat.classList.add('hidden');
    }
}

// ================= DETAIL "LACAK" =================
function openTrackDetail(gigObj = null) {
    stopChatPolling();
    const targetGig = gigObj || trackedGig;
    if (!targetGig) {
        alert('Belum ada order aktif untuk dilacak.');
        return;
    }
    trackedGig = targetGig;

    document.getElementById('main-top-bar').classList.add('hidden');

    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const detailView = document.getElementById('tab-track-detail');
    detailView.classList.remove('hidden');
    detailView.classList.add('active');
    document.getElementById('nav-orders').classList.add('active');

    document.getElementById('track-label-awal').textContent = targetGig.lokasi_awal || 'Kampus UNSIKA 1';
    document.getElementById('track-label-tujuan').textContent = targetGig.lokasi_tujuan !== '-' ? targetGig.lokasi_tujuan : 'Kampus UNSIKA 2';
    document.getElementById('track-icon').textContent = getCategoryIcon(targetGig.kategori);
    document.getElementById('track-kategori').textContent = targetGig.kategori;
    document.getElementById('track-judul').textContent = targetGig.jenis_motor || targetGig.judul;

    const isAccepted = targetGig.status === 'accepted';
    const isMine = currentUser && targetGig.pemesan_email === currentUser.email;
    const partnerNama = isMine
        ? (targetGig.mitra_nama || 'Menunggu Driver...')
        : targetGig.pemesan;
    const partnerEmail = isMine ? targetGig.mitra_email : targetGig.pemesan_email;

    document.getElementById('track-driver-name').textContent = partnerNama;
    document.getElementById('track-plate').textContent = isAccepted
        ? (targetGig.plat_nomor || 'T-1234-XXX')
        : 'MENUNGGU MITRA';
    if (!isAccepted) {
        document.getElementById('track-eta-text').textContent = 'Menunggu driver menerima';
    }

    const chatBtn = document.getElementById('track-chat-btn');
    if (isAccepted && partnerEmail) {
        chatBtn.classList.remove('hidden');
        chatBtn.onclick = () => openChatRoom(targetGig.id, partnerNama, partnerEmail, targetGig.kategori, targetGig.judul);
    } else {
        chatBtn.classList.add('hidden');
    }

    const cancelBtn = document.getElementById('track-cancel-btn');
    const finishBtn = document.getElementById('track-finish-btn');

    cancelBtn.onclick = () => cancelGigOrder(targetGig.id);
    finishBtn.onclick = () => completeGigOrder(targetGig.id);

    if (isAccepted) {
        cancelBtn.classList.add('hidden');
        finishBtn.classList.remove('hidden');
    } else {
        cancelBtn.classList.remove('hidden');
        finishBtn.classList.add('hidden');
    }

    requestAnimationFrame(() => {
        setTimeout(() => {
            const c1 = [parseFloat(targetGig.lat_awal) || -6.3235, parseFloat(targetGig.lng_awal) || 107.3065];
            const c2 = [parseFloat(targetGig.lat_tujuan) || -6.3310, parseFloat(targetGig.lng_tujuan) || 107.2985];
            if (!trackDetailMapInstance) {
                trackDetailMapInstance = createBaseMap('track-detail-map', c1, 14);
            }
            trackDetailMapInstance.invalidateSize(true);
            renderRouteByCoords(trackDetailMapInstance, c1, targetGig.lokasi_awal, c2, targetGig.lokasi_tujuan);
        }, 200);
    });
}

// ================= FORUM INTERFACE =================
function switchForumMode(mode) {
    forumMode = mode;
    document.getElementById('forum-mode-pundi').classList.toggle('active', mode === 'request');
    document.getElementById('forum-mode-panggil').classList.toggle('active', mode === 'offer');
    renderForumFeed();
}

function filterForumCat(cat, btnEl) {
    forumCategory = cat;
    document.querySelectorAll('#forum-cat-bar .cat-tab').forEach((b) => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    renderForumFeed();
}

function renderForumFeed() {
    const listBox = document.getElementById('forum-feed-list');
    if (!listBox) return;

    const filtered = allGigsCache.filter((g) => {
        const tipe = g.tipe_post || 'request';
        const matchMode = tipe === forumMode;
        const matchCat = forumCategory === 'Semua' || g.kategori === forumCategory;
        return g.status === 'open' && matchMode && matchCat;
    });

    if (filtered.length === 0) {
        const emptyTitle = forumMode === 'request'
            ? 'Belum Ada Permintaan di Cari Pundi Rupiah'
            : 'Belum Ada Jasa di Panggil Jasa';
        listBox.innerHTML = `
            <div class="empty-state-box" style="margin: 12px 0;">
                <h4>${emptyTitle}</h4>
                <p>Klik tombol <strong>+</strong> di bawah untuk memposting kebutuhan atau menawarkan jasamu.</p>
            </div>
        `;
        return;
    }

    listBox.innerHTML = '';
    filtered.forEach((item) => {
        const gid = Number(item.id);
        const thumbClass = getCategoryThumbBg(item.kategori);
        const clickHandler = forumMode === 'offer'
            ? `openServiceDetail(${gid})`
            : `openRequestDetail(${gid})`;

        listBox.innerHTML += `
            <div class="forum-item-card" onclick="${clickHandler}">
                <div class="forum-item-thumb ${thumbClass}">
                    <span class="forum-thumb-emoji">${getCategoryIcon(item.kategori)}</span>
                    <small>${escapeHtml(item.kategori)}</small>
                </div>
                <div class="forum-item-body">
                    <h4>${escapeHtml(item.judul)}</h4>
                    <div class="forum-item-meta">
                        <span>💲 Rp ${Number(item.harga).toLocaleString('id-ID')}</span>
                        <span>📍 ${escapeHtml(item.lokasi_awal || 'Kampus 1 UNSIKA')}</span>
                    </div>
                </div>
                <div class="forum-item-right">
                    <span class="badge-open-pill">Open</span>
                    <small>${escapeHtml(formatRelativeTime(item.created_at))}</small>
                </div>
            </div>
        `;
    });
}

// ================= DETAIL PENAWARAN JASA =================
function openServiceDetail(gigId) {
    const item = allGigsCache.find((g) => Number(g.id) === Number(gigId));
    if (!item) return;

    document.getElementById('main-top-bar').classList.remove('hidden');
    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });

    const view = document.getElementById('tab-service-detail');
    view.classList.remove('hidden');
    view.classList.add('active');

    document.getElementById('sd-kategori').textContent = item.kategori;
    document.getElementById('sd-judul').textContent = item.judul;
    document.getElementById('sd-provider-name').textContent = item.pemesan;
    document.getElementById('sd-harga').textContent = 'Rp ' + Number(item.harga).toLocaleString('id-ID');
    document.getElementById('sd-eta').textContent = '5 menit';
    document.getElementById('sd-lokasi').textContent = item.lokasi_awal || 'Kampus 1 UNSIKA';

    let descExtra = item.deskripsi || 'Layanan cepat dan terpercaya di lingkungan UNSIKA.';
    if (item.kategori === 'UG-Ride' && (item.plat_nomor || item.jenis_motor)) {
        descExtra += ` | Kendaraan: ${item.jenis_motor || '-'} (${item.plat_nomor || '-'})`;
    }
    document.getElementById('sd-deskripsi').textContent = descExtra;

    const isMine = currentUser && item.pemesan_email === currentUser.email;
    const chatBtn = document.getElementById('sd-chat-btn');
    const orderBtn = document.getElementById('sd-order-btn');

    if (isMine) {
        chatBtn.classList.add('hidden');
        orderBtn.textContent = 'Ini Jasa Milikmu';
        orderBtn.disabled = true;
    } else {
        chatBtn.classList.remove('hidden');
        chatBtn.onclick = () => openChatRoom(item.id, item.pemesan, item.pemesan_email, item.kategori, item.judul);
        orderBtn.disabled = false;
        orderBtn.textContent = 'Pesan Sekarang';
        orderBtn.onclick = async () => {
            await acceptGigOrder(item.id);
            switchTab('orders');
        };
    }
}

// ================= DETAIL REQUEST & BID SEKARANG =================
function openRequestDetail(gigId) {
    const item = allGigsCache.find((g) => Number(g.id) === Number(gigId));
    if (!item) return;

    document.getElementById('main-top-bar').classList.add('hidden');
    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });

    const view = document.getElementById('tab-request-detail');
    view.classList.remove('hidden');
    view.classList.add('active');

    const gross = Number(item.harga) || 0;
    const net = Math.round(gross * 0.85);

    document.getElementById('rd-kategori').textContent = item.kategori;
    document.getElementById('rd-judul').textContent = item.judul;
    document.getElementById('rd-harga').textContent = 'Rp ' + gross.toLocaleString('id-ID');
    document.getElementById('rd-jadwal').textContent = item.created_at ? item.created_at.slice(0, 10) : 'Hari ini';
    document.getElementById('rd-lokasi').textContent = item.lokasi_awal || 'Remote';
    document.getElementById('rd-lokasi-sub').textContent = item.lokasi_tujuan && item.lokasi_tujuan !== '-' ? `Tujuan: ${item.lokasi_tujuan}` : 'Area UNSIKA';
    document.getElementById('rd-pemesan').textContent = item.pemesan;
    document.getElementById('rd-deskripsi').textContent = item.deskripsi || 'Mengikuti aturan yang ada biar tidak salah yaa';
    document.getElementById('rd-net-income').textContent = 'Rp ' + net.toLocaleString('id-ID');

    const isMine = currentUser && item.pemesan_email === currentUser.email;
    const bidBtn = document.getElementById('rd-bid-btn');

    if (isMine) {
        bidBtn.textContent = 'Order Milikmu Sendiri';
        bidBtn.disabled = true;
    } else {
        bidBtn.disabled = false;
        bidBtn.textContent = '⚡ Bid Sekarang!';
        bidBtn.onclick = async () => {
            await acceptGigOrder(item.id);
            switchTab('orders');
        };
    }
}

function copyRequestDesc() {
    const text = document.getElementById('rd-deskripsi').textContent;
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text);
        alert('Deskripsi disalin!');
    }
}

// ================= HALAMAN POSTING HUB, GIG SAYA & ORDER JASA =================
function openPostingHub() {
    stopChatPolling();
    document.getElementById('main-top-bar').classList.remove('hidden');

    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const hub = document.getElementById('tab-posting-hub');
    hub.classList.remove('hidden');
    hub.classList.add('active');
}

async function openMyPostsPage(type) {
    stopChatPolling();
    document.getElementById('main-top-bar').classList.remove('hidden');

    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const targetId = type === 'gigs' ? 'tab-my-gigs' : 'tab-my-requests';
    const targetEl = document.getElementById(targetId);
    targetEl.classList.remove('hidden');
    targetEl.classList.add('active');

    await loadGigs('');
    renderMyPostsList(type);
}

function renderMyPostsList(type) {
    if (!currentUser) return;
    const isGigOffer = (type === 'gigs');
    const container = document.getElementById(isGigOffer ? 'my-gigs-content' : 'my-requests-content');
    if (!container) return;

    const targetTipe = isGigOffer ? 'offer' : 'request';
    const myItems = allGigsCache.filter((g) => {
        const tipe = g.tipe_post || 'request';
        return g.pemesan_email === currentUser.email && tipe === targetTipe;
    });

    if (myItems.length === 0) {
        const emptyText = isGigOffer ? 'belum ada gig yang ter upload' : 'belum order jasa nih';
        const btnText   = isGigOffer ? 'Yuk upload gig sekarang' : 'yuk mulai menggunakan jasa!';
        const nextMode  = isGigOffer ? 'offer' : 'request';

        container.innerHTML = `
            <div class="my-empty-box">
                <div class="box-illustration">📦</div>
                <p>${emptyText}</p>
                <button type="button" class="btn-primary" onclick="openOrderModal('UG-Ride', '${nextMode}')">${btnText}</button>
            </div>
        `;
        return;
    }

    container.innerHTML = '<div class="forum-feed-list"></div>';
    const listWrap = container.querySelector('.forum-feed-list');

    myItems.forEach((item) => {
        const gid = Number(item.id);
        const thumbClass = getCategoryThumbBg(item.kategori);
        const statusLabel = item.status === 'open' ? 'Open' : (item.status === 'accepted' ? 'Proses' : 'Selesai');
        const clickFn = isGigOffer ? `openServiceDetail(${gid})` : `openRequestDetail(${gid})`;

        listWrap.innerHTML += `
            <div class="forum-item-card" onclick="${clickFn}">
                <div class="forum-item-thumb ${thumbClass}">
                    <span class="forum-thumb-emoji">${getCategoryIcon(item.kategori)}</span>
                    <small>${escapeHtml(item.kategori)}</small>
                </div>
                <div class="forum-item-body">
                    <h4>${escapeHtml(item.judul)}</h4>
                    <div class="forum-item-meta">
                        <span>💲 Rp ${Number(item.harga).toLocaleString('id-ID')}</span>
                        <span>📍 ${escapeHtml(item.lokasi_awal || 'Remote')}</span>
                    </div>
                </div>
                <div class="forum-item-right">
                    <span class="badge-open-pill">${statusLabel}</span>
                    <small>${escapeHtml(formatRelativeTime(item.created_at))}</small>
                </div>
            </div>
        `;
    });
}

// ================= PETA LEAFLET & HALAMAN POSTING GIG / TAWARKAN JASA =================
function createBaseMap(containerId, center = [-6.3235, 107.3065], zoom = 14) {
    const map = L.map(containerId, { zoomControl: false }).setView(center, zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 19
    }).addTo(map);
    return map;
}

function createColoredPin(colorHex) {
    return L.divIcon({
        className: 'custom-pin',
        html: `<div style="width:18px;height:18px;background:${colorHex};border:3px solid #fff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
    });
}

async function renderRouteByCoords(mapObj, c1, label1, c2, label2) {
    mapObj.eachLayer((layer) => {
        if (layer instanceof L.Marker || layer instanceof L.Polyline) {
            mapObj.removeLayer(layer);
        }
    });

    L.marker(c1, { icon: createColoredPin('#D9541E') }).addTo(mapObj).bindPopup('Jemput: ' + escapeHtml(label1));
    L.marker(c2, { icon: createColoredPin('#2B6CB0') }).addTo(mapObj).bindPopup('Tujuan: ' + escapeHtml(label2));

    try {
        const url = `https://router.project-osrm.org/route/v1/driving/${c1[1]},${c1[0]};${c2[1]},${c2[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.routes && data.routes.length > 0) {
            const coords = data.routes[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]);
            const routeLine = L.polyline(coords, { color: '#D9541E', weight: 5, opacity: 0.9 }).addTo(mapObj);
            mapObj.fitBounds(routeLine.getBounds(), { padding: [55, 55] });
            return;
        }
    } catch (err) {}

    const fallbackLine = L.polyline([c1, c2], { color: '#D9541E', weight: 4, dashArray: '6, 6' }).addTo(mapObj);
    mapObj.fitBounds(fallbackLine.getBounds(), { padding: [55, 55] });
}

function setPinTarget(target) {
    pinTarget = target;
    document.getElementById('pin-mode-awal').classList.toggle('active', target === 'awal');
    document.getElementById('pin-mode-tujuan').classList.toggle('active', target === 'tujuan');
}

function onSelectLocationChange(which) {
    const sel = document.getElementById(which === 'awal' ? 'lokasi-awal' : 'lokasi-tujuan').value;
    if (unsikaCoords[sel]) {
        if (which === 'awal') {
            draftCoords.lat_awal = unsikaCoords[sel][0];
            draftCoords.lng_awal = unsikaCoords[sel][1];
        } else {
            draftCoords.lat_tujuan = unsikaCoords[sel][0];
            draftCoords.lng_tujuan = unsikaCoords[sel][1];
        }
    }
    updateOrderMap();
}

function resetDraftCoords() {
    document.getElementById('lokasi-awal').value = 'Kampus UNSIKA 1';
    document.getElementById('lokasi-tujuan').value = 'Kampus UNSIKA 2';
    draftCoords = {
        lat_awal: -6.3235,
        lng_awal: 107.3065,
        lat_tujuan: -6.3310,
        lng_tujuan: 107.2985
    };
    setPinTarget('awal');
}

function openOrderModal(kategori = 'UG-Ride', tipePost = 'request') {
    stopChatPolling();
    resetDraftCoords();

    document.getElementById('main-top-bar').classList.remove('hidden');
    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const postView = document.getElementById('tab-post-gig');
    postView.classList.remove('hidden');
    postView.classList.add('active');

    document.getElementById('order-tipe-post').value = tipePost;

    const headerTitle = document.getElementById('post-form-header-title');
    const lblJudul    = document.getElementById('lbl-post-judul');
    const inpJudul    = document.getElementById('order-judul');
    const lblDesk     = document.getElementById('lbl-post-deskripsi');
    const inpDesk     = document.getElementById('order-deskripsi');

    if (tipePost === 'offer') {
        if (headerTitle) headerTitle.textContent = 'Tawarkan jasa';
        lblJudul.textContent = 'Nama Jasa';
        inpJudul.placeholder = 'misal: ready UG-Food Gacoan';
        lblDesk.textContent  = 'Deskripsi jasa';
        inpDesk.placeholder  = 'jelasin apa yang bisa kamu bantu...';
    } else {
        if (headerTitle) headerTitle.textContent = 'Posting gig';
        lblJudul.textContent = 'Judul gig';
        inpJudul.placeholder = 'misal: need help beliin pestisida';
        lblDesk.textContent  = 'Deskripsi Tugas';
        inpDesk.placeholder  = 'jelasin tugasnya disini...';
    }

    selectPostCategory(kategori);
    selectLocationMode('lokasi');
}

function selectPostCategory(kategori) {
    document.getElementById('order-kategori').value = kategori;
    document.querySelectorAll('.cat-pill-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.cat === kategori);
    });

    const tipePost = document.getElementById('order-tipe-post').value;
    const vehicleSec = document.getElementById('ride-vehicle-section');

    if (tipePost === 'offer' && kategori === 'UG-Ride') {
        vehicleSec.classList.remove('hidden');
    } else {
        vehicleSec.classList.add('hidden');
    }
}

function selectLocationMode(mode) {
    document.getElementById('order-loc-mode').value = mode;
    document.getElementById('btn-loc-dilokasi').classList.toggle('active', mode === 'lokasi');
    document.getElementById('btn-loc-remote').classList.toggle('active', mode === 'remote');

    const routeFields = document.getElementById('route-fields');
    if (mode === 'lokasi') {
        routeFields.classList.remove('hidden');
        setTimeout(() => {
            if (!modalMapInstance) {
                modalMapInstance = createBaseMap('modal-map', [-6.3235, 107.3065], 14);
                modalMapInstance.on('click', (e) => {
                    if (pinTarget === 'awal') {
                        draftCoords.lat_awal = e.latlng.lat;
                        draftCoords.lng_awal = e.latlng.lng;
                        document.getElementById('lokasi-awal').value = 'Titik Peta Pilihan';
                    } else {
                        draftCoords.lat_tujuan = e.latlng.lat;
                        draftCoords.lng_tujuan = e.latlng.lng;
                        document.getElementById('lokasi-tujuan').value = 'Titik Peta Pilihan';
                    }
                    updateOrderMap();
                });
            }
            updateOrderMap();
        }, 200);
    } else {
        routeFields.classList.add('hidden');
    }
}

function updateOrderMap() {
    const awal = document.getElementById('lokasi-awal').value;
    const tujuan = document.getElementById('lokasi-tujuan').value;

    if (modalMapInstance) {
        modalMapInstance.invalidateSize(true);
        renderRouteByCoords(
            modalMapInstance,
            [draftCoords.lat_awal, draftCoords.lng_awal],
            awal,
            [draftCoords.lat_tujuan, draftCoords.lng_tujuan],
            tujuan
        );
    }
}

document.getElementById('form-order').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const kategori = document.getElementById('order-kategori').value;
    const tipePost = document.getElementById('order-tipe-post').value;
    const locMode  = document.getElementById('order-loc-mode').value;
    const isLokasi = (locMode === 'lokasi');

    const payload = {
        kategori: kategori,
        tipe_post: tipePost,
        judul: document.getElementById('order-judul').value.trim(),
        deskripsi: document.getElementById('order-deskripsi').value.trim(),
        plat_nomor: (tipePost === 'offer' && kategori === 'UG-Ride') ? document.getElementById('order-plat').value.trim() : '',
        jenis_motor: (tipePost === 'offer' && kategori === 'UG-Ride') ? document.getElementById('order-motor').value.trim() : '',
        lokasi_awal: isLokasi ? document.getElementById('lokasi-awal').value : 'Remote',
        lat_awal: draftCoords.lat_awal,
        lng_awal: draftCoords.lng_awal,
        lokasi_tujuan: isLokasi ? document.getElementById('lokasi-tujuan').value : '-',
        lat_tujuan: draftCoords.lat_tujuan,
        lng_tujuan: draftCoords.lng_tujuan,
        harga: parseInt(document.getElementById('order-harga').value, 10) || 15000
    };

    try {
        const res = await fetch('api.php?action=create_gig', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.status === 'success') {
            document.getElementById('form-order').reset();
            await loadGigs('');
            openMyPostsPage(tipePost === 'offer' ? 'gigs' : 'orders');
        } else {
            alert(data.message);
        }
    } catch (err) {
        alert('Gagal menyimpan data.');
    }
});

async function acceptGigOrder(gigId) {
    if (!currentUser) return;
    try {
        const res = await fetch('api.php?action=accept_gig', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gig_id: gigId })
        });
        const data = await res.json();
        if (data.status === 'success') {
            await loadGigs('');
        } else {
            alert(data.message);
        }
    } catch (err) {
        alert('Gagal memproses order.');
    }
}

async function cancelGigOrder(gigId) {
    if (!confirm('Batalkan pesanan ini?')) return;
    try {
        await fetch('api.php?action=cancel_gig', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gig_id: gigId })
        });
        switchTab('orders');
        switchOrderSubtab('riwayat');
    } catch (err) {}
}

async function completeGigOrder(gigId) {
    try {
        await fetch('api.php?action=complete_gig', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gig_id: gigId })
        });
        switchTab('orders');
        switchOrderSubtab('riwayat');
    } catch (err) {}
}

async function rateGigOrder(gigId, stars) {
    try {
        await fetch('api.php?action=rate_gig', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gig_id: gigId, rating: stars })
        });
        loadGigs('');
    } catch (err) {}
}

function updateActiveOrderBanner(items) {
    const activeBox = document.getElementById('active-order');
    if (!currentUser) {
        activeBox.classList.add('hidden');
        return;
    }

    const myOrder = items.find(
        (g) => (g.status === 'open' || g.status === 'accepted') &&
               (g.pemesan_email === currentUser.email || g.mitra_email === currentUser.email)
    );

    if (!myOrder) {
        activeBox.classList.add('hidden');
        if (etaInterval) clearInterval(etaInterval);
        activeOrderId = null;
        trackedGig = null;
        return;
    }

    trackedGig = myOrder;
    activeBox.classList.remove('hidden');
    document.getElementById('active-tag').textContent = myOrder.kategori;
    document.getElementById('active-desc').textContent = myOrder.jenis_motor || myOrder.judul;

    const isAccepted = myOrder.status === 'accepted';
    const isMine = myOrder.pemesan_email === currentUser.email;
    const partnerNama = isMine ? (myOrder.mitra_nama || 'Mencari Mitra...') : myOrder.pemesan;
    const partnerEmail = isMine ? myOrder.mitra_email : myOrder.pemesan_email;

    document.getElementById('active-driver').textContent = partnerNama;

    if (!isAccepted) {
        if (etaInterval) clearInterval(etaInterval);
        activeOrderId = null;
        document.getElementById('active-art').textContent = '⏳';
        document.getElementById('active-plate').textContent = 'MENUNGGU';
        document.getElementById('active-status').textContent = 'Menunggu Driver Menerima';
        document.getElementById('active-eta-label').textContent = 'status waktu:';
        document.getElementById('active-eta').textContent = 'Belum berjalan';
        document.getElementById('active-chat-btn').classList.add('hidden');
    } else {
        document.getElementById('active-art').textContent = getCategoryIcon(myOrder.kategori);
        document.getElementById('active-plate').textContent = myOrder.plat_nomor || 'T-1234-XXX';
        document.getElementById('active-status').textContent = 'Driver menuju Lokasi';
        document.getElementById('active-eta-label').textContent = 'tiba dalam waktu:';

        const chatBtn = document.getElementById('active-chat-btn');
        chatBtn.classList.remove('hidden');
        chatBtn.onclick = () => openChatRoom(myOrder.id, partnerNama, partnerEmail, myOrder.kategori, myOrder.judul);

        if (activeOrderId !== myOrder.id) {
            activeOrderId = myOrder.id;
            startEtaCountdown(240);
        }
    }
}

function getArcClass(kategori) {
    if (kategori === 'UG-Food') return 'arc-red';
    if (kategori === 'UG-Tutor') return 'arc-yellow';
    if (kategori === 'UG-Design' || kategori === 'UG-Help') return 'arc-green';
    return 'arc-purple';
}

function openChatByGigId(gigId) {
    const item = allGigsCache.find((g) => Number(g.id) === Number(gigId));
    if (!item || !currentUser) return;
    const isMine = item.pemesan_email === currentUser.email;
    const partnerNama = isMine ? item.mitra_nama : item.pemesan;
    const partnerEmail = isMine ? item.mitra_email : item.pemesan_email;
    openChatRoom(item.id, partnerNama, partnerEmail, item.kategori, item.judul);
}

function openTrackByGigId(gigId) {
    const item = allGigsCache.find((g) => Number(g.id) === Number(gigId));
    if (item) openTrackDetail(item);
}

function buildGigCard(item) {
    const arcClass = getArcClass(item.kategori);
    const locLine1 = item.lokasi_awal && item.lokasi_awal !== '-' ? item.lokasi_awal : item.judul;
    const locLine2 = item.lokasi_tujuan && item.lokasi_tujuan !== '-' ? `🎯 ${escapeHtml(item.lokasi_tujuan)}` : '&nbsp;';
    const gid = Number(item.id);

    const isMine = currentUser && item.pemesan_email === currentUser.email;
    const isMyJob = currentUser && item.mitra_email === currentUser.email;

    let actionBtn = '';
    if (item.status === 'open' && !isMine) {
        const detailFn = (item.tipe_post === 'offer') ? `openServiceDetail(${gid})` : `openRequestDetail(${gid})`;
        actionBtn = `<button class="btn-card-action" onclick="${detailFn}">Detail</button>`;
    } else if (item.status === 'open' && isMine) {
        actionBtn = `<span class="btn-card-wait">Menunggu</span>`;
    } else if (item.status === 'accepted' && (isMine || isMyJob)) {
        actionBtn = `<button class="btn-card-action" onclick="openChatByGigId(${gid})">Chat Privat</button>`;
    } else {
        actionBtn = `<span class="btn-card-wait">Berjalan</span>`;
    }

    return `
        <div class="gig-card">
            <div class="corner-arc ${arcClass}">${escapeHtml(item.kategori)}</div>
            <div class="card-user">
                <span class="user-dot">👤</span>
                <div>
                    <strong>${escapeHtml(item.pemesan)}</strong>
                    <small>${item.tipe_post === 'offer' ? 'Tawarkan Jasa' : 'Cari Mitra'}</small>
                </div>
            </div>
            <div class="card-loc">
                <div>🎯 ${escapeHtml(locLine1)}</div>
                <div>${locLine2}</div>
            </div>
            <div class="card-footer">
                <div class="card-price">Rp. ${Number(item.harga).toLocaleString('id-ID')}</div>
                ${actionBtn}
            </div>
        </div>
    `;
}

async function loadGigs(kategori) {
    let items = [];

    try {
        const res = await fetch(`api.php?action=get_gigs&kategori=${encodeURIComponent(kategori)}`);
        const result = await res.json();
        if (result.data) {
            items = result.data;
        }
    } catch (err) {}

    allGigsCache = items;
    updateActiveOrderBanner(items);

    const openAndActive = items.filter((g) => g.status === 'open' || g.status === 'accepted');
    const homeEmpty = document.getElementById('home-empty');
    const staggerWrap = document.getElementById('stagger-wrap');
    const rowTop = document.getElementById('feed-row-top');
    const rowBottom = document.getElementById('feed-row-bottom');

    rowTop.innerHTML = '';
    rowBottom.innerHTML = '';

    if (openAndActive.length === 0) {
        homeEmpty.classList.remove('hidden');
        staggerWrap.classList.add('hidden');
    } else {
        homeEmpty.classList.add('hidden');
        staggerWrap.classList.remove('hidden');

        openAndActive.forEach((item, idx) => {
            const cardHtml = buildGigCard(item);
            if (idx % 2 === 0) {
                rowTop.innerHTML += cardHtml;
            } else {
                rowBottom.innerHTML += cardHtml;
            }
        });
    }

    renderForumFeed();
    renderOrdersSubtabs(items);
    renderPrivateDMList(items);
    renderMyPostsList('gigs');
    renderMyPostsList('orders');
}

// ================= RENDER TAB ORDERS =================
function renderOrdersSubtabs(items) {
    const prosesBox = document.getElementById('orders-proses-list');
    const riwayatBox = document.getElementById('orders-riwayat-list');
    if (!prosesBox || !riwayatBox) return;

    prosesBox.innerHTML = '';
    riwayatBox.innerHTML = '';

    const myActiveOrders = items.filter(
        (g) => (g.status === 'open' || g.status === 'accepted') &&
               currentUser && (g.pemesan_email === currentUser.email || g.mitra_email === currentUser.email)
    );

    const myHistoryOrders = items.filter(
        (g) => (g.status === 'completed' || g.status === 'cancelled') &&
               currentUser && (g.pemesan_email === currentUser.email || g.mitra_email === currentUser.email)
    );

    if (myActiveOrders.length === 0) {
        prosesBox.innerHTML = `
            <div class="empty-state-box" style="margin:0;">
                <h4>Tidak Ada Order Dalam Proses</h4>
                <p>Order yang kamu buat atau terima akan tampil di sini.</p>
            </div>
        `;
    } else {
        myActiveOrders.forEach((item) => {
            const isAccepted = item.status === 'accepted';
            const isMine = item.pemesan_email === currentUser.email;
            const partnerNama = isMine ? (item.mitra_nama || 'Menunggu Driver...') : item.pemesan;
            const partnerEmail = isMine ? item.mitra_email : item.pemesan_email;
            const statusLabel = isAccepted ? 'Estimasi 4 menit' : 'Menunggu driver';
            const gid = Number(item.id);

            const chatBtnHtml = isAccepted && partnerEmail
                ? `<button class="btn-chat-outline" onclick="openChatByGigId(${gid})">Chat 💬</button>`
                : '';

            const finishBtnHtml = isAccepted
                ? `<button class="btn-mini" style="background:#2F855A;" onclick="completeGigOrder(${gid})">Selesai</button>`
                : '';

            prosesBox.innerHTML += `
                <div class="proses-card-wrap">
                    <div class="proses-card" onclick="openTrackByGigId(${gid})" style="cursor:pointer;">
                        <div class="proses-top">
                            <strong>${escapeHtml(item.kategori)}</strong>
                            <span>${statusLabel}</span>
                        </div>
                        <div class="proses-bottom">
                            <div class="proses-driver-info">
                                <strong>${escapeHtml(partnerNama)}</strong>
                                <small>${isAccepted ? escapeHtml(item.plat_nomor || 'T-1234-XXX') : 'MENUNGGU MITRA'}</small>
                                <small>${escapeHtml(item.jenis_motor || item.judul)}</small>
                            </div>
                            <div class="proses-avatar-col">
                                <div class="proses-avatar">👤</div>
                                <div class="stars-orange">★★★★★</div>
                            </div>
                        </div>
                    </div>
                    <div class="proses-btn-row">
                        <button class="btn-cancel-sm" onclick="cancelGigOrder(${gid})">Batalkan Ride</button>
                        ${chatBtnHtml}
                        ${finishBtnHtml}
                        <button class="btn-chat-outline" onclick="openTrackByGigId(${gid})">Lacak Peta</button>
                    </div>
                </div>
            `;
        });
    }

if (myHistoryOrders.length === 0) {
        riwayatBox.innerHTML = `
            <div class="empty-state-box" style="margin:0;">
                <h4>Belum Ada Riwayat Order</h4>
                <p>Order yang telah selesai atau dibatalkan akan tercatat di riwayat ini.</p>
            </div>
        `;
    } else {
        myHistoryOrders.forEach((item) => {
            const currentRating = parseInt(item.rating, 10) || 0;
            const subtitle = item.lokasi_tujuan && item.lokasi_tujuan !== '-'
                ? `${item.lokasi_awal} - ${item.lokasi_tujuan}`
                : item.judul;
            const gid = Number(item.id);
            const tipePost = item.tipe_post || 'request';

            // Tentukan siapa penerima jasa (yang berhak memberi/mengubah ulasan)
            const reviewerEmail = (tipePost === 'offer') ? item.mitra_email : item.pemesan_email;
            const canRate = currentUser && (currentUser.email === reviewerEmail) && (item.status === 'completed');

            const isCreator = currentUser && (item.pemesan_email === currentUser.email);
            const partnerName = isCreator ? (item.mitra_nama || 'Mitra') : item.pemesan;

            let ratingSectionHtml = '';
            if (item.status === 'completed') {
                let starsHtml = '';
                for (let s = 1; s <= 5; s++) {
                    const filled = s <= currentRating ? '★' : '☆';
                    if (canRate) {
                        starsHtml += `<button type="button" class="star-btn ${s <= currentRating ? 'filled' : ''}" onclick="rateGigOrder(${gid}, ${s})" title="Beri ${s} bintang">${filled}</button>`;
                    } else {
                        starsHtml += `<span class="star-static ${s <= currentRating ? 'filled' : ''}">${filled}</span>`;
                    }
                }

                let ratingLabel = '';
                if (canRate) {
                    ratingLabel = currentRating > 0 ? 'Ubah ulasanmu' : 'Beri ulasan';
                } else {
                    ratingLabel = currentRating > 0 ? 'Ulasan diterima' : 'Belum diulas';
                }

                ratingSectionHtml = `
                    <div class="riwayat-rating">
                        <small class="rating-caption">${ratingLabel}</small>
                        <div class="stars-row">${starsHtml}</div>
                    </div>
                `;
            }

            riwayatBox.innerHTML += `
                <div class="riwayat-card">
                    <div class="riwayat-left">
                        <div class="riwayat-icon-box">${getCategoryIcon(item.kategori)}</div>
                        <div class="riwayat-info">
                            <strong>${escapeHtml(item.kategori)}</strong>
                            <small class="riwayat-sub">${escapeHtml(subtitle)}</small>
                            <small class="riwayat-partner">Mitra: ${escapeHtml(partnerName)}</small>
                            <span class="riwayat-status ${item.status === 'cancelled' ? 'status-cancel' : 'status-done'}">
                                ${item.status === 'cancelled' ? 'Dibatalkan' : 'Selesai • Rp ' + Number(item.harga).toLocaleString('id-ID')}
                            </span>
                        </div>
                    </div>
                    ${ratingSectionHtml}
                </div>
            `;
        });
    }
}
function renderPrivateDMList(items) {
    const dmList = document.getElementById('dm-list');
    if (!dmList) return;

    const myPrivateChats = items.filter((item) => {
        if (!currentUser || item.status === 'open') return false;
        return item.pemesan_email === currentUser.email || item.mitra_email === currentUser.email;
    });

    if (myPrivateChats.length === 0) {
        dmList.className = '';
        dmList.innerHTML = `
            <div class="empty-state-box" style="margin: 12px 0;">
                <div class="empty-icon">🔒</div>
                <h4>Belum Ada Chat Privat</h4>
                <p>Chat privat otomatis muncul setelah order kamu diambil driver atau kamu mengambil order mahasiswa lain.</p>
            </div>
        `;
    } else {
        dmList.className = 'dm-list-box';
        dmList.innerHTML = '';
        myPrivateChats.forEach((item) => {
            const isMine = item.pemesan_email === currentUser.email;
            const partnerNama = isMine ? item.mitra_nama : item.pemesan;
            const previewText = item.last_message ? item.last_message : `Order aktif: ${item.judul}`;
            const timeLabel = formatRelativeTime(item.last_chat_time || item.accepted_at);
            const gid = Number(item.id);

            dmList.innerHTML += `
                <div class="dm-row" onclick="openChatByGigId(${gid})">
                    <div class="dm-corner-tag">${escapeHtml(item.kategori)}</div>
                    <div class="dm-avatar">
                        👤
                        <span class="online-dot"></span>
                    </div>
                    <div class="dm-info">
                        <strong>${escapeHtml(partnerNama)}</strong>
                        <span class="dm-time">${escapeHtml(timeLabel)}</span>
                        <div class="dm-preview">${escapeHtml(previewText)}</div>
                    </div>
                </div>
            `;
        });
    }
}

// ================= RUANG OBROLAN PRIVAT =================
function openChatRoom(gigId, partnerNama, partnerEmail, kategori, judul) {
    if (!currentUser || !partnerEmail) return;
    document.getElementById('main-top-bar').classList.remove('hidden');

    currentChat = {
        gig_id: gigId,
        partner_nama: partnerNama,
        partner_email: partnerEmail,
        kategori,
        judul
    };
    document.getElementById('chat-partner').textContent = partnerNama;
    document.getElementById('chat-topic').textContent = `${kategori} • ${judul}`;

    document.querySelectorAll('.tab-view').forEach((el) => {
        el.classList.add('hidden');
        el.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.remove('active'));

    const roomView = document.getElementById('tab-chat-room');
    roomView.classList.remove('hidden');
    roomView.classList.add('active');
    document.getElementById('nav-chats').classList.add('active');

    loadChatMessages();
    stopChatPolling();
    chatPollInterval = setInterval(loadChatMessages, 3000);
}

async function loadChatMessages() {
    const box = document.getElementById('chat-messages');
    if (!currentUser || !currentChat.gig_id) return;

    try {
        const res = await fetch(`api.php?action=get_chats&gig_id=${currentChat.gig_id}`);
        const result = await res.json();
        const prevScrollBottom = box.scrollHeight - box.scrollTop <= box.clientHeight + 40;

        box.innerHTML = '';
        if (result.data && result.data.length > 0) {
            result.data.forEach((c) => {
                const isMe = c.sender_email === currentUser.email;
                const timeStr = c.created_at ? c.created_at.slice(11, 16) : getCurrentTimeLabel();
                box.innerHTML += `
                    <div class="msg-bubble ${isMe ? 'msg-me' : 'msg-them'}">
                        ${escapeHtml(c.message)}
                        <span class="msg-meta">${escapeHtml(c.sender_nama)} • ${escapeHtml(timeStr)}</span>
                    </div>
                `;
            });
        } else {
            box.innerHTML = `
                <div class="empty-state-box" style="margin: auto 0;">
                    <h4>Chat Privat dengan ${escapeHtml(currentChat.partner_nama)}</h4>
                    <p>Pesan di ruang ini hanya dapat dilihat oleh kamu dan ${escapeHtml(currentChat.partner_nama)}.</p>
                </div>
            `;
        }
        if (prevScrollBottom) {
            box.scrollTop = box.scrollHeight;
        }
    } catch (err) {}
}

document.getElementById('form-chat').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentChat.gig_id || !currentUser || !currentChat.partner_email) return;

    const input = document.getElementById('chat-text');
    const text = input.value.trim();
    if (!text) return;

    const box = document.getElementById('chat-messages');
    if (box.querySelector('.empty-state-box')) {
        box.innerHTML = '';
    }

    box.innerHTML += `
        <div class="msg-bubble msg-me">
            ${escapeHtml(text)}
            <span class="msg-meta">${escapeHtml(currentUser.nama)} • ${getCurrentTimeLabel()}</span>
        </div>
    `;
    input.value = '';
    box.scrollTop = box.scrollHeight;

    try {
        await fetch('api.php?action=send_chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                gig_id: currentChat.gig_id,
                receiver_email: currentChat.partner_email,
                message: text
            })
        });
    } catch (err) {}
});