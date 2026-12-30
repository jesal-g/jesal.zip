import { Fragment, useRef } from "react";
import Window from "../desktop/Window";
import { useKept } from "../desktop/kept";
import { navigate } from "../desktop/router";
import { useIsFront } from "../desktop/windows";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { List, Row, Strip } from "../ui/List";
import { NothingOpen } from "../ui/Open";
import { Panes, SideButton } from "../ui/Panes";
import { Loading, Nothing, Trouble } from "../ui/State";
import { Chip } from "../ui/Tag";
import Cover from "./Cover";
import Entry from "./Entry";
import { clock, colorOf, dayOf, idOf, plays, useList } from "./music";
import { PERIODS, SECTIONS, sectionOf } from "./places";

const openIn = (hash) => {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return "";
  }
};

// What Jesal listens to, laid out like the tracker and the dashboards. Anyone can look.
// url: the address this window is on. What's open is after the #
const MusicApp = ({ url }) => {
  const { pathname, hash } = new URL(url, window.location.href);
  const section = sectionOf(pathname);
  const [period, setPeriod] = useKept("music/period", "month");
  const front = useIsFront("music");
  const found = useList(section.tops ? `${section.id}/${period}` : "recent", { fresh: front && !section.tops });
  const list = useRef(null);

  const id = openIn(hash);
  const current = id && found.items?.find((it) => idOf(it) === id);
  const select = (to) => navigate(to ? `${section.href}#${encodeURIComponent(to)}` : section.href);
  const back = () => {
    select("");
    requestAnimationFrame(() => list.current?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus());
  };

  const row = (it) => (
    <Row key={idOf(it)} id={idOf(it)} active={it === current} onSelect={select} color={colorOf(it)} picture={<Cover item={it} />} title={it.name} detail={it.artist}
      fact={section.tops ? plays(it.plays) : it.now ? "now" : clock(it.at)} />
  );
  const days = () => found.items.map((it, i) => {
    const day = it.now ? "Playing now" : dayOf(it.at);
    const before = found.items[i - 1];
    return <Fragment key={idOf(it)}>{(!before || (before.now ? "Playing now" : dayOf(before.at)) !== day) && <Strip>{day}</Strip>}{row(it)}</Fragment>;
  });

  const path = [
    { label: "jesal.zip", href: "/" },
    { label: "music", href: section.tops || current ? "/music" : undefined },
    ...(section.tops ? [{ label: section.id, href: current ? section.href : undefined }] : []),
    ...(current ? [{ label: current.name, long: true }] : []),
  ];
  return (
    <Window id="music" title={`music/${section.id}`} tab={`${current?.name || "music"} · jesal.zip`} path={path} status={<Link href="https://listenbrainz.org">from ListenBrainz</Link>}>
      <Panes at={section.id} open={Boolean(current)} sideLabel="Sections" label={section.label}
        side={SECTIONS.map((s) => <SideButton key={s.id} href={s.href} active={s === section} label={s.label} />)}
        list={
          <>
            {section.tops && (
              <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-gray-200 p-3" role="group" aria-label="Played in">
                {PERIODS.map(([key, label]) => <Chip key={key} on={period === key} onClick={() => setPeriod(key)}>{label}</Chip>)}
              </div>
            )}
            {found.items ? (
              <List innerRef={list} onSelect={select} aria-label={section.label}>
                {!found.items.length && <Nothing>{section.tops ? "Nothing played in this time." : "Nothing played yet."}</Nothing>}
                {section.tops ? found.items.map(row) : days()}
                {found.more && <li className="p-3 text-center"><Button look="second" onClick={found.next}>Show older</Button></li>}
              </List>
            ) : found.error ? <Trouble onRetry={found.retry}>{found.error}.</Trouble> : <Loading />}
          </>
        }
        pane={current ? <Entry key={`${section.id}/${id}`} item={current} label={section.label} onBack={back} /> : <NothingOpen title="Music">What I&apos;ve been listening to. Pick something from the list.</NothingOpen>}
      />
    </Window>
  );
};

export default MusicApp;
