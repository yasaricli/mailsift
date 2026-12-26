// Utils
import { hueOf, initials } from "@/utils/shortcuts";

// Styles
import Styles from "./styles.module.scss";

// Initials on a color picked from the sender's domain; no image is fetched from anywhere.
const Avatar = ({ name, address, size = 38 }) => (
  <span
    className={Styles.avatar}
    style={{ "--hue": hueOf(String(address || "").split("@").pop()), width: size, height: size, fontSize: size * 0.36 }}
    aria-hidden="true"
  >
    {initials(name, address)}
  </span>
);

export default Avatar;
