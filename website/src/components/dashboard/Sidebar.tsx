"use client";

import React, { useState, useRef, useEffect } from "react";
import { usePasswordPrompt } from "../../lib/PasswordPromptContext";

interface SidebarProps {
  activeView: string;
  onNavigate: (view: string) => void;
  isAdminUnlocked: boolean;
  isBlockingEnabled: boolean;
  onBlockingToggle: (enabled: boolean) => void;
  isOpen?: boolean;
  onClose?: () => void;
  featureFlags?: {
    usageLimit: boolean;
    insights: boolean;
    focusMode: boolean;
    blockSites: boolean;
    passwordProtection: boolean;
    settings: boolean;
    aboutBlocking: boolean;
    profileSection: boolean;
  };
  user: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    photoBase64?: string | null;
  };
  userInitial: string;
  signOutUser: () => void;
}

export default function Sidebar({
  activeView,
  onNavigate,
  isAdminUnlocked,
  isBlockingEnabled,
  onBlockingToggle,
  isOpen = false,
  onClose,
  featureFlags,
  user,
  userInitial,
  signOutUser,
}: SidebarProps) {
  const { requirePassword } = usePasswordPrompt();
  const [isExpanded, setIsExpanded] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsExpanded(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleBlockingToggle = (enabled: boolean) => {
    // If turning OFF, require password. If turning ON, it's fine.
    if (!enabled) {
      requirePassword(() => onBlockingToggle(enabled));
    } else {
      onBlockingToggle(enabled);
    }
  };

  const navItems = [
    { id: "view-block-sites", icon: "fa-th-large", label: "Block Sites", visible: featureFlags?.blockSites !== false },
    { id: "view-usage-limit", icon: "fa-hourglass-half", label: "Usage Limit", visible: featureFlags?.usageLimit !== false },
    { id: "view-insights", icon: "fa-chart-bar", label: "Insights", visible: featureFlags?.insights !== false },
    { id: "view-focus-mode", icon: "fa-bullseye", label: "Focus Mode", visible: featureFlags?.focusMode !== false },
  ].filter(item => item.visible);

  const lockedItems = [
    { id: "view-password", icon: "fa-lock", label: "Password Protection", visible: featureFlags?.passwordProtection !== false },
    { id: "view-custom-page", icon: "fa-edit", label: "Custom Block Page", visible: featureFlags?.passwordProtection !== false },
  ].filter(item => item.visible);

  const bottomItems = [
    { id: "view-settings", icon: "fa-cog", label: "Settings", visible: featureFlags?.settings !== false },
    { id: "view-privacy", icon: "fa-info-circle", label: "About", visible: featureFlags?.aboutBlocking !== false },
  ].filter(item => item.visible);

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
            <i className="fas fa-shield-alt"></i> FocusShield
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

        {lockedItems.length > 0 && <div className="nav-divider"></div>}

        {lockedItems.map((item) => (
          <a
            key={item.id}
            className={`nav-item ${!isAdminUnlocked ? "locked-feature" : ""} ${activeView === item.id ? "active" : ""}`}
            style={
              !isAdminUnlocked
                ? { opacity: 0.7, cursor: "not-allowed" }
                : undefined
            }
            onClick={() => {
              if (isAdminUnlocked) handleNav(item.id);
            }}
          >
            <i className={`fas ${item.icon}`}></i> {item.label}
            {!isAdminUnlocked && (
              <span className="badge-locked">
                <i className="fas fa-lock" style={{ fontSize: "8px" }}></i>
              </span>
            )}
          </a>
        ))}

        {bottomItems.length > 0 && <div className="nav-divider"></div>}

        {bottomItems.map((item) => (
          <a
            key={item.id}
            className={`nav-item ${activeView === item.id ? "active" : ""}`}
            onClick={() => handleNav(item.id)}
          >
            <i className={`fas ${item.icon}`}></i> {item.label}
          </a>
        ))}

        {featureFlags?.blockSites !== false && (
          <>
            <div className="nav-divider"></div>
            <div
              className="nav-item"
              style={{ cursor: "default", justifyContent: "space-between" }}
            >
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <i className="fas fa-ban"></i> 
                <span>Blocking</span>
                <div className="tooltip-container">
                  <i className="fas fa-question-circle tooltip-icon"></i>
                  <div className="tooltip-content">
                    <b>What is this for?</b>
                    1. If the toggle mode is on, then our Chrome extension will come into effect and block the sites and pages.<br/><br/>
                    2. If it is off, the extension will not apply the blocking mode. It still keeps track of all the websites, counts, and timers, but it will not apply any restrictions like blocking websites or other actions.
                  </div>
                </div>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={isBlockingEnabled}
                  onChange={(e) => handleBlockingToggle(e.target.checked)}
                />
                <span className="slider"></span>
              </label>
            </div>
          </>
        )}
      </nav>

      {(!isAdminUnlocked && featureFlags?.passwordProtection !== false) && (
        <div className="premium-card premium-element">
          <i className="fas fa-unlock-alt"></i>
          <div className="premium-title">Password Protection</div>
          <div className="premium-desc">
            Make it harder to remove sites from your block list
          </div>
          <button className="btn-premium">Go Unlimited</button>
        </div>
      )}

      {featureFlags?.profileSection !== false && (
        <div className="sidebar-profile" ref={profileRef}>
          <div className="nav-divider"></div>
          <div 
            className={`profile-container ${isExpanded ? "expanded" : ""}`}
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <div className="profile-main">
              {user?.photoBase64 || user?.photoURL ? (
                <img
                  src={user.photoBase64 || user.photoURL || ""}
                  alt={user.displayName || "User"}
                  className="profile-img"
                />
              ) : (
                <div className="profile-initial">{userInitial}</div>
              )}
              <div className="profile-info">
                <span className="profile-name">{user?.displayName || "User"}</span>
              </div>
              <i className="fas fa-chevron-down expand-chevron"></i>
            </div>
            
            {isExpanded && (
              <div className="profile-actions">
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    signOutUser();
                  }} 
                  className="profile-logout"
                >
                  <i className="fas fa-sign-out-alt"></i> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <style jsx>{`
        .sidebar-profile {
          padding: 0 12px 20px 12px;
          margin-top: auto;
        }
        .profile-container {
          display: flex;
          flex-direction: column;
          gap: 0;
          padding: 12px;
          background: var(--bg-hover);
          border-radius: 12px;
          border: 1px solid var(--border);
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          overflow: hidden;
        }
        .profile-container.expanded {
          gap: 12px;
        }
        .profile-main {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
        }
        .profile-img {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid var(--border);
        }
        .profile-initial {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: var(--primary);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 14px;
          font-weight: 700;
        }
        .profile-info {
          display: flex;
          flex-direction: column;
          gap: 0;
          overflow: hidden;
          flex: 1;
        }
        .profile-name {
          font-size: 14px;
          font-weight: 700;
          color: var(--text-main);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .expand-chevron {
          font-size: 10px;
          color: var(--text-muted);
          opacity: 0.5;
          transition: all 0.3s;
        }
        .expanded .expand-chevron {
          opacity: 0.8;
          transform: rotate(180deg);
        }
        .profile-actions {
          width: 100%;
          animation: slideDown 0.3s ease-out;
        }
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .profile-logout {
          width: 100%;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 600;
          color: var(--text-muted);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.2s;
        }
        .profile-logout:hover {
          background: var(--bg-hover);
          color: var(--danger);
          border-color: var(--danger);
        }
      `}</style>
    </aside>
    </>
  );
}
