// Every text box, menu and checkbox. Text is 16px on phones, or iPhones zoom in when you tap a box.
const BOX =
  "max-w-full rounded border border-gray-300 bg-white text-base text-gray-900 placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm";

export const Input = ({ className = "", inputRef, ...rest }) => (
  <input ref={inputRef} className={`min-w-0 px-3 py-2 ${BOX} ${className}`} {...rest} />
);

export const TextArea = ({ className = "", ...rest }) => (
  <textarea className={`w-full min-w-0 px-3 py-2 font-sans leading-relaxed ${BOX} ${className}`} {...rest} />
);

export const Select = ({ className = "", ...rest }) => <select className={`min-w-0 px-2 py-2 ${BOX} ${className}`} {...rest} />;

export const Check = ({ children, className = "", ...rest }) => (
  <label className={`flex shrink-0 cursor-pointer items-center gap-2 py-1 text-sm ${className}`}>
    <input type="checkbox" className="h-4 w-4 shrink-0 accent-gray-800" {...rest} />
    {children}
  </label>
);

// What went wrong with what you typed, next to it
export const Wrong = ({ children }) => children ? <p role="alert" className="font-sans text-sm text-red-700">{children}</p> : null;

// A name above a box
export const Field = ({ label, className = "", children }) => (
  <label className={`grid min-w-0 gap-1 text-sm ${className}`}>
    <span>{label}</span>
    {children}
  </label>
);
