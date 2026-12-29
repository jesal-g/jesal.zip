import { useState } from "react";
import * as api from "./api";

// Google Authenticator sign-in. onSignedIn() runs after the session cookie is set.
const LoginForm = ({ onSignedIn }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.login(code.trim());
      setCode("");
      await onSignedIn();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="grid gap-3 max-w-sm">
      <label className="grid gap-1 text-sm text-gray-500">
        Google Authenticator code
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          autoFocus
          className="w-full bg-white text-2xl tracking-[0.3em] text-gray-900 border border-gray-300 rounded px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={code.length !== 6 || busy}
        className="justify-self-start bg-gray-800 hover:bg-gray-700 text-white px-4 py-1.5 rounded disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {busy ? "Checking…" : "Sign in"}
      </button>
      <p className="text-xs text-gray-500">This device stays signed in for 60 days.</p>
    </form>
  );
};

export default LoginForm;
