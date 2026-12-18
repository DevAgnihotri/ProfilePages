"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { MarkdownContent } from "./markdown-content";

export type MediaSlide =
  | { kind: "video"; src: string; embedUrl: string | null; label?: string }
  | { kind: "image"; src: string; alt: string };

export function DetailDialog({
  open,
  onClose,
  title,
  subtitle,
  badge,
  meta,
  markdown,
  slides,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: string;
  meta?: { label: string; value: string }[];
  markdown?: string;
  slides: MediaSlide[];
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [open, title]);

  useEffect(() => {
    if (!open) return;
    document.body.dataset.dialogOpen = "true";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (slides.length > 1) {
        if (e.key === "ArrowRight") setIndex((i) => (i + 1) % slides.length);
        if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + slides.length) % slides.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      delete document.body.dataset.dialogOpen;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, slides.length]);

  const hasMedia = slides.length > 0;
  const current = slides[index];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-obsidian/80 p-4 backdrop-blur-sm sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[88vh] w-full max-w-[94vw] xl:max-w-7xl flex-col overflow-hidden rounded-xl border border-border bg-snow shadow-2xl"
          >
            {/* Top Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border bg-obsidian px-6 py-5 text-snow">
              <div>
                {badge && (
                  <p className="label-mono mb-1 text-[11px] uppercase tracking-wider text-orange">
                    {badge}
                  </p>
                )}
                <h2 className="font-display text-2xl font-medium text-snow sm:text-3xl">
                  {title}
                </h2>
                {subtitle && <p className="mt-1 text-sm text-dust">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close details"
                className="rounded-md border border-snow/20 p-2 text-snow/80 transition-colors hover:border-orange hover:text-orange cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body: Left Scrollable Markdown & Info, Right Pinned Media Slider */}
            <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-12">
              <div
                className={`min-h-0 overflow-y-auto space-y-5 p-6 sm:p-8 ${
                  hasMedia ? "lg:col-span-6 lg:border-r lg:border-border" : "lg:col-span-12"
                }`}
              >
                {meta && meta.length > 0 && (
                  <dl className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
                    {meta.map((m) => (
                      <div key={m.label}>
                        <dt className="label-mono text-[10px] uppercase tracking-wider text-graphite/70">
                          {m.label}
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium text-obsidian">{m.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {markdown ? (
                  <div className="prose-sm max-w-none">
                    <MarkdownContent content={markdown} />
                  </div>
                ) : (
                  <p className="text-sm italic text-graphite">No detailed notes added yet.</p>
                )}
              </div>

              {hasMedia && current && (
                <div className="flex flex-col justify-between bg-obsidian/5 p-6 sm:p-8 lg:col-span-6">
                  <div className="relative overflow-hidden rounded-lg border border-border bg-obsidian">
                    {current.kind === "video" ? (
                      current.embedUrl ? (
                        <iframe
                          src={current.embedUrl}
                          title={current.label || title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="aspect-[16/10] w-full border-0"
                        />
                      ) : (
                        <video src={current.src} controls className="aspect-[16/10] w-full" />
                      )
                    ) : (
                      <img
                        src={current.src}
                        alt={current.alt}
                        className="aspect-[16/10] w-full object-contain bg-obsidian"
                      />
                    )}

                    {slides.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
                          aria-label="Previous media"
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-obsidian/80 p-2 text-snow backdrop-blur transition-colors hover:bg-orange hover:text-azure cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIndex((i) => (i + 1) % slides.length)}
                          aria-label="Next media"
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-obsidian/80 p-2 text-snow backdrop-blur transition-colors hover:bg-orange hover:text-azure cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {slides.length > 1 && (
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="label-mono text-xs text-graphite">
                        {index + 1} / {slides.length}
                      </span>
                      <div className="flex gap-1.5 overflow-x-auto">
                        {slides.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setIndex(idx)}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === index ? "w-6 bg-orange" : "w-2 bg-border hover:bg-graphite"
                            }`}
                            aria-label={`Go to slide ${idx + 1}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
