"use client";
import { CARD_ACTION, CARD_CONTACT_LABEL, CARD_WHATSAPP_LABEL } from "@/components/common/cardContactStyle";
import { WhatsAppIcon } from "@/components/common/WhatsAppShareButton";

import { Mail, Phone } from "lucide-react";
import { agentPath } from "@/features/advisors/paths";
import { useAutoRevealOnReturn } from "@/lib/signupRedirect";
import { toast } from "sonner";
import type { Agent } from "@/data/agents";
import { APP_CONFIG } from "@/constants/app-config";
import { openContactLink, useGatedContact } from "@/lib/hooks/useGatedContact";
import { trackContactTap } from "@/lib/contactTracking";

type Variant = "card" | "hero" | "widget";

const MAIL_BTN = "relative z-20 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

type AgentWithFlags = Agent & { hasPhone?: boolean; hasEmail?: boolean };

/** Call / Email / WhatsApp for an advisor. The number comes from the login-only reveal endpoint. */
export function AgentContactButtons({ agent, variant }: { agent: AgentWithFlags; variant: Variant }) {
  const key = agent.slug || agent.id;
  const { reveal, loading, contact } = useGatedContact(`${APP_CONFIG.API.BASE_URL}/v1/advisors/${encodeURIComponent(String(key))}/reveal-contact`, "the advisor's contact", agentPath(agent));
  const hasPhone = Boolean(agent.hasPhone || agent.phone);
  const hasEmail = Boolean(agent.hasEmail || agent.email);
  // Back from signup / login on the advisor's own page: show the number on the Call button without another tap.
  useAutoRevealOnReturn(
    async () => {
      const r = await reveal();
      if (r?.phone) toast.success(`${agent.name}: ${r.phone}`);
    },
    { onlyOnPath: agentPath(agent), enabled: variant === "hero" },
  );
  const waText = `Hi ${agent.name}, I found your profile on Awasio and would like to inquire about properties in ${agent.area}.`;

  const call = async () => {
    const r = await reveal();
    if (r?.phone) {
      trackContactTap("ADVISOR", key, "CALL_CLICK");
      openContactLink(`tel:${r.phone.replace(/\s+/g, "")}`);
    }
    else if (r) toast.info("No phone number on this profile. Try email or book a visit.");
  };
  const mail = async () => {
    const r = await reveal();
    if (r?.email) openContactLink(`mailto:${r.email}`);
    else if (r) toast.info("No email on this profile.");
  };
  const wa = async () => {
    const r = await reveal();
    const n = r?.whatsapp || r?.phone;
    if (n) {
      trackContactTap("ADVISOR", key, "WHATSAPP_CLICK");
      openContactLink(`https://wa.me/${n.replace(/\D/g, "")}?text=${encodeURIComponent(waText)}`, true);
    }
  };

  return (
    <div className={CARD_ACTION.row}>
      {hasPhone && (
        <button type="button" onClick={call} disabled={loading} aria-label={`Call ${agent.name}`} title={contact?.phone || "Call (login required)"} className={CARD_ACTION.call}>
          <Phone className={CARD_ACTION.icon} />
          <span className="truncate">{contact?.phone || CARD_CONTACT_LABEL}</span>
        </button>
      )}
      {hasPhone && (
        <button type="button" onClick={wa} disabled={loading} aria-label={`WhatsApp ${agent.name}`} className={CARD_ACTION.whatsapp}>
          <WhatsAppIcon className={CARD_ACTION.icon} /> {CARD_WHATSAPP_LABEL}
        </button>
      )}
      {hasEmail && (
        <button type="button" onClick={mail} disabled={loading} aria-label={`Email ${agent.name}`} title={contact?.email || "Email (login required)"} className={MAIL_BTN}>
          <Mail className={CARD_ACTION.icon} />
        </button>
      )}
    </div>
  );
}
