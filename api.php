<?php
session_start();
header('Content-Type: application/json');
require_once 'db.php';

$action = $_GET['action'] ?? '';

function sendJson($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function requireAuth() {
    if (empty($_SESSION['user']['email'])) {
        sendJson(['status' => 'error', 'message' => 'Sesi berakhir. Silakan login kembali.'], 401);
    }
    return $_SESSION['user'];
}

function getUserProfile($conn, $email) {
    $stmt = mysqli_prepare($conn, "SELECT nama, username, bio, email, no_hp, foto FROM users WHERE email = ? LIMIT 1");
    mysqli_stmt_bind_param($stmt, "s", $email);
    mysqli_stmt_execute($stmt);
    $row = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    if ($row && empty($row['username'])) {
        $row['username'] = '@' . explode('@', $row['email'])[0];
    }
    return $row;
}

if ($action === 'check_session') {
    if (!empty($_SESSION['user']['email'])) {
        $fresh = getUserProfile($conn, $_SESSION['user']['email']);
        if ($fresh) {
            $_SESSION['user'] = $fresh;
            sendJson(['status' => 'success', 'user' => $fresh]);
        }
    }
    sendJson(['status' => 'guest']);
}

if ($action === 'logout') {
    session_destroy();
    sendJson(['status' => 'success']);
}

if ($action === 'login') {
    $data  = json_decode(file_get_contents('php://input'), true);
    $nama  = trim($data['nama'] ?? '');
    $email = strtolower(trim($data['email'] ?? ''));
    $pass  = trim($data['password'] ?? '');

    if ($email === '' || $pass === '') {
        sendJson(['status' => 'error', 'message' => 'Email dan kata sandi wajib diisi']);
    }
    if (substr($email, -21) !== '@student.unsika.ac.id') {
        sendJson(['status' => 'error', 'message' => 'Wajib menggunakan email @student.unsika.ac.id']);
    }

    $stmt = mysqli_prepare($conn, "SELECT id, nama, username, bio, email, no_hp, foto, password FROM users WHERE email = ? LIMIT 1");
    mysqli_stmt_bind_param($stmt, "s", $email);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);

    if ($row = mysqli_fetch_assoc($res)) {
        if (password_verify($pass, $row['password'])) {
            unset($row['password'], $row['id']);
            if (empty($row['username'])) {
                $row['username'] = '@' . explode('@', $row['email'])[0];
            }
            $_SESSION['user'] = $row;
            sendJson(['status' => 'success', 'user' => $row]);
        } else {
            sendJson(['status' => 'error', 'message' => 'Kata sandi salah']);
        }
    } else {
        $hash = password_hash($pass, PASSWORD_DEFAULT);
        $baseUser = explode('@', $email)[0];
        $namaFinal = $nama !== '' ? $nama : $baseUser;
        $usernameDefault = '@' . $baseUser;

        $ins = mysqli_prepare($conn, "INSERT INTO users (nama, username, email, password) VALUES (?, ?, ?, ?)");
        mysqli_stmt_bind_param($ins, "ssss", $namaFinal, $usernameDefault, $email, $hash);

        if (mysqli_stmt_execute($ins)) {
            $user = getUserProfile($conn, $email);
            $_SESSION['user'] = $user;
            sendJson(['status' => 'success', 'user' => $user]);
        } else {
            sendJson(['status' => 'error', 'message' => 'Gagal mendaftarkan akun']);
        }
    }
}

