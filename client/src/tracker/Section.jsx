// One part of the tracker's window: a heading, a short fact beside it, and its content
const Section = ({ id, title, note, children }) => (
  <section id={id} className="border-t border-gray-200 py-6 first:border-t-0">
    <h3 className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 text-lg font-bold">
      {title}
      {note && <span className="text-sm font-normal text-gray-600">{note}</span>}
    </h3>
    {children}
  </section>
);

export default Section;
