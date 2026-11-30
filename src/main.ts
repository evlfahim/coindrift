// CoinDrift browser UI: renders core state, wires keyboard/gamepad input.
import { createGame, applyAction, type GameState, type GameAction } from './core/game';
import { createHoldco, buyCapex, CAPEX_ITEMS, type HoldcoState } from './core/holdco';
import { audit, accountBalance, incomeStatement } from './core/ledger';
import { expectedSolution } from './core/puzzles';
import { ledgerFingerprint } from './core/replay';
import type { Room } from './core/rooms';

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const fmtMoney = (dollars: number) => `$${dollars.toFixed(2)}`;

let holdco: HoldcoState = loadHoldco();
let mode: '1p' | '2p' = '1p';
let state: GameState = createGame(seedFromUrl(), 4, holdco.owned);

function loadHoldco(): HoldcoState {
  try {
    const raw = localStorage.getItem('coindrift-holdco');
    if (raw) return JSON.parse(raw) as HoldcoState;
  } catch { /* ignore */ }
  return createHoldco();
}
function saveHoldco() {
  try { localStorage.setItem('coindrift-holdco', JSON.stringify(holdco)); } catch { /* ignore */ }
}

function seedFromUrl(): string {
  const params = new URLSearchParams(location.search);
  return params.get('seed') || `vault-${Math.floor(Math.random() * 1e6)}`;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function roomParams(room: Room): [string, string][] {
  const p = room.params;
  switch (room.type) {
    case 'reconcile': return [['Debit', fmtMoney(p.debit)], ['Credit', fmtMoney(p.credit)]];
    case 'hedge': return [['Asset value', fmtMoney(p.assetValue)], ['Volatility', `${p.volatility}%`], ['Hedge ratio', `${Math.round(p.hedgeRatio * 100)}%`]];
    case 'pay-debt': return [['Principal', fmtMoney(p.principal)], ['Rate', `${p.rate}%/q`], ['Quarters', `${p.quarters}`]];
    case 'arbitrage': return [['Rate A', `${p.rateA}¢`], ['Rate B', `${p.rateB}¢`], ['Amount', `${p.amount}`]];
  }
}

function primaryAction(): GameAction | null {
  switch (state.phase) {
    case 'puzzle': {
      const raw = ($('answer') as HTMLInputElement).value;
      const answer = parseFloat(raw);
      if (!isFinite(answer)) return null;
      return { type: 'solve', answer };
    }
    case 'move': return { type: 'move' };
    case 'hazard': return { type: 'hazard' };
    case 'bank': return { type: 'bank' };
    case 'quarter-close': return { type: 'next' };
    case 'gameover': return null;
  }
}

function doPrimary() {
  if (state.phase === 'gameover') { restart(); return; }
  const action = primaryAction();
  if (action) {
    applyAction(state, action);
    if (state.phase === 'move') ($('answer') as HTMLInputElement).value = '';
    render();
  }
}

function restart() {
  // bank leftover cash into holdco before starting a new run
  holdco.banked += state.banked + accountBalance(state.ledger, 'cash');
  saveHoldco();
  state = createGame(seedFromUrl(), 4, holdco.owned);
  ($('answer') as HTMLInputElement).value = '';
  render();
}

function toggleMode() {
  mode = mode === '1p' ? '2p' : '1p';
  render();
}

function render() {
  const room = state.rooms[state.roomIndex];
  $('mode-line').textContent = mode === '2p' ? '2P co-op — P1 keyboard · P2 gamepad' : '1P — keyboard';
  $('mode-btn').textContent = mode === '2p' ? 'Switch to 1P' : 'Switch to 2P';
  $('seed-line').textContent = `seed: ${state.seed}`;
  $('room-line').textContent = state.phase === 'gameover'
    ? (state.won ? 'All vaults cleared' : 'Liquidation')
    : `Room ${state.roomIndex + 1} / ${state.rooms.length}`;

  const btn = $('btn-primary') as HTMLButtonElement;
  const answerBox = $('puzzle-box');
  const phaseBox = $('phase-box');
  const hazard = $('hazard-meter');

  if (state.phase === 'gameover') {
    $('room-title').textContent = state.won ? 'The Books Close' : 'Liquidation Notice';
    $('room-desc').textContent = state.won
      ? 'Every vault reconciled. The auditor signs off.'
      : 'The Receiver has arrived. The ledger does not balance.';
    $('room-params').innerHTML = '';
    answerBox.style.display = 'none';
    phaseBox.innerHTML = state.won
      ? `<div class="gameover"><div class="notice">${escapeHtml(state.lastMessage)}</div></div>`
      : `<div class="liquidation-notice"><h3>Liquidation Notice</h3><p>${escapeHtml(state.lastMessage)}</p><p>Banked this run: ${fmt(state.banked)} · Cash on hand: ${fmt(accountBalance(state.ledger, 'cash'))}</p><p>The holdco office is open below — spend your banked fortune on capex, then start a new run.</p></div>`;
    hazard.innerHTML = '';
    btn.textContent = 'New Run';
    btn.disabled = false;
  } else {
    $('room-title').textContent = room.title;
    $('room-desc').textContent = room.description;
    $('room-params').innerHTML = roomParams(room)
      .map(([k, v]) => `<div class="param"><b>${k}</b>${v}</div>`).join('');
    answerBox.style.display = state.phase === 'puzzle' ? 'flex' : 'none';
    phaseBox.textContent = state.phase === 'puzzle' ? '' : `Phase: ${state.phase}`;
    if (state.phase === 'move') {
      const pct = Math.min(100, (state.tick / Math.max(1, state.hazardTick)) * 100);
      hazard.innerHTML = `<div class="meter-track"><div class="meter-fill" style="width:${pct}%"></div></div><div class="meter-label">Receiver arrives in ${Math.max(0, state.hazardTick - state.tick)} move(s)</div>`;
    } else {
      hazard.innerHTML = '';
    }
    btn.textContent = state.phase === 'puzzle' ? 'Submit'
      : state.phase === 'move' ? 'Move'
      : state.phase === 'hazard' ? 'Face the Receiver'
      : state.phase === 'bank' ? 'Bank it'
      : 'Next Room';
    btn.disabled = false;
  }

  // ledger table
  const tbody = document.querySelector('#ledger-table tbody')!;
  const rows: string[] = [];
  for (const [id, acc] of state.ledger.accounts) {
    const bal = accountBalance(state.ledger, id);
    rows.push(`<tr><td>${acc.name}</td><td class="${bal < 0 ? 'neg' : 'pos'}">${fmt(bal)}</td></tr>`);
  }
  tbody.innerHTML = rows.join('');
  const a = audit(state.ledger);
  const auditLine = $('audit-line');
  auditLine.textContent = a.ok ? '✓ Ledger balances (audit clean)' : `✗ Audit failed: ${a.errors.join('; ')}`;
  auditLine.className = a.ok ? 'ok' : 'bad';

  // statement
  const stmt = state.statement || incomeStatement(state.ledger);
  $('statement').innerHTML = `
    <div class="row"><span>Revenue</span><span>${fmt(stmt.totalRevenue)}</span></div>
    <div class="row"><span>Expenses</span><span>${fmt(stmt.totalExpenses)}</span></div>
    <div class="row total"><span>Net income</span><span>${fmt(stmt.netIncome)}</span></div>
    <div class="row"><span>Banked</span><span>${fmt(state.banked)}</span></div>`;
  $('auditor-note').textContent = state.auditorNote || 'No quarter-close yet.';

  // holdco office
  const holdcoPanel = $('holdco-panel');
  if (state.phase === 'gameover') {
    holdcoPanel.style.display = 'block';
    $('holdco-banked').textContent = `Holdco banked: ${fmt(holdco.banked)}`;
    $('holdco-items').innerHTML = CAPEX_ITEMS.map(item => {
      const owned = holdco.owned.includes(item.id);
      const afford = holdco.banked >= item.cost;
      return `<div class="capex-item ${owned ? 'owned' : ''}"><div class="info"><b>${item.name}</b><small>${item.description}</small></div><button data-capex="${item.id}" ${owned || !afford ? 'disabled' : ''}>${owned ? 'Owned' : fmt(item.cost)}</button></div>`;
    }).join('');
    holdcoPanel.querySelectorAll('button[data-capex]').forEach(b => {
      b.addEventListener('click', () => {
        const id = (b as HTMLButtonElement).dataset.capex!;
        if (buyCapex(holdco, id)) { saveHoldco(); render(); }
      });
    });
  } else {
    holdcoPanel.style.display = 'none';
  }

  // replay fingerprint
  $('replay-fingerprint').textContent = `fingerprint: ${ledgerFingerprint(state.ledger)}`;

  // log
  const log = $('log');
  log.innerHTML = state.log.slice().reverse().slice(0, 30).map(m => `<li>${escapeHtml(m)}</li>`).join('');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

// input
$('btn-primary').addEventListener('click', doPrimary);
$('mode-btn').addEventListener('click', toggleMode);
($('answer') as HTMLInputElement).addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); doPrimary(); }
});
window.addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement && e.key !== 'Enter') return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doPrimary(); }
  else if (e.key === '1') { doPrimary(); }
  else if (e.key === '2' && state.phase === 'move') { applyAction(state, { type: 'move' }); render(); }
  else if (e.key === '3' && state.phase === 'hazard') { applyAction(state, { type: 'hazard' }); render(); }
  else if (e.key === '4' && (state.phase === 'bank' || state.phase === 'quarter-close')) { doPrimary(); }
  else if (e.key === 'p' || e.key === 'P') { toggleMode(); }
});

// gamepad polling
let lastBtn = false;
function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const pad of pads) {
    if (!pad) continue;
    const pressed = pad.buttons[0]?.pressed ?? false;
    if (pressed && !lastBtn) doPrimary();
    lastBtn = pressed;
    break;
  }
  requestAnimationFrame(pollGamepad);
}
requestAnimationFrame(pollGamepad);

render();
