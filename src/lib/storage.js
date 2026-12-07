// CV file storage. In this fully-local build the original CV files are not
// persisted anywhere — the pipeline reads a file's text in memory at upload
// time, which is all the analysis needs. These functions are kept as no-ops so
// the rest of the app can call them without special-casing.

export async function uploadCV() {
  return null
}

export async function getCVSignedUrl() {
  return null
}

export async function deleteCV() {
  // nothing to delete — files are never stored
}
