-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Waktu pembuatan: 30 Nov 2026 pada 18.55
-- Versi server: 10.11.16-MariaDB
-- Versi PHP: 8.3.36

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Basis data: `unsigig`
--

-- --------------------------------------------------------

--
-- Struktur dari tabel `announcements`
--

CREATE TABLE `announcements` (
  `id` int(11) NOT NULL,
  `badge` varchar(50) DEFAULT 'INFO',
  `judul` varchar(150) NOT NULL,
  `isi` text NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Struktur dari tabel `chats`
--

CREATE TABLE `chats` (
  `id` int(11) NOT NULL,
  `gig_id` int(11) NOT NULL,
  `sender_nama` varchar(100) NOT NULL,
  `sender_email` varchar(120) NOT NULL,
  `receiver_email` varchar(120) NOT NULL,
  `message` text NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data untuk tabel `chats`
--

INSERT INTO `chats` (`id`, `gig_id`, `sender_nama`, `sender_email`, `receiver_email`, `message`, `created_at`) VALUES
(1, 2, 'yuwan', '2510631170055@student.unsika.ac.id', '2510631170034@student.unsika.ac.id', 'saya akan tiba diasan sebentar ;agi', '2026-11-30 17:38:38');

-- --------------------------------------------------------

--
-- Struktur dari tabel `gigs`
--

CREATE TABLE `gigs` (
  `id` int(11) NOT NULL,
  `pemesan` varchar(100) NOT NULL,
  `pemesan_email` varchar(120) NOT NULL,
  `mitra_nama` varchar(100) DEFAULT NULL,
  `mitra_email` varchar(120) DEFAULT NULL,
  `kategori` varchar(50) NOT NULL,
  `tipe_post` varchar(20) NOT NULL DEFAULT 'request',
  `judul` varchar(200) NOT NULL,
  `deskripsi` text DEFAULT NULL,
  `lokasi_awal` varchar(100) DEFAULT '-',
  `lat_awal` double DEFAULT -6.3235,
  `lng_awal` double DEFAULT 107.3065,
  `lokasi_tujuan` varchar(100) DEFAULT '-',
  `lat_tujuan` double DEFAULT -6.331,
  `lng_tujuan` double DEFAULT 107.2985,
  `harga` int(11) NOT NULL DEFAULT 10000,
  `status` varchar(20) DEFAULT 'open',
  `rating` int(11) DEFAULT 0,
  `accepted_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data untuk tabel `gigs`
--

INSERT INTO `gigs` (`id`, `pemesan`, `pemesan_email`, `mitra_nama`, `mitra_email`, `kategori`, `tipe_post`, `judul`, `deskripsi`, `lokasi_awal`, `lat_awal`, `lng_awal`, `lokasi_tujuan`, `lat_tujuan`, `lng_tujuan`, `harga`, `status`, `rating`, `accepted_at`, `created_at`) VALUES
(1, 'Fahmi', '2510631170034@student.unsika.ac.id', NULL, NULL, 'UG-Ride', 'request', 'antar ke gerbang unsika', 'ke indomaret bentar', 'Titik Peta Pilihan', -6.327895581811004, 107.30136356270994, 'Kampus UNSIKA 2', -6.331, 107.2985, 32000, 'cancelled', 0, NULL, '2026-11-30 17:35:45'),
(2, 'Fahmi', '2510631170034@student.unsika.ac.id', 'yuwan', '2510631170055@student.unsika.ac.id', 'UG-Ride', 'request', 'antar ke gerbang unsika', 'ke indomaret bentar', 'Titik Peta Pilihan', -6.3279595626250815, 107.30124650419754, 'Kampus UNSIKA 2', -6.331, 107.2985, 30000, 'completed', 5, '2026-12-01 00:38:24', '2026-11-30 17:37:29');

-- --------------------------------------------------------

--
-- Struktur dari tabel `help_tickets`
--

CREATE TABLE `help_tickets` (
  `id` int(11) NOT NULL,
  `user_email` varchar(120) NOT NULL,
  `judul` varchar(200) NOT NULL,
  `keluhan` text NOT NULL,
  `lampiran` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Struktur dari tabel `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `nama` varchar(100) NOT NULL,
  `username` varchar(60) DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `no_hp` varchar(25) DEFAULT NULL,
  `foto` varchar(255) DEFAULT NULL,
  `email` varchar(120) NOT NULL,
  `password` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data untuk tabel `users`
--

INSERT INTO `users` (`id`, `nama`, `username`, `bio`, `no_hp`, `foto`, `email`, `password`, `created_at`) VALUES
(1, 'Fahmi', NULL, NULL, NULL, NULL, '2510631170034@student.unsika.ac.id', '$2y$10$bwHHFaehF2hCmqYb7K1G/uRiPwb9aZIDh3q2kGyMf5JYMdjeHKPmi', '2026-11-30 17:20:29'),
(2, 'yuwan', NULL, NULL, NULL, NULL, '2510631170055@student.unsika.ac.id', '$2y$10$8AABSm3/vtoYT3FVID4JN.d9g.neGcgUTEYLGUotLJnzFRIMUhrTK', '2026-11-30 17:38:08');

--
-- Indeks untuk tabel yang dibuang
--

--
-- Indeks untuk tabel `announcements`
--
ALTER TABLE `announcements`
  ADD PRIMARY KEY (`id`);

--
-- Indeks untuk tabel `chats`
--
ALTER TABLE `chats`
  ADD PRIMARY KEY (`id`);

--
-- Indeks untuk tabel `gigs`
--
ALTER TABLE `gigs`
  ADD PRIMARY KEY (`id`);

--
-- Indeks untuk tabel `help_tickets`
--
ALTER TABLE `help_tickets`
  ADD PRIMARY KEY (`id`);

--
-- Indeks untuk tabel `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT untuk tabel yang dibuang
--

--
-- AUTO_INCREMENT untuk tabel `announcements`
--
ALTER TABLE `announcements`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `chats`
--
ALTER TABLE `chats`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT untuk tabel `gigs`
--
ALTER TABLE `gigs`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT untuk tabel `help_tickets`
--
ALTER TABLE `help_tickets`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT untuk tabel `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
