import type { Metadata } from "next";
import "@fontsource-variable/archivo/wdth.css";
import Prototype from "./Prototype";
import "./tour.css";

// Not linked from the live homepage while the idea is being tried out.
export const metadata: Metadata = {
  title: "Prototype - Adam Tidball",
  robots: { index: false },
};

export default function Page() {
  return <Prototype />;
}
