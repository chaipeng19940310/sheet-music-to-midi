"use client";

import { useState } from "react";

export default function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setStatus("Sending…");
    try {
      const data = new FormData(form);
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      if (res.ok) {
        setStatus("Your message was stored. The owner reads it and replies by email.");
        form.reset();
      } else {
        setStatus("The message could not be stored. Please try again in a moment.");
      }
    } catch {
      setStatus("The message could not be sent. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="contact-email">
        Prefer email? Write to{" "}
        <a href="mailto:hello@sheet-musictomidi.com">hello@sheet-musictomidi.com</a>
      </p>
      <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <label>
        Your email address
        <input type="email" name="email" required autoComplete="email" />
      </label>
      <label>
        Message
        <textarea name="message" required />
      </label>
      <button className="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>
        {busy ? "Sending…" : "Send message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
      </form>
    </>
  );
}
