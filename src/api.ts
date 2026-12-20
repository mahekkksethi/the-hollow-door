import {
  CombatActionType,
  GameModeType,
  GhostInteractResponse,
  GhostMode,
  PublicGameSession,
  SimulationResponse,
} from './types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore parse failure
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const gameApi = {
  startSession: (startLevel = 1, mode: GameModeType = 'descent') =>
    requestJson<PublicGameSession>('/api/session/start', {
      method: 'POST',
      body: JSON.stringify({ start_level: startLevel, mode }),
    }),

  getSession: (sessionId: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}`),

  collectPickup: (sessionId: string, pickupId: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/pickup`, {
      method: 'POST',
      body: JSON.stringify({ pickup_id: pickupId }),
    }),

  useItem: (sessionId: string, itemId: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/item/use`, {
      method: 'POST',
      body: JSON.stringify({ item_id: itemId }),
    }),

  decideBargain: (sessionId: string, accept: boolean) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/bargain`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    }),

  pickInitialDoor: (sessionId: string, doorId: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/door/pick`, {
      method: 'POST',
      body: JSON.stringify({ door_id: doorId }),
    }),

  resolveFinalDoor: (sessionId: string, doorId: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/door/resolve`, {
      method: 'POST',
      body: JSON.stringify({ door_id: doorId }),
    }),

  combatAction: (sessionId: string, action: CombatActionType, itemId?: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/combat`, {
      method: 'POST',
      body: JSON.stringify({ action, item_id: itemId ?? null }),
    }),

  nextLevel: (sessionId: string) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/next-level`, {
      method: 'POST',
    }),

  askGhost: (sessionId: string, mode: GhostMode, playerPrompt?: string) =>
    requestJson<GhostInteractResponse>(`/api/session/${sessionId}/ghost`, {
      method: 'POST',
      body: JSON.stringify({ mode, player_prompt: playerPrompt ?? null }),
    }),

  claimRiddleReward: (sessionId: string, correct = true) =>
    requestJson<PublicGameSession>(`/api/session/${sessionId}/riddle-reward`, {
      method: 'POST',
      body: JSON.stringify({ correct }),
    }),

  simulate: (numDoors: number, revealCount: number, trials = 5000) =>
    requestJson<SimulationResponse>('/api/simulate', {
      method: 'POST',
      body: JSON.stringify({
        num_doors: numDoors,
        reveal_count: revealCount,
        trials,
      }),
    }),
};
