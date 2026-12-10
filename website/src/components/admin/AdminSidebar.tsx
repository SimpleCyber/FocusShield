"use client";

import React from "react";
import Link from "next/link";

interface AdminSidebarProps {
  activeView: string;
  onNavigate: (view: string) => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export default function AdminSidebar({
  activeView,
  onNavigate,
  isOpen = false,
  onClose,
}: AdminSidebarProps) {
  const navItems = [
    { id: "overview", icon: "fa-chart-pie", label: "Overview" },
    { id: "users", icon: "fa-users", label: "User Management" },
    { id: "features", icon: "fa-toggle-on", label: "Feature Management" },
  ];

  const handleNav = (id: string) => {
    onNavigate(id);
    if (onClose) onClose();
  };

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose}></div>}
      <aside className={`sidebar ${isOpen ? "open" : ""}`}>
        <div className="brand" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <i className="fas fa-shield-alt"></i> FocusShield{" "}
            <span
              style={{
                fontSize: "10px",
                background: "var(--primary)",
                color: "white",
                padding: "2px 6px",
                borderRadius: "10px",
              }}
            >
              ADMIN
            </span>
          </div>
          {onClose && (
            <button
              className="mobile-close-btn"
              onClick={onClose}
              aria-label="Close sidebar"
            >
              <i className="fas fa-times"></i>
            </button>
          )}
        </div>

        <nav className="nav-menu">
          {navItems.map((item) => (
            <a
              key={item.id}
              className={`nav-item ${activeView === item.id ? "active" : ""}`}
              onClick={() => handleNav(item.id)}
            >
              <i className={`fas ${item.icon}`}></i> {item.label}
            </a>
          ))}

          <div className="nav-divider"></div>

          <Link
            href="/dashboard"
            className="nav-item"
            onClick={() => {
              if (onClose) onClose();
            }}
            style={{ color: "var(--primary)" }}
          >
            <i className="fas fa-arrow-left"></i> Back to Dashboard
          </Link>
        </nav>

        <div
          className="card"
          style={{
            margin: "20px 12px",
            padding: "16px",
            background: "var(--bg-main)",
            textAlign: "center",
          }}
        >
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              marginBottom: "8px",
            }}
          >
            Logged in as Admin
          </p>
          <div style={{ fontSize: "12px", fontWeight: 700 }}>FocusShield Admin</div>
        </div>
      </aside>
    </>
  );
}
