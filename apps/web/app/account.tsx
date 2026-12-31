"use client";
import { useEffect, useRef, useState } from "react";
type User = { name: string; email: string };
type GoogleID = {
  initialize: (options: {
    client_id: string;
    nonce: string;
    callback: (result: { credential: string }) => void;
  }) => void;
  renderButton: (target: HTMLElement, opts: Record<string, string>) => void;
  disableAutoSelect: () => void;
};
const googleID = () =>
  (window as Window & { google?: { accounts: { id: GoogleID } } }).google
    ?.accounts.id;
let loading: Promise<void> | undefined;
async function loadGoogle() {
  if (googleID()) return;
  if (!loading)
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loading = undefined;
        reject(new Error("Google unavailable"));
      };
      document.head.appendChild(script);
    });
  await loading;
}
async function api(action: string, body?: object) {
  const response = await fetch("/api/auth/" + action, {
    cache: "no-store",
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(body),
  });
  if (action === "session" && response.status === 401) return { user: null };
  if (!response.ok) throw new Error("Auth unavailable");
  return response.json();
}
export default function Account() {
  const [user, setUser] = useState<User | null>(null);
  const [state, set] = useState("checking");
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    const check = () =>
      api("session")
        .then((result) => {
          if (!active) return;
          setUser(result.user);
          set((old) => (old === "google" && !result.user ? "google" : "ready"));
        })
        .catch(() => {
          if (active) set("offline");
        });
    check();
    const refresh = () => {
      if (!document.hidden) check();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  async function signIn() {
    set("loading");
    try {
      const [{ clientId, nonce }] = await Promise.all([
        api("start", {}),
        loadGoogle(),
      ]);
      const id = googleID();
      if (!target.current) return;
      if (!id) throw new Error();
      id.initialize({
        client_id: clientId,
        nonce,
        callback: async ({ credential }) => {
          set("loading");
          try {
            const result = await api("google", { credential });
            setUser(result.user);
            set((old) =>
              old === "google" && !result.user ? "google" : "ready",
            );
          } catch {
            set("failed");
          }
        },
      });
      target.current.replaceChildren();
      set("google");
      id.renderButton(target.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        locale: "th",
        shape: "pill",
      });
    } catch {
      set("failed");
    }
  }
  async function logout() {
    set("loading");
    try {
      await api("logout", {});
      setUser(null);
      set("ready");
      googleID()?.disableAutoSelect();
    } catch {
      set("failed");
    }
  }
  return (
    <section
      aria-label="บัญชี"
      style={{
        border: "1px solid var(--line)",
        borderRadius: 14,
        padding: 14,
        marginBottom: 16,
        overflowWrap: "anywhere",
      }}
    >
      <strong>{user?.name || (user ? "บัญชี Google" : "บัญชีของฉัน")}</strong>
      {user && <div>{user.email}</div>}
      <p style={{ fontSize: 13, margin: "5px 0 10px" }}>
        สมุดและลายมืออยู่ในเบราว์เซอร์นี้ ทุกบัญชีบนเครื่องนี้ที่ใช้เบราว์เซอร์โปรไฟล์เดียวกันเปิดดูได้
        ไม่มีการซิงก์ข้ามเครื่อง
      </p>
      <p style={{ fontSize: 13, marginBottom: 12 }}>
        {!user &&
          "ใช้สมุดได้โดยไม่ต้องล็อกอิน เมื่อกดเข้าสู่ระบบ หมึกจะเชื่อมต่อ Google และใช้คุกกี้เพื่อยืนยันตัวตน "}
        <a
          style={{ color: "#2354a5", textDecoration: "underline" }}
          href="/policies.html#cookies"
          target="_blank"
          rel="noopener"
        >
          คุกกี้และความเป็นส่วนตัว
        </a>
      </p>
      <div role="status">
        {state === "checking"
          ? "กำลังตรวจสอบบัญชี…"
          : state === "offline"
            ? "ระบบบัญชียังไม่พร้อม ใช้สมุดในเครื่องต่อได้"
            : state === "loading"
              ? "กำลังเชื่อมต่อ…"
              : state === "failed"
                ? "เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง"
                : ""}
      </div>
      <div ref={target} hidden={state !== "google"} />
      {["ready", "failed", "offline"].includes(state) && (
        <button type="button" className="wide" onClick={user ? logout : signIn}>
          {user
            ? "ออกจากระบบ"
            : state === "offline"
              ? "ลองเชื่อมต่อ Google อีกครั้ง"
              : "เข้าสู่ระบบด้วย Google"}
        </button>
      )}
    </section>
  );
}
