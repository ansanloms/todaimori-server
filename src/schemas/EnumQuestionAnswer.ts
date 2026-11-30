import * as v from "valibot";
import { sd } from "./common.ts";

export const enumQuestionAnswerSchema = v.pipe(
  v.picklist(["reply", "decline"]),
  v.description(sd("EnumQuestionAnswer")),
  v.metadata({ ref: "EnumQuestionAnswer" }),
);
