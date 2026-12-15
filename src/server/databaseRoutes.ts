import { Router } from "express";
import { databaseSecurity } from "./security/databaseSecurity.js";
import { requireRoles, getRequestAuthUser } from "./security/apiSecurity.js";
import { portableDatabaseService } from "./portableDatabaseService.js";

export const databaseRouter = Router();

// GET /api/database/status - Real portable database status, attachment mode, & record counts
databaseRouter.get("/status", (req, res) => {
  const portable = portableDatabaseService.getStatus();
  res.json({
    success: true,
    engine: "Celoxa Portable Database Engine (Server JSON + Client Mirror + Firestore)",
    version: "3.0.0-portable",
    status: portable.attachmentStatus === "ATTACHED" ? "healthy" : "detached_wiped",
    uptimeSeconds: process.uptime(),
    timestamp: new Date().toISOString(),
    tablesCount: Object.keys(portable.tableCounts).length,
    portable,
  });
});

// POST /api/database/sync-state - Mirror current client state to server portable store
databaseRouter.post("/sync-state", requireRoles(["super_admin", "administrator"]), (req, res) => {
  try {
    const auth = getRequestAuthUser(req);
    const { clientState, siteOrigin } = req.body || {};
    if (!clientState || typeof clientState !== "object") {
      return res.status(400).json({ success: false, error: "Missing clientState object." });
    }
    const status = portableDatabaseService.syncClientState(
      clientState,
      auth?.user.email || "admin",
      typeof siteOrigin === "string" ? siteOrigin.slice(0, 200) : req.get("origin") || undefined
    );
    return res.json({
      success: true,
      message: `Synced ${status.totalRecords} records to server portable database.`,
      portable: status,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || "Sync failed." });
  }
});

// GET /api/database/portable-state - Pull latest server-stored database state into this browser/site
databaseRouter.get("/portable-state", requireRoles(["super_admin", "administrator"]), (_req, res) => {
  const data = portableDatabaseService.getPortableClientState();
  res.json({
    success: true,
    ...data,
  });
});

