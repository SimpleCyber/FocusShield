"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function NotFound() {
  const router = useRouter();

  const handleGoBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 py-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative overflow-hidden font-['Outfit',sans-serif]">
      <link
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap"
        rel="stylesheet"
      />
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
      />

      {/* Subtle background glow matching FocusShield theme */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-emerald-500/10 dark:bg-indigo-400/15 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-10 text-center shadow-xl shadow-slate-200/60 dark:shadow-none">
        {/* Brand Badge */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 mb-8 px-4 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900 text-indigo-600 dark:text-indigo-400 font-bold text-sm"
        >
          <i className="fas fa-shield-alt"></i>
          <span>FocusShield</span>
        </Link>

        {/* 404 Number */}
        <div className="text-7xl sm:text-8xl font-extrabold tracking-tight bg-gradient-to-br from-indigo-600 to-violet-500 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent leading-none mb-4">
          404
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-3">
          Page Not Found
        </h1>

        <p className="text-slate-500 dark:text-slate-400 text-sm sm:text-base leading-relaxed mb-8">
          Looks like this page wandered off during a focus session. Let&apos;s get you back on track.
        </p>

        {/* Navigation Actions */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm transition-all cursor-pointer"
          >
            <i className="fas fa-arrow-left"></i>
            Go Back
          </button>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-lg shadow-indigo-500/25 transition-all"
          >
            <i className="fas fa-home"></i>
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
