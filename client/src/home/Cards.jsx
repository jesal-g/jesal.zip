import { lazy, Suspense, useState } from "react";
import { usualBox, useDesktopSize } from "../desktop/layout";
import { isYouTube, youtubeStill } from "../dashboards/source";
import { useSession } from "../desktop/session";
import { BigTitle } from "../ui/Title";
import { tint } from "../ui/colors";
import Card from "./Card";
import { useCards, useRecipe } from "./news";

// It needs the problem list and the drills, which visitors never do
const Reviews = lazy(() => import("./Reviews"));

// Beside its name in a wide card, above it in a tall one
const Recipe = ({ box }) => {
  const recipe = useRecipe();
  const { signedIn, lapsed } = useSession();
  const [tries, setTries] = useState(0);
  const wide = !box || box.w > box.h * 1.6;
  if (!recipe) return <Card box={box} label="A saved recipe" />;
  const src = recipe.still ? !tries && recipe.still : isYouTube(recipe) && youtubeStill(recipe, tries);
  const facts = [recipe.protein && `${recipe.protein} g protein`, recipe.cal && `${recipe.cal} calories`].filter(Boolean).join(", ");
  const small = !box || box.h < 170 || box.w < 520;
  return (
    <Card box={box} label="A saved recipe">
      <a href={`/dashboards/${recipe.dashboard}#${encodeURIComponent(recipe.id)}`} style={{ background: tint(recipe.color) }}
        className={`group flex h-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${wide ? "min-h-[9rem]" : "flex-col"}`}>
        <span className={`relative min-h-0 overflow-hidden ${wide ? "w-[36%] shrink-0" : "flex-1"}`}>
          {src && <img src={src} alt="" onError={() => setTries(tries + 1)} className="absolute inset-0 h-full w-full object-cover" />}
        </span>
        <span className={`flex min-w-0 flex-col gap-0.5 ${wide ? "flex-1 justify-center px-5 py-3 sm:px-6" : "px-4 pb-3.5 pt-3"}`}>
          <span className="text-small">From {signedIn || lapsed ? "your" : "my"} {recipe.name}</span>
          <BigTitle className={`line-clamp-4 group-hover:underline ${wide && !small ? "text-[1.75rem]" : "text-xl"}`}>{recipe.title}</BigTitle>
          {wide && facts && <span className="mt-1.5 text-sm">{facts}</span>}
        </span>
      </a>
    </Card>
  );
};

// The two cards on the desktop, under the windows: what's due today, and one saved recipe
const Cards = () => {
  const size = useDesktopSize();
  const cards = useCards();
  const box = (id) => (size.phone ? null : usualBox(id, size, cards));
  const shown = (id) => cards[id] && (size.phone || box(id));
  return (
    <>
      {shown("reviews") && <Suspense fallback={<Card box={box("reviews")} label="Reviews due today" />}><Reviews box={box("reviews")} /></Suspense>}
      {shown("recipe") && <Recipe box={box("recipe")} />}
    </>
  );
};

export default Cards;
