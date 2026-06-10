import { Descendant } from "slate";
import Spinner from "./Spinner";
import { Note } from "@/lib/backendApi";
import { formatRelativeTime } from "@/lib/formatDate";
import { getPlainText } from "@/lib/slateUtils";

interface NoteCardProps {
  note: Note;
  onDelete: (id: string) => void;
  deleteLoading?: boolean;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, onDelete, deleteLoading }) => {
  return (
    <div className="p-3 border rounded-lg bg-white shadow-sm flex justify-between items-start">
      <div>
        <p>{getPlainText(JSON.parse(note.content) as Descendant[])}</p>
        <div className="text-xs text-gray-500 mt-1">
          Created: {formatRelativeTime(note.createdAt)}
          {note.updatedAt && note.updatedAt !== note.createdAt && (
            <> | Updated: {formatRelativeTime(note.updatedAt)}</>
          )}
        </div>
      </div>
      <button
        onClick={() => onDelete(note.id)}
        className="ml-2 text-red-500"
        disabled={deleteLoading}
        aria-label="Delete note"
      >
        {deleteLoading ? <Spinner size={4} /> : "Delete"}
      </button>
    </div>
  );
};

export default NoteCard;
