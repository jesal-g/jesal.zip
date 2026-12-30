import Window from "../desktop/Window";
import { useDesktopSize } from "../desktop/layout";
import { FaGithub, FaLinkedin, FaYoutube } from "react-icons/fa";
import Link from "../ui/Link";
import { BigTitle } from "../ui/Title";

// Each one turns its own color under the mouse
const SOCIAL = [
  { href: "https://github.com/jesalgandhi", name: "GitHub", Icon: FaGithub, look: "hover:text-yellow-600 active:text-yellow-700" },
  { href: "https://linkedin.com/in/jesalg", name: "LinkedIn", Icon: FaLinkedin, look: "hover:text-blue-600 active:text-blue-700" },
  { href: "https://youtube.com/@jesalgandhi", name: "YouTube", Icon: FaYoutube, look: "hover:text-red-600 active:text-red-700" },
];

const ReadMeWindow = () => {
  const { phone } = useDesktopSize();

  return (
    <Window id="readme" title="README.md" tab="jesal.zip">
      <div className="flex h-full flex-col items-center overflow-y-auto px-3 py-4 text-center [justify-content:safe_center] text-xl">
        <p>Hi, my name is</p>
        <BigTitle className={`my-2 !leading-[0.95] ${phone ? "!whitespace-nowrap text-[11.4cqw]" : "text-[clamp(2rem,min(13cqw,calc((100cqh-11.25rem)/1.9)),5.5rem)]"}`}>Jesal Gandhi</BigTitle>
        <p>software engineer</p>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 text-base">
          <Link href="https://pg-webring.vercel.app/prev?site=https://jesal.zip" target="_self">prev</Link>
          <Link href="https://pg-webring.vercel.app" target="_self">pixl-garden webring</Link>
          <Link href="https://pg-webring.vercel.app/next?site=https://jesal.zip" target="_self">next</Link>
        </p>
        <p className="mt-3 flex gap-4">
          {SOCIAL.map(({ href, name, Icon, look }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name} title={name} className={`rounded text-3xl transition-transform duration-200 motion-safe:hover:-translate-y-1 ${look} focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}>
              <Icon aria-hidden="true" />
            </a>
          ))}
        </p>
      </div>
    </Window>
  );
};

export default ReadMeWindow;
