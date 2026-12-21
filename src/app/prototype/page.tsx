import type { Metadata } from "next";
import getConfig from "next/config";
import Home from "./Home";
import "./home.css";

// Not linked from the live homepage until the content is agreed.
export const metadata: Metadata = {
  title: "Draft - Adam Tidball",
  robots: { index: false },
};

export default function Page() {
  const { basePath } = getConfig().publicRuntimeConfig;
  return <Home base={basePath} />;
}