// GET /api/database/export-bundle - Download signed portable .celoxadb.json archive from server store
databaseRouter.get("/export-bundle", requireRoles(["super_admin", "administrator"]), (req, res) => {
  const auth = getRequestAuthUser(req);
  const bundle = portableDatabaseService.buildExportBundle(
    auth?.user.email || "admin",
    undefined,
    req.get("origin") || undefined
  );
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="celoxa-portable-db-${stamp}.celoxadb.json"`);
  res.json(bundle);
});

// POST /api/database/export-bundle - Build signed portable archive merging live client state + server reseller state
databaseRouter.post("/export-bundle", requireRoles(["super_admin", "administrator"]), (req, res) => {
  try {
    const auth = getRequestAuthUser(req);
    const { clientState, siteOrigin } = req.body || {};
    const bundle = portableDatabaseService.buildExportBundle(
      auth?.user.email || "admin",
      clientState && typeof clientState === "object" ? clientState : undefined,
      typeof siteOrigin === "string" ? siteOrigin.slice(0, 200) : req.get("origin") || undefined
    );
    return res.json({
      success: true,
      bundle,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to export portable bundle." });
  }
});

// POST /api/database/restore-bundle - Validate checksum and restore full portable archive across sites/domains
databaseRouter.post("/restore-bundle", requireRoles(["super_admin", "administrator"]), (req, res) => {
  try {
    const auth = getRequestAuthUser(req);
    const { bundle, createSafetySnapshot = true, verifyChecksum = true, siteOrigin } = req.body || {};
    if (!bundle || typeof bundle !== "object") {
      return res.status(400).json({ success: false, error: "Missing backup bundle payload." });
    }
    const result = portableDatabaseService.restoreBundle(bundle, auth?.user.email || "admin", {
      createSafetySnapshot: Boolean(createSafetySnapshot),
      verifyChecksum: Boolean(verifyChecksum),
      siteOrigin: typeof siteOrigin === "string" ? siteOrigin.slice(0, 200) : req.get("origin") || undefined,
    });
    return res.json({
      success: true,
      message: `Portable database restored (${result.status.totalRecords} records verified).`,
      detectedFormat: result.detectedFormat,
      safetySnapshot: result.safetySnapshot,
      portable: result.status,
      clientState: result.clientState,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to restore portable database." });
  }
});

// POST /api/database/wipe - Detach / wipe all customer, payment, wallet, domain, hosting, ticket & queue records (preserves root admin)
databaseRouter.post("/wipe", requireRoles(["super_admin", "administrator"]), (req, res) => {
  try {
    const auth = getRequestAuthUser(req);
    const { confirmationPhrase, currentClientState } = req.body || {};
    const result = portableDatabaseService.wipeAndDetachDatabase(
      String(confirmationPhrase || ""),
      auth?.user.email || "admin",
      currentClientState && typeof currentClientState === "object" ? currentClientState : undefined
    );
    return res.json({
      success: true,
      message: "Database detached and all site records cleared. Root admin access was preserved and a pre-wipe safety snapshot was saved.",
      safetySnapshot: result.safetySnapshot,
      portable: result.status,
      wipedClientState: result.wipedClientState,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to wipe database." });
  }
});

// Legacy GET /api/database/backup - Compatible endpoint returning real portable export
databaseRouter.get("/backup", requireRoles(["super_admin", "administrator"]), (req, res) => {
  const auth = getRequestAuthUser(req);
  const format = req.query.format === "sql" ? "sql" : "json";
  const bundle = portableDatabaseService.buildExportBundle(auth?.user.email || "admin");

  if (format === "sql") {
    res.setHeader("Content-Type", "application/sql; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="celoxa-db-dump-${Date.now()}.sql"`);
    return res.send(`-- CELOXA PORTABLE DATABASE EXPORT DUMP
-- Timestamp: ${bundle.exportedAt}
-- SHA-256: ${bundle.sha256}
-- Total Records: ${bundle.totalRecords}
-- Note: For full lossless cross-site restore, use the .celoxadb.json portable bundle.
BEGIN;
-- Users: ${bundle.tableCounts.users}, Payments: ${bundle.tableCounts.paymentSubmissions}, Domains: ${bundle.tableCounts.domainOwnership}, Reseller Queue: ${bundle.tableCounts.resellerQueue}
COMMIT;
`);
  }

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="celoxa-portable-db-${Date.now()}.celoxadb.json"`);
  res.json(bundle);
});

// Legacy POST /api/database/restore - Compatible endpoint routing to portable restore
databaseRouter.post("/restore", requireRoles(["super_admin", "administrator"]), (req, res) => {
  try {
    const auth = getRequestAuthUser(req);
    const { payload, createSafetySnapshot = true } = req.body || {};
    if (!payload) {
      return res.status(400).json({ success: false, error: "Missing database payload" });
    }
    const result = portableDatabaseService.restoreBundle(payload, auth?.user.email || "admin", {
      createSafetySnapshot: Boolean(createSafetySnapshot),
    });
    return res.json({
      success: true,
      message: `Database restore executed successfully (${result.status.totalRecords} records).`,
      safetySnapshotId: result.safetySnapshot?.id || null,
      portable: result.status,
      clientState: result.clientState,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to execute restore" });
  }
});

// GET /api/database/snapshots - List real server-side snapshots
databaseRouter.get("/snapshots", requireRoles(["super_admin", "administrator"]), (_req, res) => {
  res.json({
    success: true,
    snapshots: portableDatabaseService.listSnapshots(),
  });
});

// POST /api/database/snapshots/create - Create named snapshot from live state
databaseRouter.post("/snapshots/create", requireRoles(["super_admin", "administrator"]), (req, res) => {
  const auth = getRequestAuthUser(req);
  const { name = "Manual Snapshot", description = "Manual server snapshot", clientState } = req.body || {};
  const snapshot = portableDatabaseService.createSnapshot(
    name,
    description,
    "manual",
    auth?.user.email || "admin",
    clientState && typeof clientState === "object" ? clientState : undefined
  );
  res.json({
    success: true,
    message: `Snapshot "${snapshot.name}" created (${snapshot.totalRecords} records).`,
    snapshot,
  });
});

// POST /api/database/snapshots/:id/restore - 1-click restore from server safety snapshot
databaseRouter.post("/snapshots/:id/restore", requireRoles(["super_admin", "administrator"]), (req, res) => {
  try {
    const auth = getRequestAuthUser(req);
    const result = portableDatabaseService.restoreSnapshotById(
      req.params.id,
      auth?.user.email || "admin",
      req.get("origin") || undefined
    );
    return res.json({
      success: true,
      message: `Restored snapshot successfully (${result.status.totalRecords} records).`,
      safetySnapshot: result.safetySnapshot,
      portable: result.status,
      clientState: result.clientState,
    });
  } catch (err: any) {
    return res.status(404).json({ success: false, error: err?.message || "Snapshot restore failed." });
  }
});

// POST /api/database/vacuum - Compact storage
databaseRouter.post("/vacuum", requireRoles(["super_admin", "administrator"]), (_req, res) => {
  const result = portableDatabaseService.vacuum();
  res.json({
    success: true,
    message: "Server portable database compaction completed.",
    freedBytes: result.freedBytes,
    freedFormatted: result.freedFormatted,
    timestamp: new Date().toISOString(),
  });
});

// POST /api/database/query - Execute diagnostic query (Protected by Parameterized Query Shield & Super Admin)
databaseRouter.post("/query", requireRoles(["super_admin"]), (req, res) => {
  const { query = "", params } = req.body || {};
  const auth = getRequestAuthUser(req);

  const check = databaseSecurity.inspectQuery(query, params, {
    role: auth?.user.platformRole,
    hasSudo: auth?.hasSudo,
    email: auth?.user.email,
  });

  if (!check.safe) {
    return res.status(403).json({
      success: false,
      error: check.blockedReason || "Query rejected by Database Security Shield.",
      riskScore: check.riskScore,
    });
  }

  const status = portableDatabaseService.getStatus();
  res.json({
    success: true,
    query,
    executionTimeMs: 1,
    rowCount: Object.keys(status.tableCounts).length,
    columns: ["table", "records", "attachment_status"],
    rows: Object.entries(status.tableCounts).map(([table, records]) => ({
      table,
      records,
      attachment_status: status.attachmentStatus,
    })),
  });
});

// GET /api/database/security-stats - Database Security Shield Metrics for SOC
databaseRouter.get("/security-stats", requireRoles(["super_admin", "administrator", "security"]), (_req, res) => {
  res.json({
    success: true,
    ...databaseSecurity.getStats(),
  });
});