if ($action === 'google_login') {
    $data = json_decode(file_get_contents('php://input'), true);
    $credential = trim($data['credential'] ?? '');

    if ($credential === '') {
        sendJson(['status' => 'error', 'message' => 'Token Google tidak ditemukan']);
    }

    // Verifikasi ID Token ke endpoint resmi Google
    $verifyUrl = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential);
    $googleRes = @file_get_contents($verifyUrl);
    if ($googleRes === false) {
        sendJson(['status' => 'error', 'message' => 'Gagal menghubungi server verifikasi Google']);
    }

    $payload = json_decode($googleRes, true);
    if (empty($payload['email']) || empty($payload['email_verified']) || $payload['email_verified'] !== 'true') {
        sendJson(['status' => 'error', 'message' => 'Akun Google tidak valid atau belum terverifikasi']);
    }

    // Ganti dengan Client ID milikmu agar token hanya diterima untuk aplikasi ini
    $expectedClientId = '385983367063-isra028ve9u0a36mnknns04i3jhtl1vb.apps.googleusercontent.com';
    if (($payload['aud'] ?? '') !== $expectedClientId) {
        sendJson(['status' => 'error', 'message' => 'Client ID Google tidak cocok']);
    }

    $email = strtolower(trim($payload['email']));
    if (substr($email, -21) !== '@student.unsika.ac.id') {
        sendJson(['status' => 'error', 'message' => 'Akses ditolak! Wajib menggunakan akun @student.unsika.ac.id']);
    }

    $namaGoogle = trim($payload['name'] ?? explode('@', $email)[0]);
    $fotoGoogle = trim($payload['picture'] ?? '');

    $existing = getUserProfile($conn, $email);
    if ($existing) {
        if (empty($existing['foto']) && $fotoGoogle !== '') {
            $upd = mysqli_prepare($conn, "UPDATE users SET foto = ? WHERE email = ?");
            mysqli_stmt_bind_param($upd, "ss", $fotoGoogle, $email);
            mysqli_stmt_execute($upd);
            $existing['foto'] = $fotoGoogle;
        }
        $_SESSION['user'] = $existing;
        sendJson(['status' => 'success', 'user' => $existing]);
    } else {
        $randomPass = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
        $usernameDefault = '@' . explode('@', $email)[0];
        $fotoVal = $fotoGoogle !== '' ? $fotoGoogle : null;

        $ins = mysqli_prepare($conn, "INSERT INTO users (nama, username, email, foto, password) VALUES (?, ?, ?, ?, ?)");
        mysqli_stmt_bind_param($ins, "sssss", $namaGoogle, $usernameDefault, $email, $fotoVal, $randomPass);

        if (mysqli_stmt_execute($ins)) {
            $newUser = getUserProfile($conn, $email);
            $_SESSION['user'] = $newUser;
            sendJson(['status' => 'success', 'user' => $newUser]);
        } else {
            sendJson(['status' => 'error', 'message' => 'Gagal membuat akun mahasiswa dari Google']);
        }
    }
}

// UPDATE PROFIL (Gambar 10: Edit Profil)
if ($action === 'update_profile') {
    $user = requireAuth();
    $email = $user['email'];

    $nama     = trim($_POST['nama'] ?? $user['nama']);
    $username = trim($_POST['username'] ?? '');
    $bio      = trim($_POST['bio'] ?? '');
    $no_hp    = trim($_POST['no_hp'] ?? '');

    if ($nama === '') {
        sendJson(['status' => 'error', 'message' => 'Nama lengkap tidak boleh kosong']);
    }
    if ($username !== '' && $username[0] !== '@') {
        $username = '@' . $username;
    }

    $fotoPath = $user['foto'] ?? null;
    if (!empty($_FILES['foto']['name']) && $_FILES['foto']['error'] === UPLOAD_ERR_OK) {
        if (!is_dir('uploads')) {
            mkdir('uploads', 0777, true);
        }
        $ext = strtolower(pathinfo($_FILES['foto']['name'], PATHINFO_EXTENSION));
        $allowed = ['jpg', 'jpeg', 'png', 'webp'];
        if (in_array($ext, $allowed, true)) {
            $newName = 'uploads/avatar_' . md5($email . time()) . '.' . $ext;
            if (move_uploaded_file($_FILES['foto']['tmp_name'], $newName)) {
                $fotoPath = $newName;
            }
        }
    }

    $upd = mysqli_prepare($conn, "UPDATE users SET nama = ?, username = ?, bio = ?, no_hp = ?, foto = ? WHERE email = ?");
    mysqli_stmt_bind_param($upd, "ssssss", $nama, $username, $bio, $no_hp, $fotoPath, $email);

    if (mysqli_stmt_execute($upd)) {
        $updatedUser = getUserProfile($conn, $email);
        $_SESSION['user'] = $updatedUser;
        sendJson(['status' => 'success', 'user' => $updatedUser]);
    } else {
        sendJson(['status' => 'error', 'message' => 'Gagal memperbarui profil']);
    }
}

