import { colourVar } from "../tasks/task-colour";
import { boardColumnOf, taskListSections } from "../tasks/task-list";
import { contrastText, readableInk, STICKY_COLORS, type Box, type WhiteboardItem } from "./whiteboard";

export type TaskRef = { id: string; title: string; status: string; blocker?: string; color?: string | null };

export function taskBorderStyle(task: TaskRef | undefined): string {
  return task?.color ? `border:2px solid ${colourVar(task.color)};` : "";
}

const NOTE_FOLD = 28;

export function boxStyle(box: Box): string {
  return `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;`;
}

export function isLine(item: WhiteboardItem): boolean {
  return item.kind === "shape" && (item.shape === "line" || item.shape === "arrow");
}

export function itemStyle(item: WhiteboardItem, box: Box, isDark: boolean): string {
  let extra = "";
  if (item.kind === "sticky") {
    const fill = item.color ?? STICKY_COLORS[0];
    extra =
      `--note:${fill};--fold:color-mix(in srgb, ${fill} 80%, #000);background-color:transparent;` +
      "background-image:linear-gradient(to bottom right, var(--fold) 50%, transparent 50%),linear-gradient(var(--note), var(--note)),linear-gradient(var(--note), var(--note));" +
      `background-size:${NOTE_FOLD}px ${NOTE_FOLD}px,100% calc(100% - ${NOTE_FOLD}px),calc(100% - ${NOTE_FOLD}px) 100%;` +
      "background-position:right bottom,top left,top left;background-repeat:no-repeat;" +
      `color:${contrastText(fill)};`;
  } else if (item.kind === "shape") {
    const stroke = item.color ? readableInk(item.color, isDark) : "transparent";
    const text = item.fill ? contrastText(item.fill) : item.color ? stroke : "var(--tz-ink)";
    extra = `background:${item.fill ?? "transparent"};border-color:${stroke};color:${text};`;
  } else if (item.kind === "text") {
    extra = `color:${item.color ? readableInk(item.color, isDark) : "var(--tz-ink)"};`;
  }
  return `${boxStyle(box)}rotate:${item.rotation}deg;${extra}`;
}

export function statusLabel(task: TaskRef): string {
  return taskListSections.find((section) => section.status === boardColumnOf(task))?.label ?? task.status;
}
