"use client";

import { SlugContext, StudentContext } from "@/data/student-context";
import type { StudentData } from "@/data/student-data";
import {
  Navbar,
  HeroSection,
  AboutSection,
  SkillsSection,
  ProjectsSection,
  EducationSection,
  ExperienceSection,
  AchievementsSection,
  LearningSection,
  ResumeCTA,
  ContactSection,
  Footer,
} from "./sections";

export function PublicProfileView({ student, slug = "" }: { student: StudentData; slug?: string }) {
  return (
    <SlugContext.Provider value={slug}>
      <StudentContext.Provider value={student}>
        <Navbar />
        <main>
          <HeroSection />
          <AboutSection />
          <SkillsSection />
          <ProjectsSection />
          <EducationSection />
          <ExperienceSection />
          <AchievementsSection />
          <LearningSection />
          <ResumeCTA />
          <ContactSection />
        </main>
        <Footer />
      </StudentContext.Provider>
    </SlugContext.Provider>
  );
}
