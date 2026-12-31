import isDeepEqual from "fast-deep-equal";

type PlainObject = Record<string, unknown>;

/**
 * Applies to `current` only what was changed between `base` and `edited`, the
 * rest could have been changed by the overlay while the window was open.
 */
export function applyChanges<T>(base: T, edited: T, current: T): T {
  if (isDeepEqual(base, edited)) return current;

  if (isWidgetList(base) && isWidgetList(edited) && isWidgetList(current)) {
    const editedIds = new Set(edited.map((w) => w.wmId));
    const baseIds = new Set(base.map((w) => w.wmId));
    const out = current
      // removed in the settings
      .filter((w) => editedIds.has(w.wmId) || !baseIds.has(w.wmId))
      .map((widget) => {
        const before = base.find((w) => w.wmId === widget.wmId);
        const after = edited.find((w) => w.wmId === widget.wmId);
        return before && after ? applyChanges(before, after, widget) : widget;
      });
    return out as T;
  }

  if (isPlainObject(base) && isPlainObject(edited) && isPlainObject(current)) {
    const out: PlainObject = { ...current };
    for (const key of new Set([...Object.keys(base), ...Object.keys(edited)])) {
      if (!(key in edited)) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
        delete out[key];
      } else {
        out[key] = applyChanges(base[key], edited[key], current[key]);
      }
    }
    return out as T;
  }

  return edited;
}

function isPlainObject(value: unknown): value is PlainObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWidgetList(value: unknown): value is Array<{ wmId: number }> {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((entry) => isPlainObject(entry) && "wmId" in entry)
  );
}
