"use client";
import { createAuthClient } from "@neon/auth/next";
import { CircleUserRound, Turtle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./account.css";
import { version } from "../lab/catalog";
import { forget } from "../lab/resume";
export default function Account({
  local,
  configured,
  signed,
  compact = false,
  beforeExit,
  beforeLogin,
}: {
  beforeLogin?: () => void;
  compact?: boolean;
  local: boolean;
  configured: boolean;
  signed: boolean;
  beforeExit?: () => Promise<boolean>;
}) {
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"login" | "register" | "reset" | "change">("login");
  const [busy, setBusy] = useState(false);
  const [identity, setIdentity] = useState("");
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (query.has("token")) {
      setMode("change");
      setOpen(true);
    } else if (query.has("error") || query.has("neon_auth_session_verifier")) {
      setMessage("Sign-in could not be completed. Please try again.");
      setOpen(true);
    }
  }, []);
  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    if (!signed || local) return;
    let live = true;
    createAuthClient()
      .getSession()
      .then(({ data }) => {
        if (live) setIdentity(data?.user.email ?? "");
      })
      .catch(() => {
        if (live) setMessage("Could not load account details.");
      });
    return () => {
      live = false;
    };
  }, [open, signed, local]);
  function switchMode(next: typeof mode) {
    setMode(next);
    setMessage("");
    setPassword("");
  }
  async function action(type: string) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (signed && beforeExit && !(await beforeExit())) return;
      if (["one", "two", "login", "register", "google"].includes(type)) beforeLogin?.();
      if (local) {
        const res = await fetch("/api/lab", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "fixture", version, id: type }),
        });
        if (!res.ok) throw Error();
        window.location.reload();
        return;
      }
      const client = createAuthClient();
      const back = new URL(location.pathname, location.origin);
      const current = new URLSearchParams(location.search).get("chapter");
      if (current) back.searchParams.set("chapter", current);
      const callbackURL = back.href;
      const token = new URLSearchParams(location.search).get("token");
      const result =
        type === "logout"
          ? await client.signOut()
          : type === "google"
            ? await client.signIn.social({
                provider: "google",
                callbackURL,
                errorCallbackURL: `${callbackURL}${current ? "&" : "?"}error=oauth`,
              })
            : type === "register"
              ? await client.signUp.email({ email, password, name: email.split("@")[0], callbackURL })
              : type === "reset"
                ? await client.requestPasswordReset({ email, redirectTo: callbackURL })
                : type === "change" && token
                  ? await client.resetPassword({ token, newPassword: password })
                  : await client.signIn.email({ email, password, callbackURL });
      if (result.error) {
        forget();
        setMessage(
          result.error.code === "INVALID_EMAIL_OR_PASSWORD"
            ? "Email or password didn’t match. New here? Choose Sign up. If you joined with Google, use Google or reset your password."
            : (result.error.message ?? "Sign-in failed"),
        );
        return;
      }
      if (type === "register" && result.data && "token" in result.data && result.data.token) {
        window.location.assign(callbackURL);
        return;
      }
      if (type === "change") {
        window.history.replaceState(null, "", callbackURL);
        switchMode("login");
        setMessage("Password updated. Sign in with your new password.");
        return;
      }
      if (type === "reset" || type === "register") {
        setPassword("");
        setMessage(
          type === "reset"
            ? "Check your inbox for a password reset link."
            : "Check your inbox to verify your email, then sign in.",
        );
        return;
      }
      if (type !== "google") window.location.assign(callbackURL);
    } catch {
      forget();
      setMessage("Account service unavailable. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  const label = signed ? "Account" : "Sign in";
  const title = signed
    ? "Your account"
    : mode === "register"
      ? "Create your account"
      : mode === "reset"
        ? "Reset password"
        : mode === "change"
          ? "New password"
          : "Welcome back";
  const standard = mode === "login" || mode === "register";
  return (
    <div className="account">
      <button
        className={compact ? "lab-icon" : undefined}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {compact ? <CircleUserRound /> : label}
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="account-modal"
          aria-label={title}
          onClose={() => {
            setOpen(false);
            setIdentity("");
            switchMode(new URLSearchParams(location.search).has("token") ? "change" : "login");
          }}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <div className="account-card">
            <button
              className="account-close"
              aria-label="Close account"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
            <Turtle aria-hidden="true" className="account-turtle" />
            <h2>{title}</h2>
            {signed ? (
              <>
                {identity && <strong>{identity}</strong>}
                <button className="primary" disabled={busy} onClick={() => action("logout")}>
                  Sign out
                </button>
              </>
            ) : local ? (
              <>
                <strong>Local test profiles</strong>
                {["one", "two"].map((id) => (
                  <button key={id} disabled={busy} onClick={() => action(id)}>
                    Test profile {id}
                  </button>
                ))}
              </>
            ) : configured ? (
              <>
                {standard && (
                  <div className="account-options">
                    <button
                      disabled={busy}
                      aria-pressed={mode === "login"}
                      onClick={() => switchMode("login")}
                    >
                      Sign in
                    </button>
                    <button
                      disabled={busy}
                      aria-pressed={mode === "register"}
                      onClick={() => switchMode("register")}
                    >
                      Sign up
                    </button>
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    action(mode);
                  }}
                >
                  {mode !== "change" && (
                    <label>
                      Email
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                  )}
                  {mode !== "reset" && (
                    <label>
                      Password
                      <input
                        type="password"
                        placeholder={mode === "login" ? "Enter your password" : "Choose a password"}
                        required
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                  )}
                  <button className="primary" disabled={busy} type="submit">
                    {busy
                      ? "Please wait…"
                      : mode === "login"
                        ? "Sign in with email"
                        : mode === "register"
                          ? "Create account"
                          : mode === "reset"
                            ? "Send reset link"
                            : "Set new password"}
                  </button>
                </form>
                {(mode === "login" || mode === "reset") && (
                  <button
                    className="account-link"
                    disabled={busy}
                    onClick={() => switchMode(mode === "reset" ? "login" : "reset")}
                  >
                    {mode === "reset" ? "Back to sign in" : "Forgot password?"}
                  </button>
                )}
                {standard && (
                  <>
                    <div className="account-divider">or</div>
                    <button disabled={busy} onClick={() => action("google")}>
                      Continue with Google
                    </button>
                  </>
                )}
              </>
            ) : (
              <span>Connect Neon Auth to sign in. Guest practice is available.</span>
            )}
            <span role="status">{message}</span>
          </div>
        </dialog>
      )}
    </div>
  );
}
