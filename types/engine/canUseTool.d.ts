import type { CanUseTool, PermissionResult, PermissionUpdate } from "@anthropic-ai/claude-agent-sdk";
import type { ApprovalAnswer, Ask, QuestionReply, QuestionRequest } from "./engine.ts";
export declare function approvalRules(suggestions: PermissionUpdate[] | undefined): string[] | undefined;
export declare function toApprovalResult(answer: ApprovalAnswer, input: Record<string, unknown>, suggestions: PermissionUpdate[] | undefined): PermissionResult;
export declare function toQuestionResult(reply: QuestionReply, input: Record<string, unknown>, request: QuestionRequest): PermissionResult;
export declare function createCanUseTool(ask: Ask): CanUseTool;
