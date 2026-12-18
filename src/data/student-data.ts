import defaultProfileImage from "@/assets/profile.jpg";
import project1 from "@/assets/project-1.jpg";
import project2 from "@/assets/project-2.jpg";
import project3 from "@/assets/project-3.jpg";

export type ImageSource = string | { src: string };

export type ContactLink = {
  label: string;
  href: string;
  kind: "linkedin" | "github" | "email" | "portfolio";
};

export type Project = {
  name: string;
  category: string;
  description: string;
  role?: string;
  technologies: string[];
  features: string[];
  image: string;
  shortVideo?: string;
  detailedVideo?: string;
  liveLink?: string;
  galleryImages?: string[];
  detailedDescription?: string;
  projectLink: string;
};

export type Experience = {
  organization: string;
  role: string;
  duration: string;
  description: string;
  responsibilities: string[];
  galleryImages?: string[];
  detailedDescription?: string;
};

export type Achievement = {
  title: string;
  organization: string;
  year: string;
  description: string;
};

export type Education = {
  degree: string;
  institution: string;
  years: string;
  details: string;
};

export function resolveImage(img: unknown): string {
  if (!img) return "";
  if (typeof img === "string") return img;
  if (typeof img === "object" && "src" in img && typeof (img as { src: unknown }).src === "string") {
    return (img as { src: string }).src;
  }
  return String(img);
}

export type ProfileType = "student" | "staff";

const sample = {
  profileType: "student" as ProfileType,
  name: "[Student Name]",
  role: "[student / developer / AI engineer]",
  shortIntroduction:
    "[Student Name] is a [student / developer / AI engineer] interested in [primary areas]. Currently building and learning through real-world projects in [areas].",
  profileImage: resolveImage(defaultProfileImage),
  about:
    "[Short paragraph about education — e.g. studying Computer Science at University Name]. [What draws you in — the kinds of problems you enjoy solving]. [What you are learning right now and why]. [Relevant experience or a project you are proud of]. [What you want to do next].",
  contactLinks: [
    { label: "LinkedIn", href: "https://linkedin.com/in/[username]", kind: "linkedin" },
    { label: "GitHub", href: "https://github.com/[username]", kind: "github" },
    { label: "Email", href: "mailto:[email@example.com]", kind: "email" },
    { label: "Portfolio", href: "https://[portfolio-url]", kind: "portfolio" },
  ] as ContactLink[],
  skills: [
    { name: "Programming", items: ["Python", "JavaScript", "TypeScript", "Java"] },
    { name: "Frameworks & Tools", items: ["React", "FastAPI", "Git", "Docker"] },
    { name: "AI / Agentic AI", items: ["LLMs", "RAG", "Multi-Agent Systems", "Prompt Engineering", "Agent Orchestration"] },
    { name: "Cloud & Data", items: ["Google Cloud", "Databases", "APIs", "Data Pipelines"] },
  ],
  projects: [
    {
      name: "[Project Name]",
      category: "AI / Agentic AI",
      description: "[The problem this project solves, what it does, and why it matters.]",
      role: "Architecture · Agent Design · Deployment",
      technologies: ["Python", "[LLM]", "[Cloud Service]", "[Database]"],
      features: ["[Key feature one]", "[Key feature two]", "[Key feature three]"],
      image: resolveImage(project1),
      projectLink: "#",
    },
    {
      name: "[Project Name]",
      category: "Full-Stack / Search",
      description: "[The problem this project solves, what it does, and why it matters.]",
      role: "Frontend · Retrieval Pipeline",
      technologies: ["TypeScript", "React", "FastAPI", "[Vector DB]"],
      features: ["[Key feature one]", "[Key feature two]", "[Key feature three]"],
      image: resolveImage(project2),
      projectLink: "#",
    },
    {
      name: "[Project Name]",
      category: "Cloud / Data",
      description: "[The problem this project solves, what it does, and why it matters.]",
      role: "Data Engineering · Infrastructure",
      technologies: ["Python", "Google Cloud", "Docker", "[Tool]"],
      features: ["[Key feature one]", "[Key feature two]", "[Key feature three]"],
      image: resolveImage(project3),
      projectLink: "#",
    },
  ] as Project[],
  education: [
    {
      degree: "[Degree / Course]",
      institution: "[University Name]",
      years: "[2024 – 2028]",
      details: "[Relevant coursework, focus areas, or GPA]",
    },
  ] as Education[],
  experience: [
    {
      organization: "[Organization]",
      role: "[Role]",
      duration: "[Month Year – Month Year]",
      description: "[One-sentence summary of the role.]",
      responsibilities: ["[Responsibility one]", "[Responsibility two]"],
    },
  ] as Experience[],
  achievements: [
    { title: "[Achievement Title]", organization: "[Organization]", year: "[Year]", description: "[Short context]" },
    { title: "[Certification]", organization: "[Issuer]", year: "[Year]", description: "[Short context]" },
    { title: "[Hackathon / Award]", organization: "[Organizer]", year: "[Year]", description: "[Short context]" },
  ] as Achievement[],
  learningInterests: ["Agentic AI", "Cloud Architecture", "Multi-Agent Systems", "AI Evaluation"],
  preferredResume: "generated" as "generated" | "uploaded",
  imageCaptionLabel: "",
  footerText: "",
  resume: { url: "#", downloadUrl: "#" },
};

export type StudentData = typeof sample;
export const sampleStudent: StudentData = sample;
export const sampleStaff: StudentData = {
  ...sample,
  profileType: "staff",
  name: "[Staff Name]",
  role: "[Faculty / Staff / Researcher]",
  shortIntroduction:
    "[Staff Name] is a [Faculty / Staff / Researcher] specializing in [primary areas]. Focused on mentoring, research, and building impactful programs in [areas].",
  about:
    "[Short paragraph about your academic or professional background]. [Your key areas of expertise and teaching or research focus]. [Notable initiatives, labs, or projects you lead]. [How students or collaborators can connect with you].",
};
const fallbackProjectImages = [
  resolveImage(project1),
  resolveImage(project2),
  resolveImage(project3),
];

export function withDefaults(raw: Partial<StudentData>): StudentData {
  const d = { ...sample, ...raw } as StudentData;
  return {
    ...d,
    profileType: d.profileType === "staff" ? "staff" : "student",
    profileImage: d.profileImage ? resolveImage(d.profileImage) : resolveImage(defaultProfileImage),
    projects: (d.projects ?? []).map((p, i) => ({
      ...p,
      image: p.image ? resolveImage(p.image) : fallbackProjectImages[i % 3]!,
    })),
  };
}
