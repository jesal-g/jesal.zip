// Cups and pounds to grams. Cups depend on what's in them, so only ingredients in this table are
// converted; anything else keeps the creator's own measure. Weights are for one level US cup.
const CUP = [
  [/almond flour/, 96], [/oat flour/, 92], [/coconut flour/, 112], [/flour/, 120],
  [/corn ?starch|cornflour/, 120], [/potato starch/, 160], [/tapioca starch/, 113],
  [/powdered sugar|icing sugar|confectioner/, 113], [/brown sugar/, 213], [/sugar(?!.?free)/, 200],
  [/cooked .*rice|rice.*cooked/, 158, /uncooked/], [/rice(?! (?:vinegar|wine|paper|flour|krisp))/, 185],
  [/cooked quinoa/, 185], [/quinoa/, 170], [/rolled oats|oats|oatmeal/, 90], [/panko/, 60], [/bread ?crumbs/, 108],
  [/peanut butter(?! powder)/, 258], [/butter(?!milk| ?beans| chicken)/, 227], [/buttermilk/, 240], [/coconut milk/, 240], [/coconut cream/, 240],
  [/cream cheese/, 232], [/cottage cheese/, 226], [/ricotta/, 246], [/sour cream/, 230], [/(?:heavy|whipping|double|single|light) cream/, 235],
  [/yogh?h?urt/, 245], [/mayo/, 220], [/honey/, 340], [/maple syrup/, 315], [/soy sauce|tamari/, 255], [/ketchup/, 270],
  [/olive oil|avocado oil|vegetable oil|neutral.*oil|\boil\b/, 216],
  [/vinegar/, 239], [/(?:lemon|lime|orange|pineapple) juice/, 244], [/egg whites?/, 243], [/(?:broth|stock|water|milk)(?! powder)/, 240],
  [/feta/, 150], [/parm(?:esan|igiano)?|pecorino|romano/, 100], [/mozzarella|cheddar|jack|shredded.*cheese|cheese.*shredded|mexican cheese|gouda/, 113],
  [/cocoa/, 85], [/chocolate chips?/, 170], [/pumpkin|apple ?sauce/, 245], [/blueberr/, 148], [/mango/, 165], [/strawberr/, 150],
  [/corn(?! ?(?:starch|flour|meal|tortilla))/, 165], [/black beans|chickpeas|kidney beans/, 170], [/frozen peas|peas/, 145],
  [/(?:cherry|grape) tomato/, 150], [/tomato sauce|marinara|crushed tomato|tomato puree/, 245], [/onion|shallot/, 150], [/spinach|arugula/, 30],
  [/cashew/, 130], [/walnut|pecan/, 110], [/almonds/, 140], [/sesame seeds/, 144], [/shredded cabbage|cabbage/, 90],
];

const FR = { "¼": 1 / 4, "½": 1 / 2, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8, "⅕": 1 / 5 };
const FRAC = "[¼½¾⅓⅔⅛⅜⅝⅞⅕]|\\d+[/⁄]\\d+";
const NUM = `(?:\\d+(?:\\.\\d+)?\\s*(?:and\\s+|-\\s*)?(?:${FRAC})|${FRAC}|\\d+(?:\\.\\d+)?)`;
const MEASURE = new RegExp(`(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*(cups?|c\\.?(?=\\s)|lbs?\\.?|pounds?)(?![\\p{L}])`, "iu");

function number(s) {
  let total = 0;
  const rest = s.replace(new RegExp(FRAC, "gu"), (f) => {
    if (FR[f]) total += FR[f];
    else {
      const [a, b] = f.split(/[/⁄]/).map(Number);
      total += b ? a / b : 0;
    }
    return " ";
  });
  const whole = rest.match(/\d+(?:\.\d+)?/);
  return total + (whole ? Number(whole[0]) : 0);
}

const round = (g) => (g < 20 ? Math.round(g) : g < 250 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10);

// "1/2 cup flour" -> { text: "60 g flour", was: "1/2 cup" }, or null when there's nothing to convert
export function toGrams(line) {
  if (/\d\s*(?:g|grams?|oz|ounces?|ml)\b/i.test(line)) return null; // the creator already gave a weight
  const m = line.match(MEASURE);
  if (!m) return null;
  const pounds = /^(?:lb|pound)/i.test(m[3]);
  let per = pounds ? 453.6 : null;
  if (!pounds) {
    const name = line.slice(m.index + m[0].length).toLowerCase();
    const row = CUP.find(([re, , not]) => re.test(name) && !(not && not.test(name)));
    if (!row) return null;
    per = row[1];
  }
  const low = round(number(m[1]) * per);
  const high = m[2] ? round(number(m[2]) * per) : null;
  if (!low) return null;
  const amount = `${low}${high ? `–${high}` : ""} g`;
  return { text: line.slice(0, m.index) + amount + line.slice(m.index + m[0].length).replace(/^\s*of\b/, ""), was: m[0].trim() };
}
