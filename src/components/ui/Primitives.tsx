"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, MoreVertical, X } from "lucide-react";

/**
 * Consistent header for every module so its purpose and product pillar are immediately clear.
 */
export function ModuleHeader({
  pillar,
  title,
  purpose,
  roleHint,
  primaryAction,
}: {
  pillar: string;
  title: string;
  purpose: string;
  roleHint?: string;
  primaryAction?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-amber-400">
            {pillar}
          </span>
          {roleHint && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {roleHint}
            </span>
          )}
        </div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          {title}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">{purpose}</p>
      </div>
      {primaryAction && <div className="shrink-0">{primaryAction}</div>}
    </div>
  );
}

/**
 * Right-hand slide-over drawer so forms never clutter the main interactive workspace.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export interface MenuItem {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "danger" | "primary";
}

/**
 * Compact button dropdown menu so rows stay clean without a wall of buttons.
 */
export function ActionMenu({
  label = "Actions",
  items,
  compact = false,
}: {
  label?: string;
  items: MenuItem[];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium transition ${
          compact ? "p-1.5" : "px-2.5 py-1.5 text-xs"
        }`}
        aria-expanded={open}
      >
        {compact ? (
          <MoreVertical className="w-4 h-4" />
        ) : (
          <>
            <span>{label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </>
        )}
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white shadow-lg border border-slate-200 py-1 z-30"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`w-full text-left px-3 py-2 text-xs font-medium transition disabled:opacity-40 ${
                item.tone === "danger"
                  ? "text-rose-600 hover:bg-rose-50"
                  : item.tone === "primary"
                    ? "text-emerald-700 hover:bg-emerald-50"
                    : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Collapsible disclosure panel for advanced filters, secondary options, or role-locked tools.
 */
export function Collapsible({
  title,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          )}
          <span>{title}</span>
        </div>
        {badge && (
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
            {badge}
          </span>
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-100">
          {children}
        </div>
      )}
    </div>
  );
}

const TRIP_STAGES = [
  { key: "allotted", label: "Allotted", hint: "RC & Driver" },
  { key: "loaded", label: "Loaded", hint: "LR & E-Way" },
  { key: "in_transit", label: "In Transit", hint: "80% Advance" },
  { key: "delivered", label: "Delivered", hint: "POD Front/Back" },
  { key: "settled", label: "Settled", hint: "20% Balance" },
] as const;

/**
 * Visual 5-stage propagation stepper so trip progression is unmistakable.
 */
export function PropagationStepper({
  currentStatus,
}: {
  currentStatus: "allotted" | "loaded" | "in_transit" | "delivered" | "settled";
}) {
  const currentIndex = TRIP_STAGES.findIndex((s) => s.key === currentStatus);

  return (
    <div className="grid grid-cols-5 gap-1.5 w-full">
      {TRIP_STAGES.map((stage, idx) => {
        const done = idx < currentIndex || currentStatus === "settled";
        const active = idx === currentIndex && currentStatus !== "settled";
        return (
          <div key={stage.key} className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  done
                    ? "bg-emerald-600 text-white"
                    : active
                      ? "bg-amber-500 text-slate-950 ring-2 ring-amber-200"
                      : "bg-slate-200 text-slate-500"
                }`}
              >
                {done ? <Check className="w-3 h-3" /> : idx + 1}
              </div>
              <div
                className={`h-0.5 flex-1 rounded ${
                  idx === TRIP_STAGES.length - 1
                    ? "bg-transparent"
                    : done
                      ? "bg-emerald-500"
                      : "bg-slate-200"
                }`}
              />
            </div>
            <div className="mt-1">
              <div
                className={`text-[11px] font-semibold leading-tight ${
                  active
                    ? "text-amber-700"
                    : done
                      ? "text-emerald-700"
                      : "text-slate-400"
                }`}
              >
                {stage.label}
              </div>
              <div className="text-[10px] text-slate-400 hidden sm:block">
                {stage.hint}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
