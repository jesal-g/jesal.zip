// Every link in running text: dark and underlined. With onClick and no href it's a button that reads as
// a link, for small things next to text. Links to other sites open in a new tab.
const Link = ({ href, className = "", ...rest }) => {
  const look = `underline underline-offset-2 hover:decoration-2 active:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${className}`;
  if (!href) return <button type="button" className={look} {...rest} />;
  const away = /^https?:/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return <a href={href} className={look} {...away} {...rest} />;
};

export default Link;
