export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. API Login
    if (url.pathname === "/api/login" && request.method === "POST") {
      try {
        const { username, password } = await request.json();
        const user = await env.DB.prepare(
          "SELECT id, username, nama_lengkap, role, kelas_jabatan FROM users WHERE username = ? AND password = ?"
        ).bind(String(username || "").trim(), String(password || "")).first();

        if (!user) {
          return Response.json({ success: false, message: "Username atau password salah!" }, { status: 401 });
        }
        return Response.json({ success: true, user });
      } catch (e) {
        return Response.json({ success: false, message: "Terjadi kesalahan server." }, { status: 500 });
      }
    }

    // 2. API Ganti Password Mandiri
    if (url.pathname === "/api/change-password" && request.method === "POST") {
      try {
        const { username, oldPassword, newPassword } = await request.json();
        if (!newPassword || String(newPassword).length < 6) {
          return Response.json({ success: false, message: "Password baru minimal 6 karakter." }, { status: 400 });
        }
        const user = await env.DB.prepare(
          "SELECT id FROM users WHERE username = ? AND password = ?"
        ).bind(String(username || "").trim(), String(oldPassword || "")).first();

        if (!user) {
          return Response.json({ success: false, message: "Password lama tidak sesuai!" }, { status: 401 });
        }
        await env.DB.prepare("UPDATE users SET password = ? WHERE id = ?").bind(newPassword, user.id).run();
        return Response.json({ success: true, message: "Password berhasil diperbarui!" });
      } catch (e) {
        return Response.json({ success: false, message: "Gagal memperbarui password." }, { status: 500 });
      }
    }

    // 3. API SISWA: Ambil Nilai e-Rapor Berdasarkan NIS
    if (url.pathname === "/api/siswa/nilai" && request.method === "GET") {
      try {
        const nis = (url.searchParams.get("nis") || "").trim();
        const { results } = await env.DB.prepare(`
          SELECT id, semester, mapel, nilai, predikat, deskripsi
          FROM nilai_erapor
          WHERE TRIM(nis) = ?
          ORDER BY semester DESC, mapel ASC
        `).bind(nis).all();
        return Response.json({ success: true, nilai: results });
      } catch (e) {
        return Response.json({ success: false, message: "Gagal memuat nilai siswa: " + e.message }, { status: 500 });
      }
    }

    // 4. API ADMIN UTAMA: Ambil Semua Akun (Hanya role 'admin')
    if (url.pathname === "/api/admin/users" && request.method === "GET") {
      const adminKey = request.headers.get("X-Admin-User");
      const cekAdmin = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cekAdmin || cekAdmin.role !== "admin") {
        return Response.json({ success: false, message: "Akses ditolak!" }, { status: 403 });
      }
      const { results } = await env.DB.prepare(
        "SELECT id, username, nama_lengkap, role, kelas_jabatan FROM users ORDER BY role ASC, kelas_jabatan ASC, nama_lengkap ASC"
      ).all();
      return Response.json({ success: true, users: results });
    }

    // 5. API ADMIN UTAMA: Tambah Akun Baru
    if (url.pathname === "/api/admin/users" && request.method === "POST") {
      const adminKey = request.headers.get("X-Admin-User");
      const cekAdmin = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cekAdmin || cekAdmin.role !== "admin") {
        return Response.json({ success: false, message: "Akses ditolak!" }, { status: 403 });
      }
      try {
        const { username, password, nama_lengkap, role, kelas_jabatan } = await request.json();
        await env.DB.prepare(
          "INSERT INTO users (username, password, nama_lengkap, role, kelas_jabatan) VALUES (?, ?, ?, ?, ?)"
        ).bind(
          String(username || "").trim(),
          password || "spenstra2027",
          String(nama_lengkap || "").trim(),
          role,
          String(kelas_jabatan || "").trim()
        ).run();
        return Response.json({ success: true, message: "Akun berhasil ditambahkan!" });
      } catch (e) {
        return Response.json({ success: false, message: "Username/NIS/NIP sudah terdaftar!" }, { status: 400 });
      }
    }

    // 6. API ADMIN UTAMA: Reset Password / Hapus Akun (Terkunci ketat hanya untuk 'admin')
    if (url.pathname === "/api/admin/user-action" && request.method === "POST") {
      const adminKey = request.headers.get("X-Admin-User");
      const cekAdmin = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cekAdmin || cekAdmin.role !== "admin") {
        return Response.json({ success: false, message: "Akses ditolak! Hanya Admin Utama yang diizinkan." }, { status: 403 });
      }
      const { action, id } = await request.json();
      if (action === "reset") {
        await env.DB.prepare("UPDATE users SET password = 'spenstra2027' WHERE id = ?").bind(id).run();
        return Response.json({ success: true, message: "Password direset ke spenstra2027" });
      }
      if (action === "delete") {
        await env.DB.prepare("DELETE FROM users WHERE id = ? AND role != 'admin'").bind(id).run();
        return Response.json({ success: true, message: "Akun berhasil dihapus" });
      }
    }

    // 7. API ADMIN & STAF: Impor Massal Nilai e-Rapor
    if (url.pathname === "/api/admin/import-nilai" && request.method === "POST") {
      const adminKey = request.headers.get("X-Admin-User");
      const cek = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cek || (cek.role !== "admin" && cek.role !== "staf")) {
        return Response.json({ success: false, message: "Akses ditolak!" }, { status: 403 });
      }
      try {
        const { rows } = await request.json();
        const stmt = env.DB.prepare(
          "INSERT INTO nilai_erapor (nis, semester, mapel, nilai, predikat, deskripsi) VALUES (?, ?, ?, ?, ?, ?)"
        );
        const batch = rows.map(r => stmt.bind(
          String(r.nis || "").trim(),
          String(r.semester || "").trim(),
          String(r.mapel || "").trim(),
          Number(r.nilai) || 0,
          String(r.predikat || "").trim(),
          String(r.deskripsi || "").trim()
        ));
        await env.DB.batch(batch);
        return Response.json({ success: true, message: `Berhasil mengimpor ${rows.length} data nilai e-Rapor!` });
      } catch (e) {
        return Response.json({ success: false, message: "Gagal impor nilai: " + e.message }, { status: 500 });
      }
    }

