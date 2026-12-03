export async function destinationAlreadyExists(handle: { getFile: () => Promise<unknown> }): Promise<boolean> {
  try {
    await handle.getFile();
    return true;
  } catch (error) {
    if ((error as DOMException)?.name === "NotFoundError") return false;
    throw error;
  }
}
