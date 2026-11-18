import { useState } from "react";
import classes from "./LinkCard.module.css";

/**
 * Square header-image thumbnail. Hides itself if the image fails to load so
 * a broken image never leaves an empty box in the card.
 */
const Thumbnail = ({ src }: { src: string }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return null;
  }
  return (
    <img
      className={classes.thumbnail}
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
};

export default Thumbnail;
