/* Agent bridge (canvas page side): long-polls /api/infcanvas/agent/poll and
   executes local canvas commands on behalf of the external MCP server
   (tools/mcp/canvas_mcp.py). No UI, no timers of its own beyond one held
   request; nothing touches the canvas unless an agent queues a command.

   Commands: ping / state / run / cancel / save_active / open / refresh /
   apply_doc / enhance. `apply_doc` incrementally applies a freshly saved canvas
   document to the live flow (so an agent's edits appear step by step instead
   of a full page reload); `enhance` runs the canvas prompt enhancer. */
(() => {
  const NS = (window.InfCanvas = window.InfCanvas || {});
  if (NS.agentBridge) return;

  const CLIENT_ID = "tab_" + Math.random().toString(36).slice(2, 10);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const activeDoc = () => NS.api?.activeDoc?.() || null;
  const allNodes = () => NS.flow?.nodesOf?.() || [];
  /* Structural compare for incremental apply: the disk doc is a JSON snapshot
     of the same live data, so JSON equality is sufficient and avoids chasing
     runtime-only object identities. */
  const same = (a, b) => { try { return JSON.stringify(a) === JSON.stringify(b); } catch (_) { return a === b; } };
  /* Generation/runtime state lives in node.data too. A disk doc is only the
     document snapshot, so incremental apply must never overwrite these keys —
     otherwise an agent edit would wipe a live progress/result. */
  const LIVE_DATA_KEYS = new Set([
    "status", "error", "genPromptId", "genPhase", "genProgress", "progress",
    "result", "resultNodes", "resultHistory", "historyIndex", "busy", "preview", "thumbs",
  ]);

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
        genPhaseText: d.genPhaseText || "",
        progress: typeof d.genProgress === "number" ? d.genProgress : null,
        /* Sampling granularity: genProgress = value/max for the currently
           sampling node; genStep/genSteps are the raw counters written by the
           WS progress event. Expose all three so an agent can tell a real
           stalled job (unchanged step) from a queued one (genPhase=queued). */
        genStep: typeof d.genStep === "number" ? d.genStep : null,
        genSteps: typeof d.genSteps === "number" ? d.genSteps : null,
        genTotalProgress: typeof d.genTotalProgress === "number" ? d.genTotalProgress : null,
        genCurrentNodeName: d.genCurrentNodeName || "",
        genEtaText: d.genEtaText || "",
        asset: fileRef(d.asset),
        result: fileRef(d.result),
        resultNodes: Array.isArray(d.resultNodes) ? d.resultNodes.slice() : [],
        /* Generation history: count + currently selected frame so an agent can
           verify a rerun landed and which thumbnail the canvas is showing.
           -1 means the live/latest result (no historical frame selected). */
        resultHistoryCount: Array.isArray(d.resultHistory) ? d.resultHistory.length : 0,
        historyIndex: typeof d.historyIndex === "number" ? d.historyIndex : -1,
        /* Studio params: let an agent verify what it wrote without reading
           disk or scraping the UI. prompt is exposed as length only so large
           captions don't bloat every state poll. */
        studio: {
          studio: !!d.studio,
          studioKind: d.studioKind || "",
          studioModel: d.studioModel ?? "",
          studioSize: d.studioSize ?? "",
          studioRatio: d.studioRatio ?? "",
          studioSeconds: d.studioSeconds ?? "",
          studioRefImageSize: d.studioRefImageSize ?? "",
          promptLength: String(d.prompt ?? "").length,
          refCount: Array.isArray(d.studioRefs) ? d.studioRefs.length : 0,
        },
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
      const doc = activeDoc();
      return { ok: true, canvas: doc?.name || "", saved: !!doc?.saved, dirty: !!doc?.dirty,
               nodes: snap(payload?.nodeIds) };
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

    /* Force-reload from disk after an external canvas mutation. Unlike the
       old openByName fast path (a no-op when the doc was already open), this
       ALWAYS re-reads and re-hydrates the live document, so an agent's disk
       write is visible even when the same canvas is already showing. Unsaved
       edits are stashed in the draft first (see forceReloadByName). */
    async refresh(payload) {
      const name = String(payload?.name || "").trim() || activeDoc()?.name || "";
      if (!name) return { ok: false, reloaded: false, error: "no canvas to refresh" };
      const ok = await NS.api.forceReloadByName?.(name);
      return { ok: !!ok, reloaded: !!ok, canvas: name };
    },

    /* Incrementally apply a freshly-saved document to the live flow so the
       agent's edits appear step by step (add node, connect, change param,
       write prompt) instead of a full page reload. The MCP side has already
       written the doc to disk; here we only mirror it into the open canvas.
       Only document fields are touched — runtime generation state in
       node.data (status/progress/result) is preserved. */
    async apply_doc(payload) {
      const name = String(payload?.name || "").trim();
      const doc = payload?.doc;
      const active = activeDoc();
      if (!name || !active || active.name !== name) {
        return { ok: false, error: "active canvas has a different name", canvas: active?.name || "" };
      }
      if (!doc || !Array.isArray(doc.nodes)) return { ok: false, error: "doc.nodes is required" };
      const flow = NS.flow;
      if (!flow?.state || !flow?.nodesOf) return { ok: false, error: "canvas flow is not ready" };
      const tick = Math.max(0, Math.min(600, Number(payload?.tick ?? 90) || 0));
      const steps = [];

      const cur = flow.snapshot();
      const curNodes = new Map((cur.nodes || []).map((n) => [String(n.id), n]));
      const newNodes = new Map(doc.nodes.map((n) => [String(n.id), n]));

      // 1) remove nodes no longer in the doc (also drops their edges)
      const gone = [...curNodes.keys()].filter((id) => !newNodes.has(id));
      if (gone.length) { flow.removeNodes(gone); steps.push("removed " + gone.length + " node(s)"); await sleep(tick); }

      // 2) remove edges no longer in the doc
      const curEdges = new Map((cur.edges || []).map((e) => [String(e.id), e]));
      const newEdges = new Map((doc.edges || []).map((e) => [String(e.id), e]));
      const goneEdges = [...curEdges.keys()].filter((id) => !newEdges.has(id));
      if (goneEdges.length) { flow.removeEdges(goneEdges); steps.push("removed " + goneEdges.length + " edge(s)"); await sleep(tick); }

      // 3) add new nodes, refresh changed document fields on existing ones
      for (const node of doc.nodes) {
        const id = String(node.id);
        const old = curNodes.get(id);
        if (!old) {
          flow.addNode(node);
          steps.push("added node " + id);
          await sleep(tick);
          continue;
        }
        const patch = {};
        const nextData = node.data || {};
        // changed / added document fields
        for (const [key, value] of Object.entries(nextData)) {
          if (LIVE_DATA_KEYS.has(key)) continue;
          if (!same(old.data?.[key], value)) patch[key] = value;
        }
        // removed fields: the saved doc is authoritative, so a key that no
        // longer exists there is cleared live (undefined is dropped by JSON
        // serialization on the next save). Runtime keys are never removed.
        for (const key of Object.keys(old.data || {})) {
          if (LIVE_DATA_KEYS.has(key)) continue;
          if (!(key in nextData)) patch[key] = undefined;
        }
        const patchKeys = Object.keys(patch);
        if (patchKeys.length) {
          flow.updateNodeData(id, patch);
          // One step per field so an agent can see exactly what changed.
          for (const key of patchKeys) {
            steps.push(patch[key] === undefined
              ? "cleared " + id + "." + key
              : "set " + id + "." + key + " = " + JSON.stringify(patch[key]).slice(0, 80));
          }
        }
        const pos = node.position || {};
        const oldPos = old.position || {};
        if (!same(oldPos, pos) && (pos.x !== undefined || pos.y !== undefined)) {
          flow.setNodePosition(id, { x: Number(pos.x) || 0, y: Number(pos.y) || 0 });
          steps.push("moved " + id);
        }
        await sleep(tick);
      }

      // 4) add new edges
      for (const edge of (doc.edges || [])) {
        const id = String(edge.id);
        if (!curEdges.has(id)) { flow.addEdge(edge); steps.push("connected " + id); await sleep(tick); }
      }

      // 5) groups (whole replace — low frequency, no per-item animation needed)
      const groups = Array.isArray(doc.groups) ? doc.groups : [];
      if (!same(cur.groups, groups)) {
        flow.state.groups.value = groups;
        steps.push("updated groups");
        await sleep(tick);
      }

      // 6) viewport
      if (doc.viewport && !same(cur.viewport, doc.viewport)) {
        flow.setViewport(doc.viewport);
        steps.push("moved viewport");
      }

      return { ok: true, applied: true, canvas: name, steps,
               nodes: newNodes.size, edges: newEdges.size };
    },

    /* Run the canvas prompt enhancer on the open canvas. Two ways in:
       - node_id only: read prompt/seed from that node and compute the target
         via its registered builder — exactly what the Enhance button does.
       - explicit prompt (+ optional target): legacy direct path.
       write:false returns the text WITHOUT touching the node (dry run).
       This keeps "write prompt -> enhance -> generate" fully visible. */
    async enhance(payload) {
      if (!NS.studio?.enhance) return { ok: false, error: "prompt enhancer is not ready" };
      const nodeId = payload?.node_id != null ? String(payload.node_id) : "";
      const node = nodeId ? allNodes().find((n) => String(n.id) === nodeId) : null;
      if (nodeId && !node) return { ok: false, error: "node not found in the open canvas" };

      let prompt = payload?.prompt != null ? String(payload.prompt) : "";
      let seed = payload?.seed != null ? Number(payload.seed) : 0;
      let target = payload?.target && typeof payload.target === "object" ? payload.target : null;
      let targetSource = "caller";
      if (node && !payload?.target) {
        // node_id path: mirror the button — prompt/seed from node data,
        // target from the node's registered builder (same Vue computed).
        if (!payload?.prompt) prompt = String(node.data?.prompt ?? "");
        if (payload?.seed == null && node.data?.studioSeed != null) {
          seed = Number(String(node.data.studioSeed).replace(/\D/g, "")) || 0;
        }
        const built = await NS.studio.targetFor?.(nodeId);
        if (built && built.ok === false) return { ok: false, error: built.error };
        target = built?.target ?? null;
        targetSource = "node";
      }
      if (!prompt.trim()) {
        return { ok: false, error: "prompt is empty — set the node prompt or pass prompt explicitly" };
      }
      try {
        const text = await NS.studio.enhance(prompt, seed || 0, target);
        const out = { ok: true, text: String(text ?? ""), written: false, target, targetSource };
        const write = payload?.write !== false;
        const field = String(payload?.field || "prompt");
        if (write && node && field && out.text) {
          NS.flow.updateNodeData(nodeId, { [field]: out.text });
          out.written = true;
        }
        return out;
      } catch (error) {
        return { ok: false, error: String(error?.message || error) };
      }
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
          /* Identity + capabilities let the server dispatch to the right tab:
             a stale page running an older script won't report the new commands,
             so it never swallows them and returns unknown_command instead. */
          user: (() => { try { return localStorage.getItem("Comfy.userId") || ""; } catch (_) { return ""; } })(),
          commands: Object.keys(handlers),
        });
        if (!job || !job.id) { await sleep(200); continue; }
        let out;
        const handler = handlers[job.command];
        if (typeof handler !== "function") {
          /* Tell the server to re-queue for a capable page, not to surface a
             misleading failure to the agent. */
          out = { ok: false, error: "unknown command: " + job.command, unknown_command: true };
        } else {
          try {
            out = await handler(job.payload || {});
          } catch (error) {
            out = { ok: false, error: String(error?.message || error) };
          }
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
