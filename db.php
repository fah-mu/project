<?php
$host = 'localhost';
$user = 'root';
$pass = '';
$db   = 'unsigig';

$conn = mysqli_connect($host,$user, $pass,$db);

if (!$conn) {
    header('Content-Type: application/json');
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Koneksi database gagal: ' . mysqli_connect_error()
    ]);
    exit;
}

mysqli_set_charset($conn, 'utf8mb4');
?>