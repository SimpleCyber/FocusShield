"use client";

import React, { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../lib/firebase";

interface UserSummary {
  uid: string;
  name?: string;
  displayName?: string;
  email?: string;
  plan?: string;
  lastLogin?: { seconds?: number };
}

export default function AdminOverview() {
  const [loading, setLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(0);
  const [premiumUsers, setPremiumUsers] = useState(0);
  const [totalBlockedRules, setTotalBlockedRules] = useState(0);
  const [totalBlockedAttempts, setTotalBlockedAttempts] = useState(0);
  const [recentUsers, setRecentUsers] = useState<UserSummary[]>([]);
  const [firestoreOk, setFirestoreOk] = useState(true);

  useEffect(() => {
    async function loadRealStats() {
      try {
        const snapshot = await getDocs(collection(db, "users"));
        let premCount = 0;
        let rulesCount = 0;
        let attemptsCount = 0;
        const usersList: UserSummary[] = [];

        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const plan = (d.plan || "free").toLowerCase();
          if (plan === "unlimited" || plan === "premium") {
            premCount++;
          }

          const cfg = d.config || {};
          rulesCount +=
            (Array.isArray(cfg.blockedSites) ? cfg.blockedSites.length : 0) +
            (Array.isArray(cfg.blockedCategories) ? cfg.blockedCategories.length : 0) +
            (Array.isArray(cfg.blockedKeywords) ? cfg.blockedKeywords.length : 0);

          const statsData = d.statsData || {};
          Object.values(statsData).forEach((dayStat: unknown) => {
            const s = dayStat as { blockedAttempts?: number };
            if (s && typeof s.blockedAttempts === "number") {
              attemptsCount += s.blockedAttempts;
            }
          });

          usersList.push({
            uid: docSnap.id,
            name: d.name,
            displayName: d.displayName,
            email: d.email,
            plan: d.plan || "free",
            lastLogin: d.lastLogin,
          });
        });

        usersList.sort(
          (a, b) => (b.lastLogin?.seconds || 0) - (a.lastLogin?.seconds || 0)
        );

        setTotalUsers(snapshot.size);
        setPremiumUsers(premCount);
        setTotalBlockedRules(rulesCount);
        setTotalBlockedAttempts(attemptsCount);
        setRecentUsers(usersList.slice(0, 5));
        setFirestoreOk(true);
      } catch (err) {
        console.error("Failed to load admin overview stats:", err);
        setFirestoreOk(false);
      } finally {
        setLoading(false);
      }
    }

    loadRealStats();
  }, []);

  if (loading) {
    return (
      <section className="view-section">
        <h1 className="page-title">Admin Overview</h1>
        <p className="page-desc">Loading live metrics from Firestore...</p>
      </section>
    );
  }

  const freeUsers = Math.max(0, totalUsers - premiumUsers);

  const stats = [
    {
      label: "Total Registered Users",
      value: totalUsers.toLocaleString(),
      sub: `${freeUsers} Free • ${premiumUsers} Unlimited/Premium`,
      icon: "fa-users",
    },
    {
      label: "Configured Block Rules",
      value: totalBlockedRules.toLocaleString(),
      sub: `${totalBlockedAttempts.toLocaleString()} total blocked attempts`,
      icon: "fa-shield-halved",
    },
    {
      label: "Paid / Unlimited Users",
      value: premiumUsers.toLocaleString(),
      sub:
        totalUsers > 0
          ? `${Math.round((premiumUsers / totalUsers) * 100)}% of user base`
          : "No users yet",
      icon: "fa-crown",
    },
  ];

  return (
    <section className="view-section">
      <h1 className="page-title">Admin Overview</h1>
      <p className="page-desc">
        Live metrics aggregated directly from Firestore.
      </p>

      <div className="stats-grid">
        {stats.map((stat, i) => (
          <div key={i} className="stat-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "12px",
              }}
            >
              <div>
                <div className="stat-label">{stat.label}</div>
                <div className="stat-value">{stat.value}</div>
              </div>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  background: "var(--bg-hover)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--primary)",
                  flexShrink: 0,
                }}
              >
                <i className={`fas ${stat.icon}`}></i>
              </div>
            </div>
            <div className="stat-trend" style={{ color: "var(--text-muted)" }}>
              {stat.sub}
            </div>
          </div>
        ))}
      </div>

      <div
        className="grid-2col admin-overview-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "1.5fr 1fr",
          gap: "24px",
          marginTop: "24px",
        }}
      >
        <div className="card" style={{ marginBottom: 0 }}>
          <h3 style={{ marginBottom: "20px" }}>Recent Active Users</h3>
          {recentUsers.length === 0 ? (
            <div
              style={{
                fontSize: "13px",
                color: "var(--text-muted)",
                textAlign: "center",
                padding: "20px 0",
              }}
            >
              No users found in Firestore.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {recentUsers.map((u) => (
                <div
                  key={u.uid}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    paddingBottom: "12px",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      minWidth: 0,
                    }}
                  >
                    <div className="user-avatar" style={{ flexShrink: 0 }}>
                      {(u.name || u.displayName || "U").charAt(0).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "14px",
                          fontWeight: 600,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {u.name || u.displayName || "User"}
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "var(--text-muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {u.email || u.uid}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`badge ${
                      u.plan === "unlimited" || u.plan === "premium"
                        ? "badge-active"
                        : "badge-inactive"
                    }`}
                    style={{ flexShrink: 0 }}
                  >
                    {u.plan || "free"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <h3 style={{ marginBottom: "20px" }}>Live Connection</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    background: firestoreOk ? "var(--success)" : "var(--danger)",
                  }}
                ></div>
                <span style={{ fontSize: "14px", fontWeight: 600 }}>
                  Firestore Database
                </span>
              </div>
              <span
                className={`badge ${
                  firestoreOk ? "badge-active" : "badge-inactive"
                }`}
              >
                {firestoreOk ? "Connected" : "Error"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
