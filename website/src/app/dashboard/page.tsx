"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/AuthContext";
import { getData, setData, isExtensionAvailable, detectExtension } from "../../lib/extensionBridge";
import Sidebar from "../../components/dashboard/Sidebar";
import BlockSites from "../../components/dashboard/BlockSites";
import UsageLimit from "../../components/dashboard/UsageLimit";
import Insights from "../../components/dashboard/Insights";
import FocusMode from "../../components/dashboard/FocusMode";
import Settings from "../../components/dashboard/Settings";
import DashboardPrivacy from "../../components/dashboard/DashboardPrivacy";
import AddBlockModal from "../../components/dashboard/AddBlockModal";
import ThemeToggle from "../../components/dashboard/ThemeToggle";
import PasswordProtection from "../../components/dashboard/PasswordProtection";
import CustomBlockPage from "../../components/dashboard/CustomBlockPage";
import { doc, getDoc, onSnapshot, DocumentSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { FocusData, useFocusData } from "../../lib/FocusDataContext";
import "./dashboard.css";

export default function DashboardPage() {
  const { user, loading, signOutUser } = useAuth();
  const router = useRouter();
  const { data: focusData, updateData, loading: dataLoading } = useFocusData();

  const [activeView, setActiveView] = useState("view-block-sites");
  const [userPlan, setUserPlan] = useState<string>("free");
  const [planLoading, setPlanLoading] = useState(true);
  const [extensionConnected, setExtensionConnected] = useState(true);

  // Feature Flags
  const [featureFlags, setFeatureFlags] = useState({
    usageLimit: true,
    insights: true,
    focusMode: true,
    blockSites: true,
    passwordProtection: true,
    settings: true,
    aboutBlocking: true,
    blockingToggle: true,
    upgradeCard: true,
    profileSection: true,
    ext_blockSites: true,
    ext_focusMode: true,
    ext_insights: true,
  });

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"block" | "usage">("block");

  // Refresh key to force re-render of child components after modal saves
  const [refreshKey, setRefreshKey] = useState(0);
  const [showProfileDetails, setShowProfileDetails] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Auth gate
  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const loadInitialState = useCallback(async () => {
    if (!user) return;
    
    if (!isExtensionAvailable()) {
      setExtensionConnected(false);
    }
    
    try {
      setPlanLoading(true);
      // 2. Load user plan from Firestore
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        setUserPlan(userDoc.data().plan || "free");
      }
      
      const detected = await detectExtension(600);
      setExtensionConnected(detected);
    } catch (e) {
      console.error("Initialization failed", e);
    } finally {
      setPlanLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    // Listen for features from Firestore (Real-time)
    const unsubFeatures = onSnapshot(doc(db, "system", "features"), (docSnap: DocumentSnapshot) => {
      if (docSnap.exists()) {
        const featData = docSnap.data() as any;
        setFeatureFlags(featData);
        
        // Push visibility flags to extension immediately
        if (isExtensionAvailable()) {
          setData({ 
            ext_blockSites: featData.ext_blockSites ?? true,
            ext_focusMode: featData.ext_focusMode ?? true,
            ext_insights: featData.ext_insights ?? true
          }).catch(e => console.error("Failed to push extension flags", e));
        }
      }
    });

    return () => unsubFeatures();
  }, [user]);

  useEffect(() => {
    if (user) loadInitialState();
  }, [loadInitialState, user]);

  // Handle URL query parameters for view and reset mode
  useEffect(() => {
    const url = new URL(window.location.href);
    const viewParam = url.searchParams.get('view');
    const modeParam = url.searchParams.get('mode');
    const triggerReset = url.searchParams.get('trigger-reset');

    const savedView = localStorage.getItem("dashboard_active_view");

    if (viewParam) {
      setActiveView(viewParam);
    } else if (modeParam === 'reset-focus-password' || triggerReset === 'true') {
      setActiveView('view-password');
    } else if (savedView) {
      setActiveView(savedView);
    }
  }, []);

  // Persist active view to localStorage and URL
  useEffect(() => {
    if (activeView) {
      localStorage.setItem("dashboard_active_view", activeView);
      const url = new URL(window.location.href);
      if (url.searchParams.get('view') !== activeView) {
        url.searchParams.set('view', activeView);
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [activeView]);

  const handleBlockingToggle = (enabled: boolean) => {
    updateData({ isBlockingEnabled: enabled });
  };

  const openBlockModal = () => { setModalMode("block"); setIsModalOpen(true); };
  const openUsageModal = () => { setModalMode("usage"); setIsModalOpen(true); };
  const handleModalDone = () => { setIsModalOpen(false); setRefreshKey((k) => k + 1); };

  const isUnlimited = userPlan?.toLowerCase() === "unlimited" || userPlan?.toLowerCase() === "premium";

  const renderActiveView = () => {
    switch (activeView) {
      case "view-block-sites":
        return (
          <BlockSites 
            key={`block-${refreshKey}`} 
            isAdminUnlocked={isUnlimited} 
            showUpgrade={featureFlags.upgradeCard}
            onOpenModal={openBlockModal} 
          />
        );
      case "view-usage-limit":
        return (
          <UsageLimit 
            key={`usage-${refreshKey}`} 
            isAdminUnlocked={isUnlimited}
            showUpgrade={featureFlags.upgradeCard}
            onOpenModal={openUsageModal} 
          />
        );
      case "view-insights":
        return <Insights key={`insights-${refreshKey}`} isAdminUnlocked={isUnlimited} />;
      case "view-focus-mode":
        return <FocusMode />;
      case "view-settings":
        return <Settings />;
      case "view-privacy":
        return <DashboardPrivacy />;
      case "view-password":
        return <PasswordProtection isAdminUnlocked={isUnlimited} />;
      case "view-custom-page":
        return <CustomBlockPage isAdminUnlocked={isUnlimited} />;
      default:
        return null;
    }
  };

  // Loading state
  if (loading || !user || dataLoading || planLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "var(--bg-main)" }}>
        <div style={{ width: "32px", height: "32px", border: "4px solid #e2e8f0", borderTopColor: "#4f46e5", borderRadius: "50%", animation: "spin 0.8s linear infinite" }}></div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const userInitial = user.displayName ? user.displayName.charAt(0).toUpperCase() : "U";
  const userPhoto = user.photoBase64 || user.photoURL;

  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap" rel="stylesheet" />
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />

      <div className="dashboard-shell" style={{ display: "flex", flexDirection: "row", height: "100dvh", width: "100%", overflow: "hidden" }}>
        <Sidebar
          activeView={activeView}
          onNavigate={setActiveView}
          isAdminUnlocked={isUnlimited}
          isBlockingEnabled={focusData.isBlockingEnabled}
          onBlockingToggle={handleBlockingToggle}
          isOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          featureFlags={featureFlags}
          user={user}
          userInitial={userInitial}
          signOutUser={signOutUser}
        />

        <div className="main-wrapper">
        <header className="header">
          <button
            className="mobile-menu-btn"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open menu"
          >
            <i className="fas fa-bars"></i>
          </button>
          {!extensionConnected && (
            <div className="ext-warning-banner" style={{ marginRight: "auto", display: "flex", alignItems: "center", gap: "8px", color: "var(--danger)", fontSize: "13px", fontWeight: 600 }}>
              <i className="fas fa-exclamation-triangle"></i> <span>Extension not detected — install FocusShield to sync data</span>
            </div>
          )}
          
          {(!isUnlimited && featureFlags.upgradeCard) && (
            <button className="btn-premium premium-element" style={{ width: "auto" }}>Go Unlimited</button>
          )}

          <div className="desktop-theme-toggle">
            <ThemeToggle />
          </div>

          {/* User info + Sign Out */}
          <div style={{ position: "relative" }}>
            {featureFlags.profileSection && (
              <div 
                style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", padding: "6px 12px", borderRadius: "30px", background: showProfileDetails ? "var(--bg-hover)" : "transparent", transition: "all 0.2s" }}
                onClick={() => setShowProfileDetails(!showProfileDetails)}
              >
                {userPhoto ? (
                  <img
                    src={userPhoto}
                    alt={user.displayName || "User"}
                    style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover", border: "2px solid var(--border)" }}
                  />
                ) : (
                  <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "14px", fontWeight: 700 }}>
                    {userInitial}
                  </div>
                )}
                <div className="profile-name-col" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
                    {user.displayName || "User"}
                    <i className={`fas fa-chevron-${showProfileDetails ? 'up' : 'down'}`} style={{ fontSize: "10px", color: "var(--text-muted)" }}></i>
                  </span>
                </div>
              </div>
            )}

            {showProfileDetails && (
              <div style={{ position: "absolute", top: "100%", right: 0, marginTop: "8px", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "12px", boxShadow: "0 10px 25px rgba(0,0,0,0.15)", padding: "16px", minWidth: "220px", zIndex: 100, display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>{user.displayName || "User"}</span>
                <span style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "10px", wordBreak: "break-all" }}>{user.email}</span>
                <div className="mobile-theme-in-dropdown">
                  <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-main)" }}>Theme</span>
                  <ThemeToggle />
                </div>
                <div style={{ height: "1px", background: "var(--border)", marginBottom: "8px" }}></div>
                <button
                  onClick={signOutUser}
                  className="btn btn-outline"
                  style={{ width: "100%", justifyContent: "center", padding: "8px", fontSize: "13px", fontWeight: 600, color: "var(--danger)", borderColor: "rgba(239, 68, 68, 0.2)", background: "rgba(239, 68, 68, 0.05)" }}
                >
                  <i className="fas fa-sign-out-alt"></i> Sign Out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="content-area">
          {renderActiveView()}
        </main>
      </div>
      </div>

      <AddBlockModal
        isOpen={isModalOpen}
        mode={modalMode}
        isAdminUnlocked={isUnlimited}
        onClose={() => setIsModalOpen(false)}
        onDone={handleModalDone}
      />
    </>
  );
}