// 8. API ADMIN & STAF: Ambil Leger Nilai Seluruh Rombel (Urut NIS)
    if (url.pathname === "/api/admin/leger" && request.method === "GET") {
      const adminKey = request.headers.get("X-Admin-User");
      const cek = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cek || (cek.role !== "admin" && cek.role !== "staf")) {
        return Response.json({ success: false, message: "Akses ditolak!" }, { status: 403 });
      }
      try {
        const semesterFilter = (url.searchParams.get("semester") || "").trim();
        const rombelFilter = (url.searchParams.get("rombel") || url.searchParams.get("kelas") || "").trim();

        // 1. Baca seluruh nilai & data siswa terlebih dahulu tanpa filter
        const { results } = await env.DB.prepare(`
          WITH semua_nilai AS (
            SELECT
              TRIM(CAST(nis AS TEXT)) AS nis,
              NULLIF(TRIM(nama_siswa), '') AS nama_siswa,
              NULLIF(TRIM(kelas), '') AS kelas,
              TRIM(semester) AS semester,
              TRIM(mapel) AS mapel,
              nilai
            FROM nilai
            UNION ALL
            SELECT
              TRIM(CAST(nis AS TEXT)) AS nis,
              NULL AS nama_siswa,
              NULL AS kelas,
              TRIM(semester) AS semester,
              TRIM(mapel) AS mapel,
              nilai
            FROM nilai_erapor
          ),
          siswa_akun AS (
            SELECT
              TRIM(CAST(username AS TEXT)) AS nis,
              NULLIF(TRIM(nama_lengkap), '') AS nama_lengkap,
              NULLIF(TRIM(kelas_jabatan), '') AS kelas_jabatan
            FROM users
            WHERE role = 'siswa'
          ),
          semua_nis AS (
            SELECT nis FROM siswa_akun
            UNION
            SELECT nis FROM semua_nilai WHERE nis IS NOT NULL AND nis != ''
          )
          SELECT
            sn.nis AS nis,
            COALESCE(sa.nama_lengkap, n.nama_siswa, 'Siswa ' || sn.nis) AS nama_lengkap,
            COALESCE(sa.kelas_jabatan, n.kelas, '') AS rombel,
            n.semester,
            n.mapel,
            n.nilai
          FROM semua_nis sn
          LEFT JOIN siswa_akun sa ON sn.nis = sa.nis
          LEFT JOIN semua_nilai n ON sn.nis = n.nis
          ORDER BY CAST(sn.nis AS INTEGER) ASC, sn.nis ASC, n.mapel ASC
        `).all();

        const allRows = results || [];

        // 2. Kumpulkan seluruh opsi semester & rombel dari data lengkap
        const semuaSemester = [...new Set(
          allRows.map(r => String(r.semester || "").trim()).filter(Boolean)
        )];
        const semuaRombel = [...new Set(
          allRows.map(r => String(r.rombel || "").trim()).filter(Boolean)
        )];

        // 3. Terapkan filter setelah seluruh data dibaca
        const filteredRows = allRows.filter(r => {
          const cocokSemester = !semesterFilter || String(r.semester || "").trim() === semesterFilter;
          const cocokRombel = !rombelFilter || String(r.rombel || "").trim() === rombelFilter;
          return cocokSemester && cocokRombel;
        });

        return Response.json({
          success: true,
          rows: filteredRows,
          allRows,
          totalAllRows: allRows.length,
          semuaSemester,
          semuaRombel
        });
      } catch (e) {
        return Response.json({ success: false, message: "Gagal memuat leger: " + e.message }, { status: 500 });
      }
    }

    // 9. API PUBLIK: Ambil Daftar Pengumuman Terbaru
    if (url.pathname === "/api/pengumuman" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT id, judul, kategori, isi, penulis, tanggal FROM pengumuman ORDER BY id DESC LIMIT 12"
      ).all();
      return Response.json({ success: true, items: results });
    }

    // 10. API ADMIN & STAF: Tambah / Edit / Hapus Pengumuman
    if (url.pathname === "/api/admin/pengumuman" && request.method === "POST") {
      const adminKey = request.headers.get("X-Admin-User");
      const cek = await env.DB.prepare("SELECT role, nama_lengkap FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cek || (cek.role !== "admin" && cek.role !== "staf")) {
        return Response.json({ success: false, message: "Akses ditolak!" }, { status: 403 });
      }

      const { action, id, judul, kategori, isi, tanggal } = await request.json();
      if (action === "create") {
        await env.DB.prepare(
          "INSERT INTO pengumuman (judul, kategori, isi, penulis, tanggal) VALUES (?, ?, ?, ?, ?)"
        ).bind(String(judul || "").trim(), kategori || "Pengumuman", String(isi || "").trim(), cek.nama_lengkap, tanggal).run();
        return Response.json({ success: true, message: "Pengumuman berhasil diterbitkan!" });
      }
      if (action === "update") {
        await env.DB.prepare(
          "UPDATE pengumuman SET judul = ?, kategori = ?, isi = ?, tanggal = ? WHERE id = ?"
        ).bind(String(judul || "").trim(), kategori || "Pengumuman", String(isi || "").trim(), tanggal, id).run();
        return Response.json({ success: true, message: "Pengumuman berhasil diperbarui!" });
      }
      if (action === "delete") {
        await env.DB.prepare("DELETE FROM pengumuman WHERE id = ?").bind(id).run();
        return Response.json({ success: true, message: "Pengumuman dihapus." });
      }
    }

    // 11. API ADMIN & STAF: Import Massal Leger Nilai e-Rapor (Upsert Batch)
    if (url.pathname === "/api/admin/import-leger" && request.method === "POST") {
      const adminKey = request.headers.get("X-Admin-User");
      const cek = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cek || (cek.role !== "admin" && cek.role !== "staf")) {
        return Response.json({ success: false, message: "Akses ditolak! Hanya Admin & Staf." }, { status: 403 });
      }

      try {
        const { semester, kelas, records } = await request.json();
        if (!records || !Array.isArray(records) || records.length === 0) {
          return Response.json({ success: false, message: "Data nilai dari file Excel kosong." }, { status: 400 });
        }

        const cleanSemester = String(semester || "").trim();
        const cleanKelas = String(kelas || "").trim();

        const stmt = env.DB.prepare(`
          INSERT INTO nilai (nis, nama_siswa, kelas, semester, mapel, nilai)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(nis, semester, mapel) DO UPDATE SET
            nama_siswa = excluded.nama_siswa,
            kelas = excluded.kelas,
            nilai = excluded.nilai
        `);

        const chunkSize = 100;
        for (let i = 0; i < records.length; i += chunkSize) {
          const chunk = records.slice(i, i + chunkSize).map(r =>
            stmt.bind(
              String(r.nis || "").trim(),
              String(r.nama_siswa || "").trim(),
              cleanKelas || String(r.kelas || "").trim(),
              cleanSemester || String(r.semester || "").trim(),
              String(r.mapel || "").trim(),
              Number(r.nilai) || 0
            )
          );
          await env.DB.batch(chunk);
        }

        return Response.json({
          success: true,
          message: `Berhasil mengimpor ${records.length} entri nilai kelas ${cleanKelas} (${cleanSemester}) ke database!`
        });
      } catch (e) {
        return Response.json({ success: false, message: "Gagal mengimpor leger: " + e.message }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
