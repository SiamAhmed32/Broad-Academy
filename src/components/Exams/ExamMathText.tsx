import katex from "katex";
import "katex/contrib/mhchem";
import "katex/dist/katex.min.css";

export default function ExamMathText({
  text,
  showErrors = false,
}: {
  text: string;
  showErrors?: boolean;
}) {
  const pieces = text.split(/(\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g);

  return (
    <span className="whitespace-pre-wrap break-words">
      {pieces.map((piece, index) => {
        if (index % 2 === 0) return piece;
        const displayMode = piece.startsWith("\\[");
        try {
          const html = katex.renderToString(piece.slice(2, -2), {
            displayMode,
            trust: false,
            maxExpand: 200,
            maxSize: 20,
          });
          return (
            <span
              key={index}
              className={displayMode ? "block max-w-full overflow-x-auto" : "inline-block max-w-full overflow-x-auto align-middle"}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <span key={index} className={showErrors ? "text-red-700" : undefined}>
              {piece}
              {showErrors && " (Check equation syntax)"}
            </span>
          );
        }
      })}
    </span>
  );
}
