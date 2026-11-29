/* =====================================================================
   Game Hub — Tebak Kata Angkasa: daftar kata.
   Format sesuai PRD 1.7: { jawaban:{4,5,6}, valid:{4,5,6} }.
   Semua huruf kecil. Daftar jawaban hanya kata sehari-hari baku yang
   dikenal builder; ejaan dan kelayakan WAJIB diverifikasi manusia
   (L1.2). `valid` adalah gabungan jawaban + kata tebakan tambahan.
   ===================================================================== */
(function () {
    'use strict';

    var w = typeof window !== 'undefined' ? window : {};
    var GH = w.GH = w.GH || {};

    var jawaban = {
        4: [
            'adik', 'asap', 'anda', 'kali', 'pala', 'sapa', 'asam', 'awan', 'ayam',
            'baju', 'baku', 'bara', 'batu', 'beku', 'biru', 'bisu',
            'buah', 'buku', 'bumi', 'cita', 'daun', 'daya', 'dewa', 'dini',
            'duku', 'dari', 'dulu', 'emas', 'enak', 'esok', 'gaji', 'gula',
            'hari', 'hati', 'hulu', 'bapa', 'ikan', 'jadi', 'jamu', 'jari',
            'jati', 'juga', 'kaki', 'kain', 'kami', 'kata', 'kayu', 'kuda',
            'kuku', 'lada', 'lalu', 'laut', 'lari', 'lusa', 'maka', 'main',
            'mana', 'mata', 'muda', 'muka', 'naga', 'nama', 'nasi', 'padi',
            'pagi', 'paku', 'para', 'rapi', 'rasa', 'riuh', 'saja', 'saku',
            'sama', 'sana', 'sari', 'sini', 'sisa', 'tadi', 'tiga', 'umbi',
            'urat', 'ular'
        ],
        5: [
            'balap', 'rakit', 'rumah', 'pilih', 'bulan', 'laras', 'kilat', 'nasib',
            'katak', 'teman', 'kawan', 'cinta', 'sawah', 'kebun', 'hutan', 'sejuk',
            'manis', 'pahit', 'pedas', 'gurih', 'garam', 'bebek', 'udang', 'elang',
            'gagak', 'singa', 'gajah', 'zebra', 'bunga', 'hujan', 'angin', 'petir',
            'salju', 'embun', 'kabut', 'danau', 'pulau', 'bukit', 'basah', 'jalan',
            'mobil', 'motor', 'kapal', 'roket', 'kunci', 'pintu', 'kursi', 'kasur',
            'garpu', 'gelas', 'jaket', 'wangi', 'harum', 'warna', 'merah', 'putih',
            'hitam', 'hijau', 'perak', 'sedih', 'marah', 'takut', 'buruk', 'bagus',
            'besar', 'kecil', 'lebar', 'cepat', 'dekat', 'bawah', 'depan', 'siang',
            'senin', 'tahun', 'menit', 'detik', 'jumat', 'sabtu', 'maret', 'april',
            'kamis', 'zaman', 'empat', 'tujuh', 'ratus', 'huruf', 'angka', 'suara',
            'nilai', 'ujian', 'murid', 'kelas', 'dosen', 'ruang', 'pasar', 'harga',
            'murah', 'mahal', 'panen', 'tanam', 'bibit', 'pupuk', 'kotak', 'botol',
            'cawan', 'kuali', 'panci', 'wajan', 'sabun', 'sikat', 'ember', 'tulis',
            'minum', 'makan', 'tidur', 'mandi', 'sakit', 'sehat', 'kamar', 'taman',
            'kolam', 'sumur', 'lampu', 'nyala', 'padam', 'kabel', 'radio', 'layar',
            'mouse', 'pisau', 'koran', 'surat', 'dunia', 'orbit', 'pilot', 'sabar'
        ],
        6: [
            'kucing', 'sayang', 'ladang', 'gunung', 'lautan', 'langit', 'dingin',
            'hangat', 'burung', 'rumput', 'guntur', 'sungai', 'pantai', 'kereta',
            'perahu', 'lantai', 'lemari', 'bantal', 'tudung', 'sendok', 'piring',
            'terpal', 'saring', 'celana', 'sepatu', 'sandal', 'kuning', 'jingga',
            'coklat', 'oranye', 'senyum', 'lompat', 'cantik', 'tampan', 'kosong',
            'pendek', 'tinggi', 'rendah', 'sempit', 'lambat', 'bagian', 'tengah',
            'minggu', 'selasa', 'petang', 'gambar', 'nyanyi', 'sembuh', 'alamat',
            'negara', 'mereka', 'tambah', 'kurang', 'gulung', 'hitung', 'benang',
            'potong', 'tangga', 'gedung', 'kantor', 'petani', 'dagang', 'kompor',
            'kulkas', 'handuk', 'rantai', 'cincin', 'kalung', 'gelang', 'anting',
            'cermin', 'amplop', 'spidol', 'mistar', 'planet', 'kapten', 'gudang'
        ]
    };

    // Kata tebakan tambahan: diperluas tetapi tidak dimasukkan sebagai jawaban.
    var tambahan = {
        4: [
            'abu', 'ada', 'agar', 'akhir', 'antar', 'apa', 'atas', 'baca', 'banyak',
            'baru', 'bawang', 'bebas', 'bentuk', 'cara', 'cepat', 'cukup', 'dapat',
            'daya', 'deras', 'diam', 'enak', 'garam', 'gatal', 'gembir', 'gigit',
            'hampir', 'hanya', 'hilang', 'hirup', 'ingin', 'isin', 'jauh', 'kamar',
            'kasih', 'kecil', 'ketik', 'lapor', 'lebar', 'letak', 'mampir', 'mata',
            'minum', 'mudah', 'nanti', 'nyala', 'padam', 'panas', 'papar', 'patut',
            'perak', 'pihak', 'puas', 'ragu', 'remah', 'sabar', 'sahih', 'sebab',
            'sibuk', 'sung', 'tahan', 'tahu', 'takut', 'terus', 'tulis', 'untuk',
            'waktu', 'yakin'
        ],
        5: [
            'adiku', 'ampuh', 'asli', 'babak', 'bahan', 'bakar', 'balik', 'batas',
            'bawang', 'benar', 'bikin', 'campur', 'cukup', 'dalam', 'dampak', 'deras',
            'diam', 'dikit', 'dorong', 'ganti', 'gatal', 'gerek', 'hampir', 'hilang',
            'indah', 'ingin', 'isap', 'jauh', 'kabar', 'kalau', 'kamar', 'kasih',
            'kecil', 'ketik', 'kiri', 'lapangan', 'lebar', 'lengkap', 'letak', 'mampir',
            'mudah', 'nanti', 'nyaman', 'padat', 'panas', 'patut', 'perak', 'pihak',
            'puas', 'ragu', 'sabar', 'sebab', 'sibuk', 'tahan', 'tahu', 'terus',
            'untuk', 'waktu', 'yakin', 'zaman'
        ],
        6: [
            'aib', 'ampuh', 'asli', 'babak', 'bahan', 'bakar', 'balik', 'batas',
            'bawang', 'benar', 'bikin', 'campur', 'cukup', 'dalam', 'dampak', 'deras',
            'diam', 'dikit', 'dorong', 'ganti', 'gatal', 'gerek', 'hampir', 'hilang',
            'indah', 'ingin', 'isap', 'jauh', 'kabar', 'kalau', 'kamar', 'kasih',
            'kecil', 'ketik', 'lengkap', 'letak', 'mampir', 'mudah', 'nanti', 'nyaman',
            'padat', 'panas', 'patut', 'perak', 'pihak', 'puas', 'ragu', 'sabar',
            'sebab', 'sibuk', 'tahan', 'tahu', 'terus', 'untuk', 'waktu', 'yakin',
            'zaman', 'bingung', 'cerita', 'dengar', 'geliat', 'harmoni'
        ]
    };

    // Kata tambahan adalah kumpulan kandidat tebakan; panjang yang tidak cocok
    // dibuang di sini supaya daftar `valid` selalu konsisten per panjang.
    function union(a, b, length) {
        var out = [], i, item;
        var seen = {};
        var lists = [a, b];
        for (var k = 0; k < lists.length; k++) {
            var list = Array.isArray(lists[k]) ? lists[k] : [];
            for (i = 0; i < list.length; i++) {
                item = String(list[i] || '').toLowerCase().trim();
                if (item.length !== length || seen[item]) continue;
                seen[item] = 1;
                out.push(item);
            }
        }
        return out;
    }

    var WORDS = {
        jawaban: {
            4: jawaban[4].slice(),
            5: jawaban[5].slice(),
            6: jawaban[6].slice()
        },
        valid: {
            4: union(jawaban[4], tambahan[4], 4),
            5: union(jawaban[5], tambahan[5], 5),
            6: union(jawaban[6], tambahan[6], 6)
        }
    };

    GH.words = WORDS;
    if (typeof module !== 'undefined' && module.exports) module.exports = WORDS;
    if (typeof window !== 'undefined') window.GH = GH;
})();
