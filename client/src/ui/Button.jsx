const LOOK = {
  main: "border-gray-800 bg-gray-800 text-white hover:border-gray-700 hover:bg-gray-700",
  second: "border-gray-400 bg-white text-gray-900 hover:bg-gray-100",
  danger: "border-transparent text-red-700 hover:bg-gray-100",
};

// Every button. look: "main" for the one thing you're most likely to do here, "second" for the rest,
// "danger" for removing something. With href it's a link that looks like a button.
const Button = ({ look = "main", href, className = "", ...rest }) => {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button" })}
      className={`inline-block rounded border px-3 py-1.5 text-center text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-40 ${LOOK[look]} ${className}`}
      {...rest}
    />
  );
};

export default Button;