// KIRIM LAPORAN BANTUAN (Gambar 10: Bantuan)
if ($action === 'submit_help') {
    $user = requireAuth();
    $judul   = trim($_POST['judul'] ?? '');
    $keluhan = trim($_POST['keluhan'] ?? '');

    if ($judul === '' || $keluhan === '') {
        sendJson(['status' => 'error', 'message' => 'Judul masalah dan keluhan wajib diisi']);
    }

    $lampiranPath = null;
    if (!empty($_FILES['lampiran']['name']) && $_FILES['lampiran']['error'] === UPLOAD_ERR_OK) {
        if (!is_dir('uploads')) {
            mkdir('uploads', 0777, true);
        }
        $ext = strtolower(pathinfo($_FILES['lampiran']['name'], PATHINFO_EXTENSION));
        $allowed = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
        if (in_array($ext, $allowed, true)) {
            $newName = 'uploads/help_' . time() . '_' . rand(100, 999) . '.' . $ext;
            if (move_uploaded_file($_FILES['lampiran']['tmp_name'], $newName)) {
                $lampiranPath = $newName;
            }
        }
    }

    $ins = mysqli_prepare($conn, "INSERT INTO help_tickets (user_email, judul, keluhan, lampiran) VALUES (?, ?, ?, ?)");
    mysqli_stmt_bind_param($ins, "ssss", $user['email'], $judul, $keluhan, $lampiranPath);

    if (mysqli_stmt_execute($ins)) {
        sendJson(['status' => 'success']);
    } else {
        sendJson(['status' => 'error', 'message' => 'Gagal mengirim laporan bantuan']);
    }
}

if ($action === 'get_gigs') {
    $user = requireAuth();
    $user_email = $user['email'];
    $kategori = trim($_GET['kategori'] ?? '');

    if ($kategori !== '' && $kategori !== 'Semua') {
        $sql = "SELECT g.*,
                (SELECT message FROM chats c 
                 WHERE c.gig_id = g.id 
                 AND (c.sender_email = ? OR c.receiver_email = ?)
                 ORDER BY c.id DESC LIMIT 1) AS last_message,
                (SELECT created_at FROM chats c 
                 WHERE c.gig_id = g.id 
                 AND (c.sender_email = ? OR c.receiver_email = ?)
                 ORDER BY c.id DESC LIMIT 1) AS last_chat_time
                FROM gigs g WHERE g.kategori = ? ORDER BY g.created_at DESC";
        $stmt = mysqli_prepare($conn, $sql);
        mysqli_stmt_bind_param($stmt, "sssss", $user_email, $user_email, $user_email, $user_email, $kategori);
    } else {
        $sql = "SELECT g.*,
                (SELECT message FROM chats c 
                 WHERE c.gig_id = g.id 
                 AND (c.sender_email = ? OR c.receiver_email = ?)
                 ORDER BY c.id DESC LIMIT 1) AS last_message,
                (SELECT created_at FROM chats c 
                 WHERE c.gig_id = g.id 
                 AND (c.sender_email = ? OR c.receiver_email = ?)
                 ORDER BY c.id DESC LIMIT 1) AS last_chat_time
                FROM gigs g ORDER BY g.created_at DESC";
        $stmt = mysqli_prepare($conn, $sql);
        mysqli_stmt_bind_param($stmt, "ssss", $user_email, $user_email, $user_email, $user_email);
    }

    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $gigs = [];
    while ($row = mysqli_fetch_assoc($res)) {
        $gigs[] = $row;
    }

    sendJson(['status' => 'success', 'data' => $gigs]);
}

