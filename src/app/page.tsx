import getConfig from "next/config";
import Home from "@/home/Home";
import "@/home/home.css";

export default function Page() {
  const { basePath } = getConfig().publicRuntimeConfig;
  return <Home base={basePath} />;
}
