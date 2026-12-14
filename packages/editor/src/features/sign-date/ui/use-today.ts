import { useEffect, useState } from "react";

/** Today, kept current past midnight while the tool stays open. */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();

      if (now.toDateString() !== today.toDateString()) setToday(now);
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [today]);

  return today;
}
