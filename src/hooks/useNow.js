import { useEffect, useState } from "react";

// The time, refreshed every `every` ms, so "3 min ago" keeps moving. 0 until mounted.
const useNow = (every = 30_000) => {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
};

export default useNow;
