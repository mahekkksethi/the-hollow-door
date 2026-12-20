export type GameModeType = 'descent' | 'explore' | 'gauntlet';
export type DoorOutcomeType = 'prize' | 'empty' | 'monster' | 'cache' | 'trap';
export type RoundPhase = 'pick_initial' | 'decide_stay_switch' | 'combat' | 'resolved' | 'game_over';
export type GhostMode = 'whisper' | 'riddle' | 'bargain';
export type CombatActionType = 'attack' | 'defend' | 'run' | 'use_item';

export interface InventoryItem {
  id: string;
  name: string;
  kind: 'weapon' | 'consumable' | 'relic';
  description: string;
  attack_bonus: number;
  defence_bonus: number;
  heal_amount: number;
  stamina_amount: number;
  luck_bonus: number;
  equipped: boolean;
}

export interface PlayerStats {
  hp: number;
  max_hp: number;
  stamina: number;
  max_stamina: number;
  attack: number;
  defence: number;
  luck: number;
  xp: number;
  level: number;
  score: number;
  floors_cleared: number;
  stays_count: number;
  switches_count: number;
  prizes_found: number;
  monsters_slain: number;
  bargains_struck: number;
  inventory: InventoryItem[];
}

export interface ShuffleSwap {
  step: number;
  pos_a: number;
  pos_b: number;
  door_a_id: string;
  door_b_id: string;
}

export interface PublicDoorState {
  door_id: string;
  numeral: string;
  title: string;
  sigil: string;
  position: number;
  is_player_choice: boolean;
  is_revealed: boolean;
  is_opened: boolean;
  revealed_hint: string | null;
  outcome: DoorOutcomeType | null;
}

export interface ProbabilityBreakdown {
  total_doors: number;
  revealed_count: number;
  remaining_unopened: number;
  stay_probability: number;
  switch_each_probability: number;
  stay_fraction: string;
  switch_fraction: string;
  optimal_strategy: 'switch' | 'stay' | 'equal';
  explanation: string;
}

export interface MonsterState {
  id: string;
  name: string;
  title: string;
  silhouette: 'stalker' | 'sentinel' | 'choir' | 'warden';
  hp: number;
  max_hp: number;
  attack: number;
  defence: number;
  agility: number;
  xp_reward: number;
  score_reward: number;
  intent: string;
  escape_probability: number;
}

export interface BargainOffer {
  offer_id: string;
  title: string;
  cost_label: string;
  reward_label: string;
  ghost_pitch: string;
  accepted: boolean;
  declined: boolean;
}

export interface ExplorePickup {
  pickup_id: string;
  name: string;
  kind: 'shrine' | 'chest' | 'lore';
  x: number;
  y: number;
  collected: boolean;
  description: string;
}

export interface LevelPublicInfo {
  level_number: number;
  name: string;
  subtitle: string;
  num_doors: number;
  reveal_count: number;
  shuffles_doors: boolean;
  shuffle_swaps_count: number;
  has_monsters: boolean;
  has_bargain: boolean;
  ambient_tint: string;
  corridor_width: number;
  corridor_height: number;
  intro_narration: string;
}

export interface PublicGameSession {
  session_id: string;
  phase: RoundPhase;
  level: LevelPublicInfo;
  player: PlayerStats;
  doors: PublicDoorState[];
  initial_door_id: string | null;
  final_door_id: string | null;
  did_switch: boolean | null;
  shuffle_history: ShuffleSwap[];
  probabilities: ProbabilityBreakdown | null;
  active_monster: MonsterState | null;
  active_bargain: BargainOffer | null;
  pickups: ExplorePickup[];
  combat_log: string[];
  round_summary: string | null;
  ghost_line: string;
  ghost_mood: 'cryptic' | 'amused' | 'unsettling' | 'ominous' | 'merciful';
  ai_online: boolean;
  game_mode?: GameModeType;
}

export interface GhostInteractResponse {
  mode: GhostMode;
  dialogue: string;
  mood: 'cryptic' | 'amused' | 'unsettling' | 'ominous' | 'merciful';
  subtle_clue: string;
  riddle_question: string | null;
  riddle_options: string[];
  riddle_answer_index: number | null;
  bargain: BargainOffer | null;
  source: 'gemini' | 'fallback';
}

export interface SimulationResponse {
  num_doors: number;
  reveal_count: number;
  trials: number;
  stay_win_rate: number;
  switch_win_rate: number;
  theoretical_stay: number;
  theoretical_switch: number;
}
