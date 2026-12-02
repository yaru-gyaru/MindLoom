import type { CourseEntry } from "@/lib/local-content";

export function getCompletedTopicCount(course: Pick<CourseEntry, "topics">, courseId: string, completed: ReadonlySet<string>) {
  return course.topics.reduce((count, _topic, index) => count + (completed.has(`${courseId}:${index + 1}`) ? 1 : 0), 0);
}

export function isCourseCompleted(course: Pick<CourseEntry, "topics">, courseId: string, completed: ReadonlySet<string>) {
  return course.topics.length > 0 && getCompletedTopicCount(course, courseId, completed) === course.topics.length;
}
