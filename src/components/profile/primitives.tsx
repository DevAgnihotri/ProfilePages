"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode, type AnchorHTMLAttributes } from "react";
import { Mail, Globe } from "lucide-react";
import type { SVGProps } from "react";
const Github = (p: SVGProps<SVGSVGElement>) => (<svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z"/></svg>);
const Linkedin = (p: SVGProps<SVGSVGElement>) => (<svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2ZM7.1 20.5H3.5V9h3.6v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z"/></svg>);
import type { ContactLink } from "@/data/student";
import { cn } from "@/lib/utils";

export const EASE = [0.25, 0.1, 0.25, 1] as const;

export function FadeIn({ children, delay = 0, y = 24, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function ScrollReveal({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 50%"] });
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} reduce={!!reduce}>
          {w}
        </Word>
      ))}
    </p>
  );
}
function Word({ children, progress, range, reduce }: { children: string; progress: any; range: [number, number]; reduce: boolean }) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return <motion.span style={{ opacity: reduce ? 1 : opacity }} className="mr-[0.25em] inline-block">{children}</motion.span>;
}

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-md px-6 py-3.5 font-display text-sm font-medium tracking-[0.08em] uppercase transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export function PrimaryButton({ className, children, ...p }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...p} className={cn(btnBase, "bg-orange text-azure hover:bg-snow hover:text-obsidian", className)}>{children}</a>;
}
export function SecondaryButton({ className, children, tone = "dark", ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: "dark" | "light" }) {
  return (
    <a {...p} className={cn(btnBase, "border",
      tone === "dark" ? "border-snow/40 text-snow hover:border-orange hover:text-orange" : "border-obsidian/30 text-obsidian hover:border-orange hover:text-orange",
      className)}>{children}</a>
  );
}

export function SectionHeader({ index, label, title, tone = "light" }: { index: string; label: string; title: string; tone?: "light" | "dark" }) {
  return (
    <FadeIn className="mb-14 md:mb-20">
      <p className={cn("label-mono mb-6 flex items-center gap-3", tone === "dark" ? "text-dust" : "text-graphite")}>
        <span className="text-orange">{index}</span><span className="h-px w-8 bg-current opacity-40" />{label}
      </p>
      <h2 className={cn("text-display-lg", tone === "dark" ? "text-snow" : "text-obsidian")}>{title}</h2>
    </FadeIn>
  );
}

const icons = { linkedin: Linkedin, github: Github, email: Mail, portfolio: Globe };
export function LinkIcon({ kind, className }: { kind: ContactLink["kind"]; className?: string }) {
  const I = icons[kind];
  return <I className={className} aria-hidden />;
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12", className)}>{children}</div>;
}
