import Window from "../desktop/Window";
import headshot from "../assets/headshot.jpg";

const ImageWindow = () => {
  return (
    <Window id="photo" title="me.jpg" tab="jesal.zip">
      <img src={headshot} alt="Jesal Gandhi" className="block h-full w-full object-cover object-[50%_20%]" />
    </Window>
  );
};

export default ImageWindow;
