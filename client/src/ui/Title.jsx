// The big name at the top of something: Mona Sans, capitals, dark
export const BigTitle = ({ className = "text-3xl sm:text-4xl", children }) => (
  <h2 className={`font-title uppercase leading-[1.05] text-gray-900 [overflow-wrap:break-word] [text-wrap:balance] ${className}`}>{children}</h2>
);

// The heading of a part of a window
export const Heading = ({ className = "", children }) => <h3 className={`text-lg font-bold ${className}`}>{children}</h3>;
