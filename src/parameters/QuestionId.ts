import * as v from "valibot";
import { nonEmpty, pd } from "../schemas/common.ts";

export const questionIdSchema = v.pipe(
  v.object({
    id: nonEmpty(pd("QuestionId")),
  }),
  v.metadata({ ref: "QuestionId" }),
);
