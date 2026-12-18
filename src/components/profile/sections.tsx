"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowUpRight, Download, FileText, Menu, Play, X, ArrowRight } from "lucide-react";
import { useProfileSlug, useStudent } from "@/data/student-context";
import type { Project, Experience } from "@/data/student-data";
import { Container, EASE, FadeIn, LinkIcon, PrimaryButton, ScrollReveal, SecondaryButton, SectionHeader } from "./primitives";
import { DetailDialog, type MediaSlide } from "./detail-dialog";

const navItems = [
  { label: "About", href: "#about" },
  { label: "Skills", href: "#skills" },
  { label: "Projects", href: "#projects" },
  { label: "Experience", href: "#experience" },
  { label: "Contact", href: "#contact" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
      className="fixed inset-x-0 top-0 z-50 border-b border-snow/10 bg-obsidian/85 backdrop-blur-md"
    >
      <Container className="flex h-16 items-center justify-between">
        <a href="#top" className="label-mono text-dust hover:text-snow transition-colors">Profile <span className="text-orange">/</span> 2026</a>
        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex gap-8">
            {navItems.map((n) => (
              <li key={n.href}><a href={n.href} className="font-display text-sm text-snow/80 transition-colors duration-200 hover:text-orange">{n.label}</a></li>
            ))}
          </ul>
        </nav>
        <button className="md:hidden text-snow p-2" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </Container>
      {open && (
        <nav aria-label="Mobile" className="md:hidden border-t border-snow/10 bg-obsidian">
          <ul className="px-5 py-4">
            {navItems.map((n) => (
              <li key={n.href}><a onClick={() => setOpen(false)} href={n.href} className="block py-3 font-display text-lg text-snow hover:text-orange">{n.label}</a></li>
            ))}
          </ul>
        </nav>
      )}
    </motion.header>
  );
}

export function ProfileImage() {
  const student = useStudent();
  const reduce = useReducedMotion();
  return (
    <motion.figure
      initial={{ opacity: 0, y: reduce ? 0 : 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
      className="relative"
    >
      <div className="absolute -left-3 -top-3 h-16 w-16 border-l-2 border-t-2 border-orange" aria-hidden />
      <img src={student.profileImage} alt={`Portrait of ${student.name}`} width={896} height={1152}
        className="aspect-[4/5] w-full rounded-sm object-cover" />
      <figcaption className="label-mono mt-4 flex justify-between text-dust">
        <span>{student.name}</span>
        <span>{student.imageCaptionLabel?.trim() || (student.profileType === "staff" ? "Staff" : "Student")}</span>
      </figcaption>
    </motion.figure>
  );
}

export function HeroSection() {
  const student = useStudent();
  const ctxSlug = useProfileSlug();
  const params = useParams<{ slug?: string }>();
  const slug = ctxSlug || (typeof params?.slug === "string" ? params.slug : "");
  const firstName = student.name;
  const resumeHref = slug ? `/p/${slug}/resume` : student.resume.url;
  return (
    <section id="top" className="relative min-h-screen bg-obsidian pt-28 pb-16 text-snow md:pt-36">
      <Container className="grid items-end gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.1 }}
            className="label-mono mb-8 text-dust"><span className="text-orange">●</span>&nbsp; {student.profileType === "staff" ? "Curriculum Vitae" : "Student Profile"}</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
            className="text-display-xl">
            <span className="block text-dust/90 text-[0.45em] font-normal tracking-tight mb-3">Hi, I'm</span>
            {firstName}<span className="text-orange">.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.45, ease: EASE }}
            className="mt-8 max-w-xl text-lg leading-relaxed text-snow/80">{student.shortIntroduction}</motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.65, ease: EASE }}
            className="mt-10 flex flex-wrap gap-4">
            <PrimaryButton href="#projects">View projects <ArrowRight className="h-4 w-4" /></PrimaryButton>
            <SecondaryButton href={resumeHref}>View resume <FileText className="h-4 w-4" /></SecondaryButton>
          </motion.div>
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.8 }}
            className="mt-12 flex gap-6" aria-label="Professional links">
            {student.contactLinks.filter((l) => l.kind !== "portfolio").map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noreferrer" aria-label={l.label}
                  className="flex items-center gap-2 text-sm text-dust transition-colors hover:text-orange">
                  <LinkIcon kind={l.kind} className="h-4 w-4" /> {l.label}
                </a>
              </li>
            ))}
          </motion.ul>
        </div>
        <div className="lg:col-span-5 lg:col-start-8 max-w-md lg:max-w-none">
          <ProfileImage />
        </div>
      </Container>
    </section>
  );
}

