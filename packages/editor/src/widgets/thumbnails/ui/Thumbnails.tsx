import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { Thumbnail } from "./Thumbnail";
import styles from "./Thumbnails.module.scss";

export function Thumbnails() {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);

  return (
    <aside className={styles.list}>
      {pageIdList.map((pageId, pageIndex) => (
        <Thumbnail key={pageId} pageId={pageId} pageNumber={pageIndex + 1} />
      ))}
    </aside>
  );
}
