import ReactMarkdown from "react-markdown";

export function LessonContent({ markdown }: { markdown: string }) {
  return (
    <div className="lesson-content">
      <ReactMarkdown>{markdown}</ReactMarkdown>
    </div>
  );
}
