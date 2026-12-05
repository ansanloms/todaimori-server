import * as v from "valibot";
import { sd } from "./common.ts";

export const enumPermissionModeSchema = v.pipe(
  v.picklist([
    "default",
    "acceptEdits",
    "bypassPermissions",
    "plan",
    "dontAsk",
    "auto",
  ]),
  v.description(sd("EnumPermissionMode")),
  v.metadata({ ref: "EnumPermissionMode" }),
);
