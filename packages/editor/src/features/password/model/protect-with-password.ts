import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { changePasswordChange, removePasswordChange, setPasswordChange } from "./password-changes";

interface PasswordDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/**
 * Puts the password on the file, or a new one in place of the one it has (`isChange`): one step of Undo, one event
 * that never carries the password. An empty password changes nothing.
 */
export async function setPassword({ commitChange, notifyHostAboutEvent }: PasswordDeps, password: string, isChange: boolean) {
  if (password === "") return;

  await commitChange(isChange ? changePasswordChange : setPasswordChange, { password });
  notifyHostAboutEvent(EDITOR_EVENTS.password.set, { isChange });
}

/** Takes the password off: a step of Undo like any other, so it asks for no confirmation. */
export async function removePassword({ commitChange, notifyHostAboutEvent }: PasswordDeps) {
  await commitChange(removePasswordChange, undefined);
  notifyHostAboutEvent(EDITOR_EVENTS.password.removed, {});
}