if ($action === 'create_gig') {
    $user = requireAuth();
    $data = json_decode(file_get_contents('php://input'), true);

    $pemesan       = $user['nama'];
    $pemesan_email = $user['email'];
    $kategori      = trim($data['kategori'] ?? 'UG-Ride');
    $tipe_post     = ($data['tipe_post'] ?? 'request') === 'offer' ? 'offer' : 'request';
    $judul         = trim($data['judul'] ?? '');
    $deskripsi     = trim($data['deskripsi'] ?? 'Mengikuti aturan yang ada biar tidak salah yaa');
    $plat_nomor    = trim($data['plat_nomor'] ?? '');
    $jenis_motor   = trim($data['jenis_motor'] ?? '');
    $awal          = trim($data['lokasi_awal'] ?? 'Kampus UNSIKA 1');
    $lat_awal      = (float)($data['lat_awal'] ?? -6.3235);
    $lng_awal      = (float)($data['lng_awal'] ?? 107.3065);
    $tujuan        = trim($data['lokasi_tujuan'] ?? '-');
    $lat_tujuan    = (float)($data['lat_tujuan'] ?? -6.3310);
    $lng_tujuan    = (float)($data['lng_tujuan'] ?? 107.2985);
    $harga         = max(3000, (int)($data['harga'] ?? 10000));

    if ($judul === '') {
        sendJson(['status' => 'error', 'message' => 'Judul/Nama Jasa wajib diisi']);
    }

    $sql = "INSERT INTO gigs (pemesan, pemesan_email, kategori, tipe_post, judul, deskripsi, plat_nomor, jenis_motor, lokasi_awal, lat_awal, lng_awal, lokasi_tujuan, lat_tujuan, lng_tujuan, harga, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')";
    $stmt = mysqli_prepare($conn, $sql);
    mysqli_stmt_bind_param(
        $stmt,
        "sssssssssddsddi",
        $pemesan, $pemesan_email, $kategori, $tipe_post, $judul, $deskripsi,
        $plat_nomor, $jenis_motor, $awal, $lat_awal, $lng_awal, $tujuan, $lat_tujuan, $lng_tujuan, $harga
    );

    if (mysqli_stmt_execute($stmt)) {
        sendJson(['status' => 'success', 'id' => mysqli_insert_id($conn)]);
    } else {
        sendJson(['status' => 'error', 'message' => 'Gagal menyimpan data']);
    }
}

if ($action === 'accept_gig') {
    $user = requireAuth();
    $data = json_decode(file_get_contents('php://input'), true);
    $gig_id = (int)($data['gig_id'] ?? 0);

    $stmt = mysqli_prepare($conn, "SELECT pemesan_email, status FROM gigs WHERE id = ? LIMIT 1");
    mysqli_stmt_bind_param($stmt, "i", $gig_id);
    mysqli_stmt_execute($stmt);
    $gig = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));

    if (!$gig) {
        sendJson(['status' => 'error', 'message' => 'Data tidak ditemukan']);
    }
    if ($gig['pemesan_email'] === $user['email']) {
        sendJson(['status' => 'error', 'message' => 'Kamu tidak bisa mengambil/memesan postingan milikmu sendiri']);
    }
    if ($gig['status'] !== 'open') {
        sendJson(['status' => 'error', 'message' => 'Order/jasa ini sudah tidak tersedia']);
    }

    $upd = mysqli_prepare($conn, "UPDATE gigs SET status = 'accepted', mitra_nama = ?, mitra_email = ?, accepted_at = NOW() WHERE id = ? AND status = 'open'");
    mysqli_stmt_bind_param($upd, "ssi", $user['nama'], $user['email'], $gig_id);

    if (mysqli_stmt_execute($upd) && mysqli_stmt_affected_rows($upd) > 0) {
        sendJson(['status' => 'success']);
    } else {
        sendJson(['status' => 'error', 'message' => 'Gagal memproses order']);
    }
}

if ($action === 'cancel_gig') {
    $user = requireAuth();
    $data = json_decode(file_get_contents('php://input'), true);
    $gig_id = (int)($data['gig_id'] ?? 0);

    $upd = mysqli_prepare($conn, "UPDATE gigs SET status = 'cancelled' WHERE id = ? AND (pemesan_email = ? OR mitra_email = ?) AND status IN ('open', 'accepted')");
    mysqli_stmt_bind_param($upd, "iss", $gig_id, $user['email'], $user['email']);
    mysqli_stmt_execute($upd);

    sendJson(['status' => mysqli_stmt_affected_rows($upd) > 0 ? 'success' : 'error']);
}