export function AboutSection() {
  const student = useStudent();
  return (
    <section id="about" className="bg-snow py-24 md:py-36">
      <Container className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FadeIn>
            <p className="label-mono mb-6 text-graphite"><span className="text-orange">01</span> / About</p>
            <h2 className="text-display-lg text-obsidian">About</h2>
            <p className="mt-6 max-w-sm font-display text-xl text-graphite">A little more about the person behind the projects.</p>
          </FadeIn>
        </div>
        <div className="lg:col-span-7">
          <ScrollReveal text={student.about} className="font-display text-display-md text-obsidian" />
        </div>
      </Container>
    </section>
  );
}

export function SkillCategory({ index, name, items }: { index: number; name: string; items: string[] }) {
  return (
    <FadeIn delay={index * 0.08} className="group border-t border-snow/15 py-8 transition-colors duration-200 hover:border-orange">
      <div className="grid gap-4 md:grid-cols-12 md:items-baseline">
        <span className="label-mono text-dust group-hover:text-orange transition-colors md:col-span-1">0{index + 1}</span>
        <h3 className="font-display text-2xl text-snow md:col-span-4">{name}</h3>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-snow/75 md:col-span-7">
          {items.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>
    </FadeIn>
  );
}

export function SkillsSection() {
  const student = useStudent();
  return (
    <section id="skills" className="bg-azure py-24 md:py-36">
      <Container>
        <SectionHeader index="02" label="Skills" title="Skills" tone="dark" />
        <div className="border-b border-snow/15">
          {student.skills.map((c, i) => <SkillCategory key={c.name} index={i} {...c} />)}
        </div>
      </Container>
    </section>
  );
}

function getEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=1`;
      if (u.pathname.startsWith("/shorts/")) {
        return `https://www.youtube.com/embed/${u.pathname.split("/")[2]}?autoplay=1`;
      }
    }
    if (u.hostname === "youtu.be") {
      const id = u.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${id}?autoplay=1`;
    }
    if (u.hostname.includes("loom.com") && u.pathname.includes("/share/")) {
      const id = u.pathname.split("/share/")[1]?.split("/")[0];
      if (id) return `https://www.loom.com/embed/${id}?autoplay=1`;
    }
  } catch {
    return null;
  }
  return null;
}

