/**
 * Registered same-origin site actions for As Posted.
 * read_board is read-only. It returns the published board for a named desk.
 */
export const actions = {
  read_board: {
    name: "read_board",
    purpose: "Return the published board for a named desk on this origin.",
    effect: "read",
    parameters: {
      type: "object",
      properties: {
        desk: { type: "string", description: "The desk name, such as counter or hire." }
      },
      required: ["desk"]
    }
  }
};

export async function read_board({ desk }, { fetchImpl = fetch, siteBase }) {
  if (actions.read_board.effect !== "read") {
    throw new Error("read_board must stay a read.");
  }
  const base = siteBase.endsWith("/") ? siteBase : `${siteBase}/`;
  const url = new URL(`boards/${desk}.json`, base);
  const response = await fetchImpl(url);
  if (!response.ok) throw new Error(`Could not read the ${desk} board.`);
  return response.json();
}
