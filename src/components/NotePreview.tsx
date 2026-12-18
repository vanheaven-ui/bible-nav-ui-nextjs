import React from "react";
import { FileText } from "lucide-react";
import { Descendant } from "slate";
import { Note } from "@/lib/backendApi";
import { getPlainText } from "@/lib/slateUtils";

const NotePreview: React.FC<{ note: Note }> = ({ note }) => {
  const content = JSON.parse(note.content) as Descendant[];
  const plainText = getPlainText(content);
  const preview =
    plainText.length > 50 ? plainText.substring(0, 50) + "..." : plainText;

  return (
    <div className="flex items-start text-sm text-olive mt-2 p-2 bg-primrose rounded-lg border border-gold/30">
      <FileText
        size={16}
        className="text-crimson flex-shrink-0 mt-0.5 mr-2"
        aria-hidden="true"
      />
      <p className="italic leading-snug">{preview}</p>
    </div>
  );
};

export default NotePreview;