export function ProjectMedia({ project }: { project: Project }) {
  const [playing, setPlaying] = useState(false);
  const embedUrl = project.shortVideo ? getEmbedUrl(project.shortVideo) : null;
  return (
    <div className="relative overflow-hidden rounded-sm border border-border bg-obsidian">
      {playing && project.shortVideo ? (
        embedUrl ? (
          <iframe
            src={embedUrl}
            title={`${project.name} demo video`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="aspect-[16/10] w-full border-0"
          />
        ) : (
          <video src={project.shortVideo} controls autoPlay className="aspect-[16/10] w-full" />
        )
      ) : (
        <>
          <img src={project.image} alt={`Screenshot of ${project.name}`} loading="lazy" width={1280} height={800}
            className="aspect-[16/10] w-full object-contain bg-obsidian" />
          {project.shortVideo && (
            <button onClick={() => setPlaying(true)}
              aria-label="Play project video"
              className="group absolute bottom-4 left-4 flex items-center gap-3 rounded-md bg-azure/90 px-4 py-2.5 text-snow backdrop-blur transition-colors hover:bg-orange hover:text-azure cursor-pointer">
              <Play className="h-4 w-4 fill-current" />
              <span className="label-mono">Watch 4-min demo</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function ProjectCard({ project, index, total }: { project: Project; index: number; total: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1 - (total - index) * 0.03]);

  const slides: MediaSlide[] = [
    ...(project.shortVideo
      ? [{ kind: "video" as const, src: project.shortVideo, embedUrl: getEmbedUrl(project.shortVideo), label: `${project.name} demo` }]
      : []),
    ...(project.image ? [{ kind: "image" as const, src: project.image, alt: project.name }] : []),
    ...((project.galleryImages || []).filter(Boolean).map((img, idx) => ({
      kind: "image" as const,
      src: img,
      alt: `${project.name} screenshot ${idx + 1}`,
    }))),
  ];

  return (
    <div ref={ref} className="lg:sticky lg:min-h-[100vh] lg:pt-24 lg:pb-8" style={{ top: 0 }}>
      <motion.article style={{ scale: reduce ? 1 : scale, top: index * 24 }}
        className="relative origin-top rounded-md border border-border bg-card p-6 md:p-10 lg:p-12">
        <div className="absolute left-0 top-10 h-12 w-[3px] bg-orange" aria-hidden />
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-5xl font-medium text-obsidian">{String(index + 1).padStart(2, "0")}</span>
              <span className="label-mono text-orange">{project.category}</span>
            </div>
            <h3 className="mt-8 font-display text-3xl font-medium text-obsidian md:text-4xl">{project.name}</h3>
            <p className="mt-4 leading-relaxed text-graphite">{project.description}</p>
            <ul className="mt-6 space-y-2 text-sm text-graphite">
              {project.features.map((f) => (
                <li key={f} className="flex gap-3"><span className="mt-2 h-1 w-3 shrink-0 bg-orange" />{f}</li>
              ))}
            </ul>
            <dl className="mt-8 space-y-4 border-t border-border pt-6 text-sm">
              {project.role && (
                <div><dt className="label-mono text-graphite/70">Role</dt><dd className="mt-1 text-obsidian">{project.role}</dd></div>
              )}
              <div><dt className="label-mono text-graphite/70">Stack</dt><dd className="mt-1 text-obsidian">{project.technologies.join(" · ")}</dd></div>
            </dl>
          </div>
          <div className="lg:col-span-7 flex flex-col">
            <ProjectMedia project={project} />
            <div className="mt-6 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setDetailsOpen(true)}
                className="inline-flex items-center gap-2 rounded-md bg-obsidian px-4 py-2 font-display text-xs uppercase tracking-[0.08em] text-snow transition-colors hover:bg-orange hover:text-azure cursor-pointer"
              >
                Project details <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <a href={project.projectLink} className="group inline-flex items-center gap-2 font-display text-sm uppercase tracking-[0.08em] text-obsidian hover:text-orange transition-colors">
                View project <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              {project.liveLink && project.liveLink !== "#" && (
                <a href={project.liveLink} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-2 font-display text-sm uppercase tracking-[0.08em] text-orange hover:text-obsidian transition-colors">
                  Live demo <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              )}
              {project.detailedVideo && (
                <a href={project.detailedVideo} target="_blank" rel="noreferrer" className="font-display text-sm uppercase tracking-[0.08em] text-graphite underline-offset-4 hover:underline">Watch detailed video</a>
              )}
            </div>
          </div>
        </div>
      </motion.article>
      <DetailDialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={project.name}
        subtitle={project.role}
        badge={project.category}
        meta={[
          ...(project.role ? [{ label: "Role", value: project.role }] : []),
          { label: "Stack", value: project.technologies.join(" · ") },
        ]}
        markdown={project.detailedDescription || project.description}
        slides={slides}
      />
    </div>
  );
}

export function ProjectsSection() {
  const student = useStudent();
  return (
    <section id="projects" className="bg-snow py-24 md:py-36">
      <Container>
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8"><SectionHeader index="03" label="Selected work" title="Projects" /></div>
          <FadeIn className="mb-14 md:mb-20 lg:col-span-4">
            <p className="text-lg text-graphite">A selection of projects that show how I learn, build, and solve problems.</p>
          </FadeIn>
        </div>
        <div className="space-y-8 lg:space-y-0">
          {student.projects.map((p, i) => <ProjectCard key={i} project={p} index={i} total={student.projects.length} />)}
        </div>
      </Container>
    </section>
  );
}

export function EducationSection() {
  const student = useStudent();
  return (
    <section className="bg-obsidian py-24 md:py-32">
      <Container>
        <SectionHeader index="04" label="Education" title="Education" tone="dark" />
        {student.education.map((e) => (
          <FadeIn key={e.degree} className="grid gap-4 border-t border-snow/15 py-8 md:grid-cols-12">
            <span className="label-mono text-orange md:col-span-3">{e.years}</span>
            <div className="md:col-span-9">
              <h3 className="font-display text-2xl text-snow md:text-3xl">{e.degree}</h3>
              <p className="mt-2 text-snow/80">{e.institution}</p>
              <p className="mt-3 text-sm text-dust">{e.details}</p>
            </div>
          </FadeIn>
        ))}
      </Container>
    </section>
  );
}

export function ExperienceItem({ item, index }: { item: Experience; index: number }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const reduce = useReducedMotion();
  const slides: MediaSlide[] = (item.galleryImages || [])
    .filter(Boolean)
    .map((img, idx) => ({
      kind: "image" as const,
      src: img,
      alt: `${item.organization} media ${idx + 1}`,
    }));

  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay: index * 0.1, ease: EASE }}
      className="relative pl-10 pb-12 last:pb-0"
    >
      <motion.span
        initial={{ scale: 0.4, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45, delay: index * 0.1 + 0.1 }}
        className="absolute left-0 top-7 flex h-7 w-7 -translate-x-[14px] items-center justify-center rounded-full border-2 border-snow bg-obsidian font-mono text-[10px] font-bold text-orange shadow-[0_0_0_4px_rgba(249,115,22,0.18)]"
        aria-hidden
      >
        {String(index + 1).padStart(2, "0")}
      </motion.span>
      <motion.div
        whileHover={reduce ? undefined : { y: -4, boxShadow: "0 18px 40px -15px rgba(15, 33, 71, 0.14)" }}
        transition={{ duration: 0.22 }}
        className="group relative overflow-hidden rounded-lg border border-border bg-card p-6 transition-colors hover:border-orange/70 sm:p-8"
      >
        <div className="absolute left-0 top-0 h-1 w-0 bg-gradient-to-r from-obsidian to-orange transition-all duration-300 group-hover:w-full" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="label-mono rounded-full bg-obsidian px-3 py-1 text-[11px] text-snow">
            {item.duration}
          </span>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-orange">
            {item.organization}
          </span>
        </div>
        <h3 className="mt-4 font-display text-2xl font-medium text-obsidian sm:text-3xl">{item.role}</h3>
        <p className="mt-3 max-w-2xl leading-relaxed text-graphite">{item.description}</p>
        {item.responsibilities.length > 0 && (
          <ul className="mt-4 space-y-2 text-sm text-graphite">
            {item.responsibilities.map((r) => (
              <li key={r} className="flex gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-orange" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 border-t border-border/70 pt-4">
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-obsidian px-4 py-2 font-display text-xs uppercase tracking-[0.08em] text-snow transition-colors hover:bg-orange hover:text-azure cursor-pointer"
          >
            Experience details <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </motion.div>

      <DetailDialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title={item.role}
        subtitle={item.organization}
        badge={item.duration}
        meta={[
          { label: "Organization", value: item.organization },
          { label: "Duration", value: item.duration },
        ]}
        markdown={item.detailedDescription || item.description}
        slides={slides}
      />
    </motion.div>
  );
}

export function ExperienceSection() {
  const student = useStudent();
  if (!student.experience.length) return null;
  return (
    <section id="experience" className="bg-snow py-24 md:py-36">
      <Container>
        <SectionHeader index="05" label="Experience" title="Experience" />
        <div className="relative border-l-2 border-obsidian/15 md:ml-[18%]">
          {student.experience.map((x, i) => <ExperienceItem key={i} item={x} index={i} />)}
        </div>
      </Container>
    </section>
  );
}

export function AchievementsSection() {
  const student = useStudent();
  return (
    <section className="bg-azure py-24 md:py-36">
      <Container>
        <SectionHeader index="06" label="Achievements" title="Achievements" tone="dark" />
        <div className="grid gap-px overflow-hidden rounded-sm border border-snow/15 bg-snow/15 md:grid-cols-2 lg:grid-cols-3">
          {student.achievements.map((a, i) => (
            <FadeIn key={i} delay={i * 0.06} className="group bg-azure p-8 transition-colors duration-200 hover:bg-obsidian">
              <div className="flex justify-between label-mono text-dust"><span>{a.organization}</span><span className="group-hover:text-orange transition-colors">{a.year}</span></div>
              <h3 className="mt-10 font-display text-2xl text-snow">{a.title}</h3>
              <p className="mt-3 text-sm text-snow/70">{a.description}</p>
            </FadeIn>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function LearningSection() {
  const student = useStudent();
  return (
    <section className="bg-snow py-24 md:py-36">
      <Container>
        <SectionHeader index="07" label="Now" title="Currently learning" />
        <p className="label-mono mb-6 text-graphite">Currently exploring</p>
        <ul>
          {student.learningInterests.map((t, i) => (
            <FadeIn key={t} delay={i * 0.06}>
              <li className="group flex items-baseline justify-between border-t border-border py-5 last:border-b">
                <span className="font-display text-display-md text-obsidian transition-all duration-200 group-hover:translate-x-3 group-hover:text-orange">{t}</span>
                <ArrowUpRight className="h-6 w-6 text-graphite/40 transition-colors group-hover:text-orange" aria-hidden />
              </li>
            </FadeIn>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function ResumeCTA() {
  const student = useStudent();
  const ctxSlug = useProfileSlug();
  const params = useParams<{ slug?: string }>();
  const slug = ctxSlug || (typeof params?.slug === "string" ? params.slug : "");
  const viewHref = slug ? `/p/${slug}/resume` : student.resume.url;
  const downloadHref = slug ? `/p/${slug}/resume?print=1` : student.resume.downloadUrl;
  const hasUploaded = Boolean(student.resume?.url && student.resume.url !== "#");
  const useUploadedPrimary = student.preferredResume === "uploaded" && hasUploaded;
  return (
    <section className="bg-obsidian py-20 md:py-28">
      <Container className="grid gap-10 lg:grid-cols-12 lg:items-center">
        <FadeIn className="lg:col-span-7">
          <FileText className="mb-6 h-8 w-8 text-orange" aria-hidden />
          <h2 className="text-display-md text-snow">Keep in touch</h2>
          <p className="mt-4 max-w-xl text-snow/75">
            {hasUploaded
              ? "Choose between the auto-generated interactive resume or the uploaded PDF document."
              : "View or download the formatted resume for a complete overview of my education, experience, skills, and projects."}
          </p>
        </FadeIn>
        <FadeIn delay={0.1} className="flex flex-wrap gap-4 lg:col-span-5 lg:justify-end">
          {useUploadedPrimary ? (
            <>
              <PrimaryButton href={student.resume.url} download target="_blank" rel="noreferrer">
                Download resume (PDF) <Download className="h-4 w-4" />
              </PrimaryButton>
              <SecondaryButton href={viewHref}>
                View generated resume <ArrowUpRight className="h-4 w-4" />
              </SecondaryButton>
            </>
          ) : (
            <>
              <PrimaryButton href={downloadHref}>Download generated resume <Download className="h-4 w-4" /></PrimaryButton>
              <SecondaryButton href={viewHref}>View generated resume <ArrowUpRight className="h-4 w-4" /></SecondaryButton>
              {hasUploaded && (
                <SecondaryButton href={student.resume.url} target="_blank" rel="noreferrer">
                  Uploaded resume (PDF) <ArrowUpRight className="h-4 w-4" />
                </SecondaryButton>
              )}
            </>
          )}
          {slug && (
            <SecondaryButton href={`/p/${slug}/resume#ats`}>Check ATS Score <ArrowUpRight className="h-4 w-4" /></SecondaryButton>
          )}
        </FadeIn>
      </Container>
    </section>
  );
}

export function ContactSection() {
  const student = useStudent();
  const email = student.contactLinks.find((l) => l.kind === "email");
  return (
    <section id="contact" className="bg-snow py-24 md:py-36">
      <Container>
        <FadeIn>
          <p className="label-mono mb-6 text-graphite"><span className="text-orange">08</span> / Contact</p>
          <h2 className="text-display-xl text-obsidian">Let's connect<span className="text-orange">.</span></h2>
          <p className="mt-8 max-w-xl text-lg text-graphite">Interested in my work or want to connect? You can find me here.</p>
        </FadeIn>
        <ul className="mt-14 grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {student.contactLinks.map((l) => (
            <li key={l.label} className="bg-snow">
              <a href={l.href} target="_blank" rel="noreferrer" className="group flex items-center justify-between p-6 transition-colors hover:bg-card">
                <span className="flex items-center gap-3 font-display text-lg text-obsidian"><LinkIcon kind={l.kind} className="h-5 w-5" />{l.label}</span>
                <ArrowUpRight className="h-4 w-4 text-graphite transition-colors group-hover:text-orange" />
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-12"><PrimaryButton href={email?.href}>Get in touch <ArrowRight className="h-4 w-4" /></PrimaryButton></div>
      </Container>
    </section>
  );
}

const InstagramIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const LinkedinIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2ZM7.1 20.5H3.5V9h3.6v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z" />
  </svg>
);

const DiscordIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

const scaleSocialLinks = [
  { label: "Instagram", href: "https://instagram.com/goscale.world", icon: InstagramIcon },
  { label: "LinkedIn", href: "https://linkedin.com/company/goscale", icon: LinkedinIcon },
  { label: "Discord", href: "https://discord.gg/scale", icon: DiscordIcon },
];

export function Footer() {
  const student = useStudent();
  return (
    <footer className="bg-azure py-12 text-snow">
      <Container className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-orange font-display text-lg font-bold tracking-wider text-azure">
            S
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-wide text-snow">SCALE</p>
            {student.profileType === "staff" ? (
              student.footerText?.trim() ? (
                <p className="label-mono text-xs text-dust">{student.footerText}</p>
              ) : null
            ) : (
              <p className="label-mono text-xs text-dust">Student Portfolio</p>
            )}
          </div>
        </div>

        <ul className="flex items-center gap-6">
          {scaleSocialLinks.map((s) => {
            const Icon = s.icon;
            return (
              <li key={s.label}>
                <a
                  href={s.href}
                  aria-label={`Scale ${s.label}`}
                  title={`Scale ${s.label}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-dust transition-colors hover:text-orange"
                >
                  <Icon className="h-5 w-5" />
                </a>
              </li>
            );
          })}
        </ul>

        <p className="text-sm text-dust">© 2026 {student.name}</p>
      </Container>
    </footer>
  );
}
