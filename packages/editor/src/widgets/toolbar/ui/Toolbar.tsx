import { Fragment } from "react";
import { ToolbarDivider, ToolbarGroup } from "@editor/ui-kit/ToolbarGroup";
import type { ToolbarGroupEntry, ToolbarItemEntry } from "@/shared/config/feature-definition";
import { useText } from "@/shared/i18n/use-text";
import { SelectToolButton } from "./SelectToolButton";
import { ToolButton, ToolGroupButton } from "./ToolButton";

interface ToolbarProps {
  /** Toolbar groups drawn in one capsule, a divider between neighbours. */
  groupList: ToolbarGroupEntry[];
  ariaLabel: string;
}

function ToolbarItem({ item }: { item: ToolbarItemEntry }) {
  if (item.kind === "tool-group") return <ToolGroupButton item={item} />;
  if (item.kind === "tool") return <ToolButton item={item} />;

  return <item.ToolbarItem />;
}

/**
 * Lays out toolbar items in a capsule; a tool or tool group gets an options bar under the capsule while active.
 * The tools group starts with Select, which is no feature: it is the editor with no tool active.
 */
export function Toolbar({ groupList, ariaLabel }: ToolbarProps) {
  const text = useText();

  if (groupList.length === 0) {
    return null;
  }

  return (
    <ToolbarGroup ariaLabel={ariaLabel}>
      {groupList.map(({ id, itemList }, groupIndex) => (
        <Fragment key={id}>
          {groupIndex > 0 && <ToolbarDivider />}
          {id === "tools" && <SelectToolButton label={text("toolbar.select")} />}
          {itemList.map((item) => <ToolbarItem key={item.id} item={item} />)}
        </Fragment>
      ))}
    </ToolbarGroup>
  );
}
