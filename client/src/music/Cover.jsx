import { useCover } from "./useCover";

const Cover = ({ item, big }) => {
  const [src, onLost] = useCover(item, big);
  return src ? <img src={src} alt="" loading="lazy" onError={onLost} className="absolute inset-0 h-full w-full object-cover" /> : null;
};

export default Cover;
