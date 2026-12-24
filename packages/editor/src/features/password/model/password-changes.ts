import type { ChangeKind } from "@editor/document/model/change-kind";

export interface PasswordPayload {
  password: string;
}

/** A password put on a file that had none: the file asks for it to open. */
export const setPasswordChange: ChangeKind<PasswordPayload> = {
  type: "set-password",
  toPrimitiveList: ({ password }) => [{ kind: "set-password", password }],
};

/** A new password in place of the one the file has. */
export const changePasswordChange: ChangeKind<PasswordPayload> = {
  type: "change-password",
  toPrimitiveList: ({ password }) => [{ kind: "set-password", password }],
};

/** The password taken off: the file opens for anyone again. */
export const removePasswordChange: ChangeKind<void> = {
  type: "remove-password",
  toPrimitiveList: () => [{ kind: "set-password", password: null }],
};