if ($action === 'complete_gig') {
    $user = requireAuth();
    $data = json_decode(file_get_contents('php://input'), true);
    $gig_id = (int)($data['gig_id'] ?? 0);

    $upd = mysqli_prepare($conn, "UPDATE gigs SET status = 'completed', rating = 5 WHERE id = ? AND (pemesan_email = ? OR mitra_email = ?) AND status = 'accepted'");
    mysqli_stmt_bind_param($upd, "iss", $gig_id, $user['email'], $user['email']);
    mysqli_stmt_execute($upd);

    sendJson(['status' => mysqli_stmt_affected_rows($upd) > 0 ? 'success' : 'error']);
}

if ($action === 'rate_gig') {
    $user = requireAuth();
    $data = json_decode(file_get_contents('php://input'), true);
    $gig_id = (int)($data['gig_id'] ?? 0);
    $rating = (int)($data['rating'] ?? 0);

    if ($gig_id <= 0 || $rating < 1 || $rating > 5) {
        sendJson(['status' => 'error', 'message' => 'Rating harus antara 1 sampai 5.'], 400);
    }

    $stmtCheck = mysqli_prepare($conn, "SELECT tipe_post, pemesan_email, mitra_email, status FROM gigs WHERE id = ? LIMIT 1");
    mysqli_stmt_bind_param($stmtCheck, "i", $gig_id);
    mysqli_stmt_execute($stmtCheck);
    $gig = mysqli_fetch_assoc(mysqli_stmt_get_result($stmtCheck));

    if (!$gig || $gig['status'] !== 'completed') {
        sendJson(['status' => 'error', 'message' => 'Ulasan hanya bisa diberikan pada order yang sudah selesai.'], 400);
    }

    $tipePost = $gig['tipe_post'] ?? 'request';
    $reviewerEmail = ($tipePost === 'offer') ? $gig['mitra_email'] : $gig['pemesan_email'];

    if ($user['email'] !== $reviewerEmail) {
        sendJson(['status' => 'error', 'message' => 'Hanya penerima jasa yang dapat memberikan atau mengubah ulasan.'], 403);
    }

    $upd = mysqli_prepare($conn, "UPDATE gigs SET rating = ? WHERE id = ?");
    mysqli_stmt_bind_param($upd, "ii", $rating, $gig_id);
    mysqli_stmt_execute($upd);

    sendJson(['status' => 'success', 'message' => 'Ulasan berhasil disimpan.']);
}

if ($action === 'get_chats') {
    $user = requireAuth();
    $gig_id = (int)($_GET['gig_id'] ?? 0);
    $user_email = $user['email'];

    if ($gig_id <= 0) {
        sendJson(['status' => 'success', 'data' => []]);
    }

    $stmt = mysqli_prepare($conn, "SELECT * FROM chats WHERE gig_id = ? AND (sender_email = ? OR receiver_email = ?) ORDER BY id ASC");
    mysqli_stmt_bind_param($stmt, "iss", $gig_id, $user_email, $user_email);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);

    $chats = [];
    while ($row = mysqli_fetch_assoc($res)) {
        $chats[] = $row;
    }

    sendJson(['status' => 'success', 'data' => $chats]);
}

if ($action === 'send_chat') {
    $user = requireAuth();
    $data = json_decode(file_get_contents('php://input'), true);

    $gig_id         = (int)($data['gig_id'] ?? 0);
    $sender_nama    = $user['nama'];
    $sender_email   = $user['email'];
    $receiver_email = strtolower(trim($data['receiver_email'] ?? ''));
    $message        = trim($data['message'] ?? '');

    if ($gig_id <= 0 || $receiver_email === '' || $message === '') {
        sendJson(['status' => 'error', 'message' => 'Data chat tidak lengkap']);
    }
    if ($sender_email === $receiver_email) {
        sendJson(['status' => 'error', 'message' => 'Tidak dapat mengirim pesan ke akun sendiri']);
    }

    $ins = mysqli_prepare($conn, "INSERT INTO chats (gig_id, sender_nama, sender_email, receiver_email, message) VALUES (?, ?, ?, ?, ?)");
    mysqli_stmt_bind_param($ins, "issss", $gig_id, $sender_nama, $sender_email, $receiver_email, $message);

    if (mysqli_stmt_execute($ins)) {
        sendJson(['status' => 'success']);
    } else {
        sendJson(['status' => 'error', 'message' => 'Gagal mengirim pesan']);
    }
}

sendJson(['status' => 'error', 'message' => 'Aksi tidak valid'], 400);
?>