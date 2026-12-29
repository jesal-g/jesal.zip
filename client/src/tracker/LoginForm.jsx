import { useState } from "react";
import Button from "../ui/Button";
import { Field, Input } from "../ui/fields";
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
      <Field label="Google Authenticator code">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          autoFocus
          className="w-full !text-2xl tracking-[0.3em]"
        />
      </Field>
      {error && <p role="alert" className="font-sans text-red-700">{error}</p>}
      <Button type="submit" disabled={code.length !== 6 || busy} className="justify-self-start">{busy ? "Checking…" : "Sign in"}</Button>
      <p className="font-sans text-sm text-gray-600">This device stays signed in for 60 days.</p>
    </form>
  );
};

export default LoginForm;
