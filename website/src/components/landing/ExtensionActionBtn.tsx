"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { detectExtension } from "../../lib/extensionBridge";

export const CHROME_STORE_URL =
  "https://chromewebstore.google.com/detail/pdippcgponmolhlcalllaiclomlbngpg?utm_source=item-share-cb";

interface ExtensionActionBtnProps {
  id?: string;
  className?: string;
  installLabel?: string;
  loginLabel?: string;
  onClick?: () => void;
}

export default function ExtensionActionBtn({
  id,
  className = "btn-chrome",
  installLabel = "Add to Chrome",
  loginLabel = "Login",
  onClick,
}: ExtensionActionBtnProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [extInstalled, setExtInstalled] = useState(false);

  useEffect(() => {
    const checkDeviceAndExt = async () => {
      const mobileUA =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        );
      const mobileViewport = window.matchMedia("(max-width: 768px)").matches;
      const mobile = mobileUA || mobileViewport;
      setIsMobile(mobile);

      if (!mobile) {
        const installed = await detectExtension(600);
        setExtInstalled(installed);
      }
    };

    checkDeviceAndExt();

    const mq = window.matchMedia("(max-width: 768px)");
    const handleResize = (e: MediaQueryListEvent) => {
      const mobileUA =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        );
      setIsMobile(mobileUA || e.matches);
    };
    mq.addEventListener("change", handleResize);
    return () => mq.removeEventListener("change", handleResize);
  }, []);

  if (isMobile || extInstalled) {
    return (
      <Link href="/login" className={className} id={id} onClick={onClick}>
        <i className="fas fa-sign-in-alt"></i> {loginLabel}
      </Link>
    );
  }

  return (
    <a
      href={CHROME_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      id={id}
      onClick={onClick}
    >
      <i className="fab fa-chrome"></i> {installLabel}
    </a>
  );
}
