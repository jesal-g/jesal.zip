import { useState, useEffect } from "react";
import Window from "../desktop/Window";
import { useDesktopSize } from "../desktop/layout";
import { useCalm } from "../desktop/motion";
import Typewriter from "typewriter-effect";
import { FaGithub, FaLinkedin, FaYoutube } from "react-icons/fa";
import Link from "../ui/Link";
import { BigTitle } from "../ui/Title";

const artists = [
  "yeat",
  "carti",
  "ken carson",
  "denzel curry",
  "jid",
  "travis scott",
  "bashfortheworld",
  "soccer mommy",
  "uzi",
  "jpegmafia",
  "weyes blood",
  "lucki",
  "yhapojj",
  "future",
  "kankan",
  "weeknd",
  "paramore",
  "aphex twin",
  "charli xcx",
  "rina sawayama",
];

const tv_and_movies = [
  "sopranos",
  "baby driver",
  "mr robot",
  "succession",
  "freaks and geeks",
  "slumdog millionare",
  "superbad",
  "harold and kumar",
  "the office",
  "curb your enthusiasm",
  "south park",
  "archer",
  "silicon valley",
  "spongebob",
  "shawshank",
  "oppenheimer",
  "inception",
  "fight club",
  "toy story 1-3",
  "american beauty",
  "good will hunting",
  "3 idiots",
  "pk",
  "wolf of wall st",
  "fargo",
  "inside out",
  "willy wonka",
  "pulp fiction",
  "breaking bad",
  "shameless",
  "brooklyn 99",
  "avatar: tla",
  "atlanta",
  "master of none",
  "the good place",
];

const SOCIAL = [
  { href: "https://github.com/jesalgandhi", name: "GitHub", Icon: FaGithub },
  { href: "https://linkedin.com/in/jesalg", name: "LinkedIn", Icon: FaLinkedin },
  { href: "https://youtube.com/@jesalgandhi", name: "YouTube", Icon: FaYoutube },
];

const getRandomElem = (arr) => {
  return arr[Math.floor(Math.random() * arr.length)];
};

const getNewLines = () => [
  `avid ${getRandomElem(artists)} listener`,
  `avg ${getRandomElem(tv_and_movies)} enjoyer`,
];

const ReadMeWindow = () => {
  const [lines, setLines] = useState(getNewLines);
  const still = useCalm();
  const { phone } = useDesktopSize();

  useEffect(() => {
    if (still) return;
    const intervalId = setInterval(() => {
      setLines(getNewLines());
    }, 13000);

    return () => clearInterval(intervalId);
  }, [still]);

  return (
    <Window id="readme" title="README.md" tab="jesal.zip">
      <div className="flex h-full flex-col items-center overflow-y-auto px-3 py-4 text-center [justify-content:safe_center] text-xl">
        <p>Hi, my name is</p>
        <BigTitle className={`my-2 !leading-[0.95] ${phone ? "!whitespace-nowrap text-[11.4cqw]" : "text-[clamp(2rem,min(16cqw,calc((100cqh-13rem)/1.9)),7.5rem)]"}`}>Jesal Gandhi</BigTitle>
        <p>software engineer</p>
        {still ? (
          <p>{lines[0]}</p>
        ) : (
          <Typewriter
            options={{
              strings: lines,
              cursor: `\\`,
              autoStart: true,
              loop: true,
              deleteSpeed: "natural",
              delay: "natural",
            }}
          />
        )}
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 text-base">
          <Link href="https://pg-webring.vercel.app/prev?site=https://jesal.zip" target="_self">prev</Link>
          <Link href="https://pg-webring.vercel.app" target="_self">pixl-garden webring</Link>
          <Link href="https://pg-webring.vercel.app/next?site=https://jesal.zip" target="_self">next</Link>
        </p>
        <p className="mt-3 flex gap-4">
          {SOCIAL.map(({ href, name, Icon }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name} title={name} className="rounded text-3xl hover:text-blue-600 active:text-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <Icon aria-hidden="true" />
            </a>
          ))}
        </p>
      </div>
    </Window>
  );
};

export default ReadMeWindow;
