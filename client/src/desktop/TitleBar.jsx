// The bar across the top of every window
const TitleBar = ({ title, className = "", ...rest }) => (
  <div className={`flex h-7 shrink-0 items-center gap-3 bg-gray-800 px-3 text-white ${className}`} {...rest}>
    <div className="flex w-16 shrink-0 gap-2" aria-hidden="true">
      <span className="h-3 w-3 rounded-full bg-red-500" />
      <span className="h-3 w-3 rounded-full bg-yellow-500" />
      <span className="h-3 w-3 rounded-full bg-green-500" />
    </div>
    <h1 className="min-w-0 flex-1 select-none truncate text-center text-sm">{title}</h1>
    <div className="w-16 shrink-0" />
  </div>
);

export default TitleBar;
