"use client";

import { createContext, useContext } from "react";
import type { StudentData } from "./student-data";
import { sampleStudent } from "./student-data";

export const StudentContext = createContext<StudentData>(sampleStudent);
export const useStudent = () => useContext(StudentContext);

export const SlugContext = createContext<string>("");
export const useProfileSlug = () => useContext(SlugContext);
