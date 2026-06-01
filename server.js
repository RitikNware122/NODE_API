const express = require('express');
const app = express();
app.use(express.json());

// ── In-memory state ───────────────────────────────────────────
let state = {
    node  : 'D1',
    peer  : 'D2',
    relays: [
        { relay: 1, state: 'LOW' },
        { relay: 2, state: 'LOW' },
        { relay: 3, state: 'LOW' },
        { relay: 4, state: 'LOW' }
    ],
    commands: []
};

// ── GET /api/status ───────────────────────────────────────────
// Returns current relay states
app.get('/api/status', (req, res) => {
    res.json({
        node  : state.node,
        peer  : state.peer,
        relays: state.relays
    });
});

// ── POST /api/status ──────────────────────────────────────────
// RAK11160 updates relay states here
// Body: { "relay": 1, "state": "HIGH" }
app.post('/api/status', (req, res) => {
    const { relay, state: relState } = req.body;

    if (!relay || !relState)
        return res.status(400).json({ error: 'relay and state required' });

    // relay comes as number from RAK11160 JSON
    const r = state.relays.find(r => r.relay === Number(relay));
    if (!r)
        return res.status(400).json({ error: 'relay must be 1 to 4' });

    r.state = relState;
    console.log(`[UPDATE] R${relay} = ${relState}`);
    res.json({ success: true, relay: Number(relay), state: relState });
});

// ── POST /api/command ─────────────────────────────────────────
// Send a relay command (RAK11160 will pick it up on next poll)
// Body: { "target": "D2", "relay": 1, "state": "HIGH" }
app.post('/api/command', (req, res) => {
    const { target, relay, state: relState } = req.body;

    if (!target || !relay || !relState)
        return res.status(400).json({ error: 'target, relay and state required' });

    const cmd = { id: Date.now(), target, relay: Number(relay), state: relState };
    state.commands.push(cmd);
    console.log(`[CMD] Added:`, cmd);
    res.json({ success: true, command: cmd });
});

// ── GET /api/command ──────────────────────────────────────────
// RAK11160 polls this — returns next pending command and removes it
app.get('/api/command', (req, res) => {
    if (state.commands.length === 0)
        return res.json({ pending: false });

    const cmd = state.commands.shift();
    console.log(`[CMD] Dispatched:`, cmd);
    res.json({ pending: true, command: cmd });
});

// ── GET /api/commands ─────────────────────────────────────────
// See all pending commands in queue (non-destructive)
app.get('/api/commands', (req, res) => {
    res.json({ count: state.commands.length, commands: state.commands });
});

// ── DELETE /api/commands ──────────────────────────────────────
// Clear all pending commands
app.delete('/api/commands', (req, res) => {
    state.commands = [];
    res.json({ success: true, message: 'Queue cleared' });
});

// ── Start — listen on all interfaces so RAK11160 can reach us ──
app.listen(3000, '0.0.0.0', () => {
    console.log('====================================');
    console.log('  API running on port 3000');
    console.log('  Local  → http://localhost:3000');
    console.log('  LAN    → http://192.168.1.15:3000');
    console.log('====================================');
    console.log('  GET    /api/status       — relay states');
    console.log('  POST   /api/status       — update relay state');
    console.log('  POST   /api/command      — queue a relay command');
    console.log('  GET    /api/command      — RAK11160 polls this');
    console.log('  GET    /api/commands     — see all pending');
    console.log('  DELETE /api/commands     — clear queue');
    console.log('====================================');
});
