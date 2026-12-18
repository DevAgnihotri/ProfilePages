import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getLocalUser, isAllowedCredentials, setLocalUser } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Admin sign in — Student Profiles" },
      { name: "description", content: "Sign in to create and edit student profiles." },
      { property: "og:title", content: "Admin sign in — Student Profiles" },
      { property: "og:description", content: "Sign in to manage student profiles." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState((import.meta.env["VITE_EMAIL"] as string) || (import.meta.env["VITE_USERNAME"] as string) || "");
  const [password, setPassword] = useState((import.meta.env["VITE_PASSWORD"] as string) || "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (getLocalUser()) {
      navigate({ to: "/" });
      return;
    }
    supabase.auth.getUser().then(({ data }) => { if (data.user) navigate({ to: "/" }); });
    const { data: sub } = supabase.auth.onAuthStateChange((e) => { if (e === "SIGNED_IN") navigate({ to: "/" }); });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");

    // Check if entered credentials match allowed dev/admin credentials
    if (isAllowedCredentials(email, password)) {
      setLocalUser(email.includes("@") ? email : `${email}@gmail.com`, "devagnihotri");
      setBusy(false);
      navigate({ to: "/" });
      return;
    }

    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      setMsg(error ? error.message : "Check your email to confirm your account, then sign in.");
    }
    setBusy(false);
  };

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setMsg(error.message);
  };

  const input = "w-full rounded-md border border-border bg-card px-4 py-3 text-obsidian focus:border-orange focus:outline-none";
  return (
    <div className="grid min-h-screen place-items-center bg-obsidian px-5">
      <div className="w-full max-w-md rounded-md bg-snow p-8 md:p-10">
        <Link to="/" className="label-mono text-graphite hover:text-orange">← All profiles</Link>
        <h1 className="mt-6 text-display-md text-obsidian">{mode === "in" ? "Admin sign in" : "Create account"}</h1>
        <p className="mt-2 text-sm text-graphite">Only admins can create and edit profiles.</p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          <input className={input} type="text" required placeholder="Email or username" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={input} type="password" required minLength={1} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button disabled={busy} className="w-full rounded-md bg-orange py-3.5 font-display text-sm uppercase tracking-[0.08em] text-azure hover:bg-obsidian hover:text-snow disabled:opacity-50">
            {mode === "in" ? "Sign in" : "Sign up"}
          </button>
        </form>
        <button onClick={google} className="mt-3 w-full rounded-md border border-obsidian/30 py-3.5 font-display text-sm uppercase tracking-[0.08em] text-obsidian hover:border-orange hover:text-orange">
          Continue with Google
        </button>
        {msg && <p className="mt-4 text-sm text-graphite">{msg}</p>}
        <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-6 text-sm text-graphite underline-offset-4 hover:underline">
          {mode === "in" ? "No account? Sign up" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
