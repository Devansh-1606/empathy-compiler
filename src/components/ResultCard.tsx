import { AlertTriangle, Check, Copy, CornerDownLeft } from "lucide-react";
import type { TransformResponse } from "../types";

interface ResultCardProps {
  result: TransformResponse | null;
  loading: boolean;
  error: string | null;
  copied: boolean;
  isTauri: boolean;
  onCopy: () => void;
  onReplace: () => void;
}

export function ResultCard({
  result,
  loading,
  error,
  copied,
  isTauri,
  onCopy,
  onReplace,
}: ResultCardProps) {
  const panelTone = error
    ? "border-[#ead5cd] bg-[#fbf0ed]"
    : result
      ? "border-[#d0dfd1] bg-[#edf4ec]"
      : "border-[#e1e8de] bg-[#f4f6f1]";

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div
        className={`flex min-h-[86px] flex-1 overflow-y-auto rounded-xl border p-3 text-[13px] leading-relaxed ${panelTone}`}
      >
        {loading ? (
          <div className="w-full space-y-2 py-1.5">
            <div className="animate-shimmer h-3 w-11/12 rounded" />
            <div className="animate-shimmer h-3 w-3/4 rounded" />
          </div>
        ) : error ? (
          <div className="flex items-start gap-1.5 text-xs text-[#9e4433]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="leading-snug">{error}</span>
          </div>
        ) : result ? (
          <p className="whitespace-pre-wrap select-text text-[#24382c]">
            {result.rewritten_message}
          </p>
        ) : (
          <p className="text-[12px] text-[#5e6f65]">
            Pick a mode above to rewrite your message.
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={!result || loading}
          onClick={onCopy}
          className="inline-flex h-7 items-center gap-1 rounded-[10px] border border-[#cfddd1] bg-[#f6f8f3] px-3 text-[11.5px] font-semibold text-[#2f4b3b] transition-colors hover:bg-[#e9f0e6] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#4e7a63]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!result || loading || !isTauri}
          onClick={onReplace}
          title={isTauri ? "Replace text in active app (Enter)" : "Desktop overlay only"}
          className="inline-flex h-7 items-center gap-1 rounded-[10px] border border-[#4e7a63] bg-[#4e7a63] px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#436b56] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          <CornerDownLeft className="h-3 w-3" />
          <span>Replace</span>
        </button>
      </div>
    </div>
  );
}
