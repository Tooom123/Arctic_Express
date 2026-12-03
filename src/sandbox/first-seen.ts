/**
 * Birth date of an entity on the web (owner: track TIME). ARCHITECTURE §4.4 step 4.
 * Exact-term search with acquired_before = D; zero matching results before D but results after D → born after D.
 * Cached per term (table first_seen).
 */
export async function bornAfter(_term: string, _simDate: string): Promise<{ bornAfter: boolean; firstCapture?: string }> {
  throw new Error("TODO(TIME)");
}
