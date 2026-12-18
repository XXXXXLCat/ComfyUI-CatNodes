/* Agent bridge (canvas page side): long-polls /api/infcanvas/agent/poll and
   executes local canvas commands on behalf of the external MCP server
   (tools/mcp/canvas_mcp.py). No UI, no timers of its own beyond one held
   request; nothing touches the canvas unless an agent queues a command.

   Commands: ping / state / run / cancel / save_active / open / refresh. */
(() => {
  const NS = (window.InfCanvas = window.InfCanvas || {});
  if (NS.agentBridge) return;

  const CLIENT_ID = "tab_" + Math.random().toString(36).slice(2, 10);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const activeDoc = () => NS.api?.activeDoc?.() || null;
  const allNodes = () => NS.flow?.nodesOf?.() || [];

  const post = async (path, body) => {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json().catch(() => ({}));
  };

  const fileRef = (a) => {
    if (!a || typeof a !== "object") return null;
    const out = {};
    for (const key of ["kind", "name", "filename", "subfolder", "type", "url"]) {
      if (a[key] !== undefined && a[key] !== null && a[key] !== "") out[key] = a[key];
    }
    if (a.text) out.text = String(a.text).slice(0, 4000);
    return Object.keys(out).length ? out : null;
  };

  const snap = (ids) => {
    const wanted = Array.isArray(ids) && ids.length ? new Set(ids.map(String)) : null;
    return allNodes().filter((node) => !wanted || wanted.has(node.id)).map((node) => {
      const d = node.data || {};
      return {
        id: node.id,
        title: d.title || "",
        role: d.role || "",
        kind: d.kind || "",
        status: d.status || "idle",
        error: d.error || "",
        genPromptId: d.genPromptId || "",
        genPhase: d.genPhase || "",
        progress: typeof d.genProgress === "number" ? d.genProgress : null,
        asset: fileRef(d.asset),
        result: fileRef(d.result),
        resultNodes: Array.isArray(d.resultNodes) ? d.resultNodes.slice() : [],
      };
    });
  };

  const handlers = {
    ping() {
      const doc = activeDoc();
      return {
        ok: true,
        ready: !!NS.flow,
        canvasActive: !!NS.api?.isActive?.(),
        canvas: doc?.name || "",
        saved: !!doc?.saved,
        dirty: !!doc?.dirty,
        nodeCount: allNodes().length,
      };
    },

    state(payload) {
      return { ok: true, canvas: activeDoc()?.name || "", nodes: snap(payload?.nodeIds) };
    },

    async run(payload) {
      const ids = Array.isArray(payload?.nodeIds) ? payload.nodeIds.map(String) : [];
      if (!ids.length) return { ok: false, error: "nodeIds is required" };
      if (!NS.generate?.run) return { ok: false, error: "canvas generator is not ready" };
      const nodes = allNodes();
      const started = [];
      const skipped = [];
      for (const id of ids) {
        const node = nodes.find((entry) => entry.id === id);
        if (!node) { skipped.push({ id, reason: "node not found in the open canvas" }); continue; }
        if (node.data?.status === "running") { skipped.push({ id, reason: "already running" }); continue; }
        try {
          /* run() is async and may await prompt compilation before flipping
             status to "running"; fire-and-poll, the caller reads state next. */
          Promise.resolve(NS.generate.run(id)).catch(() => {});
          started.push(id);
        } catch (error) {
          skipped.push({ id, reason: String(error?.message || error) });
        }
      }
      /* Give the async run() a beat so queued nodes turn "running" (or bail
         early on validation) before the agent starts polling state. */
      if (started.length) await sleep(700);
      const states = snap(started);
      const live = (entry) => entry.status !== "idle" || !!entry.genPromptId || !!entry.error || !!entry.result;
      const active = states.filter(live).map((entry) => entry.id);
      const notStarted = states.filter((entry) => !live(entry)).map((entry) => entry.id);
      return { ok: true, started, active, notStarted, skipped, states };
    },

    async cancel(payload) {
      const ids = Array.isArray(payload?.nodeIds) ? payload.nodeIds.map(String) : [];
      if (!NS.generate?.cancel) return { ok: false, error: "canvas generator is not ready" };
      for (const id of ids) await NS.generate.cancel(id);
      return { ok: true, cancelled: ids };
    },

    async save_active(payload) {
      const doc = activeDoc();
      if (!doc) return { ok: false, error: "no active canvas doc" };
      if (payload?.name && doc.name !== payload.name) {
        return { ok: false, error: "active canvas has a different name", canvas: doc.name };
      }
      if (!doc.saved) {
        return { ok: false, error: "active canvas has never been saved; save it in the UI first", canvas: doc.name };
      }
      const saved = await NS.api.saveActive(false, doc, true);
      return { ok: !!saved, canvas: doc.name };
    },

    async open(payload) {
      const name = String(payload?.name || "").trim();
      if (!name) return { ok: false, error: "name is required" };
      await NS.api.openByName(name);
      const doc = activeDoc();
      if (payload?.enter && !NS.api.isActive()) NS.api.enter();
      return { ok: !!doc, canvas: doc?.name || "", nodes: allNodes().length,
               active: !!NS.api?.isActive?.() };
    },

    /* Refresh the open doc from disk after an external canvas mutation —
       only when the page is already showing that same canvas. */
    async refresh(payload) {
      const name = String(payload?.name || "").trim();
      const doc = activeDoc();
      if (!name || !doc || doc.name !== name) {
        return { ok: true, reloaded: false, canvas: doc?.name || "" };
      }
      await NS.api.openByName(name);
      return { ok: true, reloaded: true, canvas: name };
    },
  };

  async function loop() {
    for (;;) {
      try {
        if (!NS.api || !NS.flow) { await sleep(1000); continue; }
        const doc = activeDoc();
        const job = await post("/api/infcanvas/agent/poll", {
          client_id: CLIENT_ID,
          ready: true,
          active: !!NS.api.isActive?.(),
          canvas: doc?.name || "",
          nodes: allNodes().length,
        });
        if (!job || !job.id) { await sleep(200); continue; }
        let out;
        try {
          const handler = handlers[job.command];
          if (typeof handler !== "function") throw new Error("unknown command: " + job.command);
          out = await handler(job.payload || {});
        } catch (error) {
          out = { ok: false, error: String(error?.message || error) };
        }
        const ok = out?.ok !== false;
        await post("/api/infcanvas/agent/result", {
          id: job.id,
          ok,
          result: out,
          error: ok ? "" : String(out?.error || ""),
        }).catch(() => {});
      } catch (error) {
        await sleep(1500);
      }
    }
  }

  NS.agentBridge = { clientId: CLIENT_ID, handlers };
  loop();
})();
