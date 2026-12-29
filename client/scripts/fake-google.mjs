// Made-up answers from YouTube and Google's AI, for the local site and the API tests. Returns null for any other address.
//   madeupvid01  its description has the recipe      madeupvid02  it doesn't, so AI writes it
//   madeupvid03  isn't there                         madeupvid04  AI finds no recipe      madeupvid05  the free limit is used up
const VIDEOS = {
  madeupvid01: ["The BEST Honey Garlic Salmon | Easy Dinner #shorts", "Dinner in 20 minutes.\n\nIngredients:\n2 salmon fillets\n2 tbsp honey\n3 cloves garlic\n1 tbsp soy sauce\n\nInstructions:\n1. Sear the salmon 4 minutes a side.\n2. Stir in honey, garlic and soy until sticky.\n\nSecret description words. Subscribe!"],
  madeupvid02: ["I made my grandma's pasta 🍝", "New video every week. Thanks for watching!"],
  madeupvid04: ["Kitchen tour", "A look around."],
  madeupvid05: ["Another pasta video", "No recipe down here."],
};
export const asked = []; // every address and body, to check what was sent

const answer = (status, data) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
export async function fakeGoogle(address, options = {}) {
  const url = new URL(address);
  const body = options.body ? String(options.body) : "";
  if (url.hostname === "www.youtube.com" && url.pathname === "/oembed") {
    asked.push({ url: String(address), body });
    const id = url.searchParams.get("url").slice(-11);
    return VIDEOS[id] ? answer(200, { title: VIDEOS[id][0], author_name: "Made Up Kitchen", author_url: "https://www.youtube.com/@madeup-kitchen" }) : answer(404, {});
  }
  if (url.hostname === "www.googleapis.com") {
    asked.push({ url: String(address), body, key: options.headers["X-Goog-Api-Key"] });
    const video = VIDEOS[url.searchParams.get("id")];
    return answer(200, { items: video ? [{ snippet: { title: video[0], description: video[1], channelTitle: "Made Up Kitchen" } }] : [] });
  }
  if (url.hostname === "generativelanguage.googleapis.com") {
    asked.push({ url: String(address), body, key: options.headers["x-goog-api-key"] });
    // Naming a post (api/_lib/naming.js): it sees the caption and, when there's a saved video, pictures
    if (body.includes("Name now:")) {
      if (body.includes("nameless")) return answer(200, { candidates: [{ content: { parts: [{ text: '{"title":"","kind":"nonsense"}' }] } }] });
      const pictures = (body.match(/inline_data/g) || []).length;
      const name = pictures ? { title: "Corn and Chicken Bowl 🌽", kind: "mains" } : { title: "Mushroom Pie", kind: "wraps" };
      return answer(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(name) }] } }] });
    }
    if (body.includes("madeupvid05")) return answer(429, { error: { message: "quota" } });
    const recipe = body.includes("madeupvid04")
      ? { title: "", ingredients: [], steps: [] }
      : { title: "Grandma's Tomato Pasta", ingredients: [{ group: "Sauce", items: ["400 g canned tomatoes", "2 cloves garlic", "olive oil"] }, { group: "Pasta", items: ["300 g spaghetti"] }], steps: ["Simmer the tomatoes, garlic and oil 20 minutes.", "Boil the spaghetti and toss it in."] };
    await new Promise((r) => setTimeout(r, Number(process.env.AI_TAKES || 0)));
    return answer(200, { candidates: [{ content: { parts: [{ text: "thinking", thought: true }, { text: JSON.stringify(recipe) }] } }] });
  }
  return null;
}
