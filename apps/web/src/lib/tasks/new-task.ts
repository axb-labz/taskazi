export type NewTaskDraft = {
  title: string;
  description: string;
  priority: string;
  colour: string;
  start: string;
  due: string;
};

export function newTaskRequest(draft: NewTaskDraft) {
  return {
    title: draft.title.trim(),
    brief: draft.description.trim(),
    priority: draft.priority,
    color: draft.colour,
    status: "inbox",
    ...(draft.start ? { startDate: draft.start } : {}),
    ...(draft.due ? { dueDate: draft.due } : {}),
  };
}
