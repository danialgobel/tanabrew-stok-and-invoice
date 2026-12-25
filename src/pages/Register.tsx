import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await register(name, email, password);
      sessionStorage.setItem("showWelcomeAnimation", "true");
      navigate("/", { replace: true, state: { showWelcomeAnimation: true } });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal daftar akun";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen px-4 py-8 flex items-center justify-center bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <img
            src="/tanabrew-logo.png"
            alt="Tanabrew Logo"
            width={80}
            height={80}
            className="w-20 h-20 rounded-full object-cover border-2 border-primary bg-primary"
          />
          <h1 className="text-xl font-bold text-primary mt-3">Tanabrew</h1>
          <p className="text-sm text-muted-foreground">Daftar akun baru</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-xl border border-border p-4 space-y-3">
          {error && (
            <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="register-name" className="text-xs text-muted-foreground mb-1 block">Nama</label>
            <input
              id="register-name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <div>
            <label htmlFor="register-email" className="text-xs text-muted-foreground mb-1 block">Email</label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <div>
            <label htmlFor="register-password" className="text-xs text-muted-foreground mb-1 block">Password</label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <p className="rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
            Akun baru otomatis terdaftar sebagai <span className="font-semibold text-foreground">Staff</span>. Hubungi Developer atau Owner jika memerlukan akses Admin.
          </p>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading ? "Memproses..." : "Daftar"}
          </button>
        </form>

        <div className="mt-4 text-center text-sm text-muted-foreground">
          Sudah punya akun?{" "}
          <Link to="/login" className="inline-flex min-h-[44px] items-center px-1 font-semibold text-primary hover:underline">
            Masuk
          </Link>
        </div>
      </div>
    </main>
  );
};

export default Register;
