"use client";

import { useEffect, useState } from "react";
import { QUIET_MS, ago, latestActivity } from "./activity";

/** ", active 3 hours ago", or nothing after a quiet week or if GitHub can't be reached. */
export default function Shipped() {
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    latestActivity().then((a) => !gone && a && Date.now() - Date.parse(a.at) < QUIET_MS && setAt(a.at));
    return () => {
      gone = true;
    };
  }, []);
  return at ? <>, active {ago(at)}</> : null;
}
