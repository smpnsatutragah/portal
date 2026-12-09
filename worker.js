export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. API Login (Siswa, Guru, Admin)
    if (url.pathname === "/api/login" && request.method === "POST") {
      try {
        const { username, password } = await request.json();
        const user = await env.DB.prepare(
          "SELECT id, username, nama_lengkap, role, kelas_jabatan FROM users WHERE username = ? AND password = ?"
        ).bind(username.trim(), password).first();

        if (!user) {
          return Response.json(
            { success: false, message: "Username atau password salah!" },
            { status: 401 }
          );
        }
        return Response.json({ success: true, user });
      } catch (e) {
        return Response.json(
          { success: false, message: "Terjadi kesalahan server." },
          { status: 500 }
        );
      }
    }

    // 2. API Ganti Password Mandiri
    if (url.pathname === "/api/change-password" && request.method === "POST") {
      try {
        const { username, oldPassword, newPassword } = await request.json();

        if (!newPassword || newPassword.length < 6) {
          return Response.json(
            { success: false, message: "Password baru minimal 6 karakter." },
            { status: 400 }
          );
        }

        const user = await env.DB.prepare(
          "SELECT id FROM users WHERE username = ? AND password = ?"
        ).bind(username.trim(), oldPassword).first();

        if (!user) {
          return Response.json(
            { success: false, message: "Password lama tidak sesuai!" },
            { status: 401 }
          );
        }

        await env.DB.prepare(
          "UPDATE users SET password = ? WHERE id = ?"
        ).bind(newPassword, user.id).run();

        return Response.json({
          success: true,
          message: "Password berhasil diperbarui!"
        });
      } catch (e) {
        return Response.json(
          { success: false, message: "Gagal memperbarui password." },
          { status: 500 }
        );
      }
    }

    // 3. Tampilkan halaman website utama
    return env.ASSETS.fetch(request);
  }
};
