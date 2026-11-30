"use client";

import { useEffect } from "react";
import { recordPositionAction } from "../actions";

export function ResumeTracker({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  useEffect(() => {
    void recordPositionAction(courseId, lessonId);
  }, [courseId, lessonId]);
  return null;
}
