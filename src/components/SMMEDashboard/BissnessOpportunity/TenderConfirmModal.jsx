import React, { useEffect } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { NAVY } from "./opportunitiesService";

export default function TenderConfirmModal({ opportunity, submitting, error, onClose, onConfirm }) {
  // Close on Escape, unless the application is being sent.
  useEffect(() => {
    if (!opportunity) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [opportunity, submitting, onClose]);

  if (!opportunity) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tender-confirm-title"
        className="w-full max-w-md bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="tender-confirm-title" className="text-lg font-bold" style={{ color: NAVY }}>
            Confirm Tender Application
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close confirmation"
            className="text-neutral-500 hover:text-neutral-900 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <p className="mt-3 break-words text-sm leading-6 text-neutral-600">
          Apply for <strong>{opportunity.title}</strong>?
        </p>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={18} className="shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="border border-neutral-300 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: NAVY }}
          >
            {submitting && <Loader2 size={17} className="animate-spin" />}
            {submitting ? "Applying..." : "Confirm Application"}
          </button>
        </div>
      </div>
    </div>
  );
}