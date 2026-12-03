import { boundsOf, fitView, zoomAt, type View } from "./whiteboard";

export function zoomAround(view: View, viewport: { w: number; h: number }, zoom: number): View {
  return zoomAt(view, viewport.w / 2, viewport.h / 2, zoom);
}

export function fitItemsView(items: Parameters<typeof boundsOf>[0], viewport: { w: number; h: number }): View {
  const bounds = boundsOf(items);
  return bounds ? fitView(bounds, viewport.w, viewport.h) : { x: 0, y: 0, zoom: 1 };
}

export function wheelView(
  view: View,
  event: { ctrlKey: boolean; metaKey: boolean; deltaX: number; deltaY: number },
  sx: number,
  sy: number,
): View {
  if (event.ctrlKey || event.metaKey) return zoomAt(view, sx, sy, view.zoom * Math.exp(-event.deltaY * 0.0015));
  return { ...view, x: view.x - event.deltaX, y: view.y - event.deltaY };
}
