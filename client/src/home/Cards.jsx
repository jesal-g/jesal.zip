import { lazy, Suspense, useState } from "react";
import { usualBox, useDesktopSize } from "../desktop/layout";
import { isYouTube, youtubeStill } from "../dashboards/source";
import { useSession } from "../desktop/session";
import { useFront } from "../desktop/windows";
import { useCover } from "../music/useCover";
import { clock, colorOf, dayOf, useList } from "../music/music";
import { BigTitle } from "../ui/Title";
import { tint } from "../ui/colors";
import Card from "./Card";
import { useCards, useRecipe } from "./news";

// It needs the problem list and the drills, which visitors never do
const Reviews = lazy(() => import("./Reviews"));

// A picture with what it is, and where it goes. Beside the words in a wide card, above them in a tall one
const PictureCard = ({ box, label, href, color, image, onLost, over, title, facts, square = false }) => {
  const wide = !box || box.w > box.h * 1.6;
  const small = !box || box.h < 170 || box.w < 520;
  return (
    <Card box={box} label={label}>
      <a href={href} style={{ background: tint(color) }}
        className={`group flex h-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${wide ? "min-h-[9rem]" : "flex-col"}`}>
        <span className={`relative min-h-0 overflow-hidden ${!wide ? "flex-1" : square && box ? "aspect-square max-w-[45%] shrink-0" : "w-[36%] shrink-0"}`}>
          {image && <img src={image} alt="" onError={onLost} className="absolute inset-0 h-full w-full object-cover" />}
        </span>
        <span className={`flex min-w-0 flex-col gap-0.5 ${wide ? "flex-1 justify-center px-5 py-3 sm:px-6" : "px-4 pb-3.5 pt-3"}`}>
          <span className="text-small">{over}</span>
          <BigTitle className={`line-clamp-4 group-hover:underline ${wide && !small ? "text-[1.75rem]" : "text-xl"}`}>{title}</BigTitle>
          {wide && facts && <span className="mt-1.5 text-sm">{facts}</span>}
        </span>
      </a>
    </Card>
  );
};

const Recipe = ({ box }) => {
  const recipe = useRecipe();
  const { signedIn, lapsed } = useSession();
  const [tries, setTries] = useState(0);
  if (!recipe) return <Card box={box} label="A saved recipe" />;
  const image = recipe.still ? !tries && recipe.still : isYouTube(recipe) && youtubeStill(recipe, tries);
  const facts = [recipe.protein && `${recipe.protein} g protein`, recipe.cal && `${recipe.cal} calories`].filter(Boolean).join(", ");
  return <PictureCard box={box} label="A saved recipe" href={`/dashboards/${recipe.dashboard}#${encodeURIComponent(recipe.id)}`} color={recipe.color} image={image} onLost={() => setTries(tries + 1)}
    over={`From ${signedIn || lapsed ? "your" : "my"} ${recipe.name}`} title={recipe.title} facts={facts} />;
};

// What's playing, or what played last. Opens Music
const Playing = ({ box }) => {
  const song = useList("now", { fresh: useFront() !== "music" }).items?.[0];
  const [image, onLost] = useCover(song, true);
  if (!song) return <Card box={box} label="Music" />;
  return <PictureCard box={box} label="Music" href="/music" square color={colorOf(song)} image={image} onLost={onLost}
    over={song.now ? "Playing now" : `Last played ${dayOf(song.at).toLowerCase() === "today" ? clock(song.at) : dayOf(song.at)}`} title={song.name} facts={song.artist} />;
};

// The cards on the desktop, under the windows: what's due today, one saved recipe, and what's playing
const Cards = () => {
  const size = useDesktopSize();
  const cards = useCards();
  const box = (id) => (size.phone ? null : usualBox(id, size, cards));
  const shown = (id) => cards[id] && (size.phone || box(id));
  return (
    <>
      {shown("reviews") && <Suspense fallback={<Card box={box("reviews")} label="Reviews due today" />}><Reviews box={box("reviews")} /></Suspense>}
      {shown("recipe") && <Recipe box={box("recipe")} />}
      {shown("playing") && <Playing box={box("playing")} />}
    </>
  );
};

export default Cards;
