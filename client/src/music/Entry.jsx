import Button from "../ui/Button";
import Link from "../ui/Link";
import { Open, OpenHeader } from "../ui/Open";
import { Heading } from "../ui/Title";
import { tint } from "../ui/colors";
import { clock, colorOf, dayOf, plays, same, spotify, useList } from "./music";

const MOST = 8;
const once = (songs) => songs.filter((s, i) => songs.findIndex((other) => same(other.name, s.name)) === i); // the last time for each

// A few lines under a heading: what it is, and one fact
const Lines = ({ title, rows }) => rows.length > 0 && (
  <section>
    <Heading className="mb-2">{title}</Heading>
    <ul className="divide-y divide-gray-200 border-y border-gray-200">
      {rows.slice(0, MOST).map(({ key, name, fact, href }) => (
        <li key={key} className="flex justify-between gap-4 py-2 text-sm">
          <span className="min-w-0 truncate">{href ? <Link href={href}>{name}</Link> : name}</span>
          <span className="shrink-0 tabular-nums text-gray-600">{fact}</span>
        </li>
      ))}
    </ul>
  </section>
);

// One song, album or artist, with where to listen to it
const Entry = ({ item, label, onBack }) => {
  const artist = item.kind === "artist" ? item.name : item.artist;
  const songs = (useList("songs/all").items || []).filter((s) => same(s.artist, artist));
  const albums = (useList("albums/all").items || []).filter((a) => same(a.artist, artist));
  const recent = (useList("recent").items || []).filter((r) => r.at && same(r.artist, artist) && (item.kind === "artist" || same(item.kind === "album" ? r.album : r.name, item.name)));
  // Last.fm has no pictures of artists, and none with its top songs, so those get an album's
  const image = item.image || recent.find((r) => r.image)?.image || (item.kind === "album" ? null : albums.find((a) => a.image)?.image);

  return (
    <Open>
      <OpenHeader color={colorOf(item)} label={label} title={item.name} onBack={onBack}
        facts={<>{item.artist && <span>{item.artist}</span>}{item.album && <span>{item.album}</span>}{item.plays && <span>{plays(item.plays)}</span>}{item.now ? <span>Playing now</span> : item.at && <span>{dayOf(item.at)}, {clock(item.at)}</span>}</>} />
      <div className="grid gap-6 p-4 @sm/window:p-6 [@container(min-width:620px)]:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          <div className="relative aspect-square w-full max-w-[15rem] overflow-hidden rounded-lg" style={{ background: tint(colorOf(item)) }}>
            <span aria-hidden="true" className="absolute inset-0 grid place-items-center p-3 text-center font-title uppercase leading-tight [overflow-wrap:anywhere]">{item.name}</span>
            {image && <img src={image} alt="" onError={(e) => (e.currentTarget.hidden = true)} className="absolute inset-0 h-full w-full object-cover" />}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button href={spotify(item)} target="_blank" rel="noopener noreferrer">Find on Spotify</Button>
            {item.url && <Link href={item.url} className="text-sm">On Last.fm</Link>}
          </div>
        </div>
        <div className="grid content-start gap-6">
          <Lines title={item.kind === "song" ? "When I played it" : "Last played"} rows={(item.kind === "song" ? recent : once(recent)).map((r) => ({ key: r.at, name: item.kind === "song" ? dayOf(r.at) : r.name, fact: item.kind === "song" ? clock(r.at) : dayOf(r.at), href: item.kind === "song" ? undefined : spotify(r) }))} />
          <Lines title={item.kind === "artist" ? "Most played songs" : `More from ${artist}`} rows={songs.filter((s) => item.kind !== "song" || !same(s.name, item.name)).map((s) => ({ key: s.name, name: s.name, fact: plays(s.plays), href: spotify(s) }))} />
          {item.kind === "artist" && <Lines title="Most played albums" rows={albums.map((a) => ({ key: a.name, name: a.name, fact: plays(a.plays), href: spotify(a) }))} />}
        </div>
      </div>
    </Open>
  );
};

export default Entry;
