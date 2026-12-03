import { describe, expect, it, vi } from "vitest";
import { destinationAlreadyExists } from "./export-destination";

describe("backup destination guard", () => {
  it("treats an existing zero-byte file as existing", async () => {
    const getFile = vi.fn().mockResolvedValue({ size: 0 });
    await expect(destinationAlreadyExists({ getFile })).resolves.toBe(true);
    expect(getFile).toHaveBeenCalledOnce();
  });
  it("allows a newly selected path only when the platform reports NotFoundError", async () => {
    const error = new DOMException("not created yet", "NotFoundError");
    await expect(destinationAlreadyExists({ getFile: () => Promise.reject(error) })).resolves.toBe(false);
  });
  it("propagates errors other than a missing file", async () => {
    const error = new DOMException("permission denied", "SecurityError");
    await expect(destinationAlreadyExists({ getFile: () => Promise.reject(error) })).rejects.toBe(error);
  });
});
