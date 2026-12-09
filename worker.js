export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. API Login
    if (url.pathname === "/api/login" && request.method === "POST") {
      try {
        const { username, password } = await request.json();
        const user = await env.DB.prepare(
          "SELECT id, username, nama_lengkap, role, kelas_jabatan FROM users WHERE username = ? AND password = ?"
        ).bind(username.trim(), password).first();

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
        if (!newPassword || newPassword.length < 6) {
          return Response.json({ success: false, message: "Password baru minimal 6 karakter." }, { status: 400 });
        }

        const user = await env.DB.prepare(
          "SELECT id FROM users WHERE username = ? AND password = ?"
        ).bind(username.trim(), oldPassword).first();

        if (!user) {
          return Response.json({ success: false, message: "Password lama tidak sesuai!" }, { status: 401 });
        }

        await env.DB.prepare("UPDATE users SET password = ? WHERE id = ?").bind(newPassword, user.id).run();
        return Response.json({ success: true, message: "Password berhasil diperbarui!" });
      } catch (e) {
        return Response.json({ success: false, message: "Gagal memperbarui password." }, { status: 500 });
      }
    }

    // 3. API ADMIN: Ambil Semua Data Akun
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

    // 4. API ADMIN: Tambah Akun Baru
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
        ).bind(username.trim(), password || "spenstra2027", nama_lengkap.trim(), role, kelas_jabatan.trim()).run();
        return Response.json({ success: true, message: "Akun berhasil ditambahkan!" });
      } catch (e) {
        return Response.json({ success: false, message: "Username/NIS/NIP sudah terdaftar!" }, { status: 400 });
      }
    }

    // 5. API ADMIN: Reset Password / Hapus Akun
    if (url.pathname === "/api/admin/user-action" && request.method === "POST") {
      const adminKey = request.headers.get("X-Admin-User");
      const cekAdmin = await env.DB.prepare("SELECT role FROM users WHERE username = ?").bind(adminKey || "").first();
      if (!cekAdmin || cekAdmin.role !== "admin") {
        return Response.json({ success: false, message: "Akses ditolak!" }, { status: 403 });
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

    return env.ASSETS.fetch(request);
  }
};
