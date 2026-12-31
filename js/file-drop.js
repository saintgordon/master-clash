/**
 * Recursively extract dropped files including nested directories via webkitGetAsEntry.
 */
export async function extractDroppedFiles(dataTransfer) {
  if (!dataTransfer) return [];
  const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];
  // The browser revokes access to drag items as soon as the drop handler yields.
  // Capture every file and directory handle before starting any async reads.
  const sources = items.filter(item => item.kind === 'file').map(item => ({
    entry: item.webkitGetAsEntry?.(),
    file: item.getAsFile?.(),
  }));
  if (!sources.some(source => source.entry || source.file)) {
    return Array.from(dataTransfer.files || []);
  }

  const collected = [];
  const walkEntry = (entry, depth = 0) =>
    new Promise((resolve) => {
      if (!entry || depth > 4) {
        resolve();
        return;
      }
      if (entry.isFile) {
        entry.file(
          (file) => {
            collected.push(file);
            resolve();
          },
          () => resolve()
        );
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const readAll = () => {
          reader.readEntries(
            async (entries) => {
              if (!entries.length) {
                resolve();
                return;
              }
              for (const child of entries) {
                await walkEntry(child, depth + 1);
              }
              readAll();
            },
            () => resolve()
          );
        };
        readAll();
      } else {
        resolve();
      }
    });

  for (const { entry, file } of sources) {
    if (entry?.isDirectory || !file) await walkEntry(entry);
    else collected.push(file);
  }
  return collected;
}
