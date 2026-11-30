"use client";

import { useEffect, useState } from "react";

export default function LoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 700);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="site-loader" role="status" aria-label="Loading Voice of the Voiceless">
      <div className="site-loader__mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p className="site-loader__name">Voice of the Voiceless</p>
      <span className="site-loader__track" aria-hidden="true"><span /></span>
    </div>
  );
}
