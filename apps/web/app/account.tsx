"use client";
import { createAuthClient } from "@neon/auth/next";
import { CircleUserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { version } from "../lab/catalog";
import { forget } from "../lab/resume";
export default function Account({
  local,
  configured,
  signed,
  compact = false,
  ask = 0,
  beforeExit,
  beforeLogin,
}: {
  ask?: number;
  beforeLogin?: () => void;
  compact?: boolean;
  local: boolean;
  configured: boolean;
  signed: boolean;
  beforeExit: () => Promise<boolean>;
}) {
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const host = useRef<HTMLDivElement>(null);
  const asked = useRef(ask);
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    if (asked.current === ask) return;
    asked.current = ask;
    setInvited(true);
    setOpen(true);
  }, [ask]);
  useEffect(() => {
    if (open && invited)
      host.current?.querySelector<HTMLElement>(".popover :is(input, button)")?.focus();
  }, [open, invited]);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  async function action(type: string) {
    try {
      if (signed && !(await beforeExit())) return;
      if (["one", "two", "login", "register", "google"].includes(type)) beforeLogin?.();
      if (local) {
        const reset = ["new", "partial", "won"].includes(type);
        const res = await fetch("/api/lab", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: reset ? "reset" : "fixture", version, id: type }),
        });
        if (!res.ok) throw Error();
        window.location.reload();
        return;
      }
      const client = createAuthClient();
      const callbackURL = window.location.origin;
      const token = new URLSearchParams(location.search).get("token");
      const result =
        type === "logout"
          ? await client.signOut()
          : type === "google"
            ? await client.signIn.social({
                provider: "google",
                callbackURL,
                errorCallbackURL: callbackURL + "/?error=oauth",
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
        setMessage(result.error.message ?? "Sign-in failed");
        return;
      }
      if (type === "register" && result.data && "token" in result.data && result.data.token) {
        window.location.assign(callbackURL);
        return;
      }
      if (type === "reset" || type === "register") {
        setMessage("Check your inbox if verification is required. Then sign in.");
        return;
      }
      if (type !== "google") window.location.assign(callbackURL);
    } catch {
      forget();
      setMessage("Account service unavailable. Please retry.");
    }
  }
  const label = signed ? "Account" : "Sign in";
  return (
    <div className="account" ref={host}>
      <button
        className={compact ? "lab-icon" : undefined}
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => {
          setInvited(false);
          setOpen(!open);
        }}
      >
        {compact ? <CircleUserRound /> : label}
      </button>
      {open && (
        <section className="popover">
          {invited && !signed && (
            <p className="invite">Sign in to check your work. Your code comes with you.</p>
          )}
          {signed ? (
            <>
              <button onClick={() => action("logout")}>Sign out</button>
              {local && (
                <>
                  <strong>Reset this test profile</strong>
                  {["new", "partial", "won"].map((id) => (
                    <button
                      key={id}
                      onClick={() => confirm("Erase this profile's saves?") && action(id)}
                    >
                      Reset to {id}
                    </button>
                  ))}
                </>
              )}
            </>
          ) : local ? (
            <>
              <strong>Local test profiles</strong>
              {["one", "two"].map((id) => (
                <button key={id} onClick={() => action(id)}>
                  Test profile {id}
                </button>
              ))}
            </>
          ) : configured ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action("login");
              }}
            >
              <input
                type="email"
                placeholder="Email"
                aria-label="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                type="password"
                placeholder="Password"
                aria-label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {new URLSearchParams(window.location.search).has("token") ? (
                <button type="button" onClick={() => action("change")}>
                  Set new password
                </button>
              ) : (
                <>
                  <button type="submit">Sign in with email</button>
                  <button type="button" onClick={() => action("register")}>
                    Register
                  </button>
                  <button type="button" onClick={() => action("reset")}>
                    Forgot password
                  </button>
                  <button type="button" onClick={() => action("google")}>
                    Continue with Google
                  </button>
                </>
              )}
            </form>
          ) : (
            <span>Connect Neon Auth to sign in. Guest practice is available.</span>
          )}
          <span role="status">{message}</span>
        </section>
      )}
    </div>
  );
}
