import { useEffect } from "react";
import Button from "../ui/Button";
import { BigTitle } from "../ui/Title";
import { navigate } from "./router";
import TitleBar from "./TitleBar";

// For an address that isn't a page of this site (404.html loads the same desktop)
const NotFound = () => {
  useEffect(() => {
    document.title = "file not found · jesal.zip";
  }, []);
  return (
    <div className="absolute inset-0 grid place-items-center px-4 pb-16 pt-8">
      <section aria-label="File not found" className="site-window site-window-front w-full max-w-lg overflow-hidden rounded-lg bg-white font-mono text-gray-900">
        <TitleBar title="file not found" close={() => navigate("/")} />
        <div className="grid justify-items-center gap-5 px-6 py-10 text-center">
          <BigTitle className="text-4xl sm:text-5xl">File not found</BigTitle>
          <p className="font-sans text-gray-700 [overflow-wrap:anywhere]">
            There&apos;s nothing at <span className="font-mono text-sm">jesal.zip{window.location.pathname}</span>. It may have moved, or the address has a typo.
          </p>
          <Button href="/">Go home</Button>
        </div>
      </section>
    </div>
  );
};

export default NotFound;
