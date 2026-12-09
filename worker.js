export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Endpoint API untuk login siswa, guru, dan admin
    if (url.pathname === "/api/login" && request.method === "POST") {
      const { username, password } = await request.json();
      const user = await env.DB.prepare(
        "SELECT id, username, nama_lengkap, role, kelas_jabatan FROM users WHERE username = ? AND password = ?"
      ).bind(username, password).first();

      if (!user) {
        return Response.json({ success: false, message: "Username atau password salah" }, { status: 401 });
      }
      return Response.json({ success: true, user });
    }

    // Menampilkan halaman website (index.html & logo.png)
    return env.ASSETS.fetch(request);
  }
};
