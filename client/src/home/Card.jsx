import { useDesktopSize } from "../desktop/layout";

// A card on the desktop. box: where it is; null on a phone, where home is one thing after another
const Card = ({ box, label, children }) => {
  const { phone } = useDesktopSize();
  return (
    <section aria-label={label} data-widget className={`overflow-hidden rounded-lg bg-white font-mono text-gray-900 shadow-lg ${phone ? "relative" : "absolute"}`}
      style={phone ? undefined : { left: box.x, top: box.y, width: box.w, height: box.h }}>
      {children}
    </section>
  );
};

export default Card;
