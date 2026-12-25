"use client";

import { useState } from "react";
import { AdminIcon } from "./icons";

interface Template {
  label: string;
  message: string;
}

/** Tombol WhatsApp dengan beberapa template pesan (salin / buka WA). */
export function WaTemplates({ phone, templates }: { phone: string; templates: Template[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  const digits = phone.replace(/\D/g, "");

  async function copy(message: string, label: string) {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // clipboard ditolak — abaikan
    }
  }

  return (
    <div className="space-y-2">
      {templates.map((t) => {
        const message = t.message.replace(/\{nomor\}/g, phone);
        const href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
        return (
          <div key={t.label} className="rounded-lg border border-neutral-200/80 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-neutral-700">{t.label}</p>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => copy(message, t.label)}
                  className="rounded-md px-1.5 py-1 text-[11px] font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
                >
                  {copied === t.label ? "Tersalin" : "Salin"}
                </button>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  <AdminIcon name="chat" className="h-3 w-3" />
                  Kirim
                </a>
              </div>
            </div>
            <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-neutral-400">{message}</p>
          </div>
        );
      })}
    </div>
  );
}
