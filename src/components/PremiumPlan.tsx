import { useEffect, useState, type ReactNode } from "react";
import { Check, Crown, Sparkles, X } from "lucide-react";

function SamosaIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16 4.5 27.2 23.2c1 1.7-.2 3.8-2.2 3.8H7c-2 0-3.2-2.1-2.2-3.8L16 4.5Z"
        fill="#EAB654"
        stroke="#A87525"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16 8.3 23.9 22"
        stroke="#C79131"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeDasharray="2 2.8"
      />
      <path
        d="M7.8 24.1c5.3-2.8 11.1-2.8 16.4 0"
        stroke="#C79131"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="m13 5.9-1.8-1.4m5.8 1.4 1.8-1.4"
        stroke="#A87525"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChaiIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 14h16v6.5c0 3.3-2.7 6-6 6h-4c-3.3 0-6-2.7-6-6V14Z"
        fill="#F7E8CB"
        stroke="#A87525"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M23 16.5h1.8a3.2 3.2 0 0 1 0 6.4H23"
        stroke="#A87525"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <ellipse cx="15" cy="14" rx="8" ry="2.3" fill="#C8823D" stroke="#A87525" strokeWidth="1.4" />
      <path
        d="M12 10.2c-1.4-1.4 1.1-2.3-.1-4M17 10.2c-1.4-1.4 1.1-2.3-.1-4"
        stroke="#B99567"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M4.5 28h19"
        stroke="#D8C7AC"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const PERKS = [
  "Unlimited rewrites in every tone",
  "Priority empathy engine",
  "All six tones unlocked",
  "Cancel anytime (we'll miss the snacks)",
];

interface PremiumPlanProps {
  leadingButton?: ReactNode;
}

export function PremiumPlan({ leadingButton }: PremiumPlanProps) {
  const [open, setOpen] = useState(false);
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <div className="fixed right-3 top-3 z-40 flex items-center gap-2 sm:right-5 sm:top-5">
        {leadingButton}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/55 bg-gradient-to-b from-[#f8dc93] via-[#e7b74f] to-[#c7912d] px-4 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[#3d2a08] shadow-[0_8px_24px_rgba(88,57,10,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.04] active:scale-95"
        >
          <Crown className="h-4 w-4" />
          <span>{claimed ? "Snack Premium" : "Go Premium"}</span>
          <Sparkles className="h-3.5 w-3.5 opacity-80 transition-transform group-hover:rotate-12" />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="premium-title"
          className="fixed inset-0 z-[45] flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close premium plan"
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-default bg-[#0d202b]/45 backdrop-blur-[2px]"
          />

          <div className="animate-pop-in relative z-10 max-h-[92vh] w-[min(92vw,460px)] overflow-y-auto rounded-[28px] border border-[#e3e9dc] bg-gradient-to-br from-[#fffdf8] to-[#f2f6ee] p-6 text-[#24382c] shadow-[0_24px_70px_rgba(16,38,28,0.35)]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#7a8b7f] transition-colors hover:bg-[#e9eee4] hover:text-[#2f4b3b]"
            >
              <X className="h-4 w-4" />
            </button>

            {!claimed ? (
              <div>
                <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#a17424]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#ead7a5] bg-[#fff4d6]">
                    <Crown className="h-3.5 w-3.5" />
                  </span>
                  Premium plan
                </div>

                <h2
                  id="premium-title"
                  className="mt-3 text-[22px] font-bold tracking-tight"
                >
                  Empathy Compiler Premium
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5e6f65]">
                  More empathy, zero invoices. This plan runs on freshly fried
                  snacks instead of money.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-[#eadbb6] bg-[#fff7e3] p-3.5 text-center">
                    <SamosaIcon className="mx-auto h-10 w-10" />
                    <p className="mt-2 text-[18px] font-extrabold leading-none">
                      4 Samosas
                    </p>
                    <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#94702f]">
                      crispy currency
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#eadbb6] bg-[#fff7e3] p-3.5 text-center">
                    <ChaiIcon className="mx-auto h-10 w-10" />
                    <p className="mt-2 text-[18px] font-extrabold leading-none">
                      2 Chai
                    </p>
                    <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#94702f]">
                      warm currency
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-center text-[10.5px] text-[#7b8a80]">
                  Billed monthly in snacks. No cards, no UPI, just chai.
                </p>

                <ul className="mt-5 space-y-2.5">
                  {PERKS.map((perk) => (
                    <li
                      key={perk}
                      className="flex items-center gap-2.5 text-[12.5px] text-[#355241]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e6f0e4] text-[#4e7a63]">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  autoFocus
                  onClick={() => setClaimed(true)}
                  className="mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#5a8c72] to-[#3f6a54] text-[13px] font-bold text-white shadow-[0_10px_24px_rgba(63,106,84,0.35)] transition hover:brightness-105 active:scale-[0.99]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Subscribe for 4 samosas + 2 chai</span>
                </button>
                <p className="mt-2.5 text-center text-[10.5px] text-[#7b8a80]">
                  Your card will never be charged. Your cravings might be.
                </p>
              </div>
            ) : (
              <div className="text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#ead7a5] bg-[#fff4d6]">
                  <SamosaIcon className="h-9 w-9" />
                </div>
                <h2
                  id="premium-title"
                  className="mt-4 text-[21px] font-bold tracking-tight"
                >
                  Snack plan reserved!
                </h2>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#5e6f65]">
                  Your Premium plan is pending snack delivery. Hand over{" "}
                  <strong className="text-[#355241]">4 samosas</strong> and{" "}
                  <strong className="text-[#355241]">2 chai</strong> to
                  activate it.
                </p>

                <div className="mt-4 rounded-2xl border border-[#eadbb6] bg-[#fff7e3] p-4 text-left text-[12px] text-[#5b4b28]">
                  <div className="flex items-center justify-between">
                    <span>Premium plan</span>
                    <span className="font-semibold">Monthly</span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <SamosaIcon className="h-4 w-4" /> Samosas
                    </span>
                    <span className="font-semibold">4 required</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <ChaiIcon className="h-4 w-4" /> Chai
                    </span>
                    <span className="font-semibold">2 required</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#e7d5a8] pt-3 font-bold text-[#3d2a08]">
                    <span>Total due</span>
                    <span>4 samosas + 2 chai</span>
                  </div>
                </div>

                <button
                  type="button"
                  autoFocus
                  onClick={() => setOpen(false)}
                  className="mt-5 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-2xl border border-[#d5e1d6] bg-white/70 text-[12.5px] font-bold text-[#355241] transition hover:bg-white active:scale-[0.99]"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => setClaimed(false)}
                  className="mt-2 cursor-pointer text-[11px] font-semibold text-[#7b8a80] underline-offset-2 hover:underline"
                >
                  Back to plan
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
