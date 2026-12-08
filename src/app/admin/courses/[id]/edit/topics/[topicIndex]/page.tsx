import { CourseEditor } from "@/components/course-editor";
import { requireAdminPage } from "@/lib/server/admin-access";
import { notFound } from "next/navigation";

export default async function EditCourseTopicPage({ params }: { params: Promise<{ id: string; topicIndex: string }> }) {
  await requireAdminPage();
  const { id, topicIndex } = await params;
  const index = Number(topicIndex);
  if (!Number.isSafeInteger(index) || index < 0) notFound();
  return <CourseEditor courseId={id} topicIndex={index} />;
}
