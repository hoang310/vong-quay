export interface Player {
  id: string;
  name: string;
  turnsUsed?: number;
  turnsLimit?: number;
  avoidItemId?: string;
  prizeMultiplier?: number;
}
export interface Item { id: string; name: string; icon: string; weight: number }
export interface Prize { id: string; name: string; icon: string; qty: number }
export interface Spin { id: string; playerId: string; playerName: string; turn: number; itemId: string; label: string; prizeId?: string; forced?: boolean; time: number }
export interface Settings { boostAt: number; early: number; late: number; guarantee: boolean }
export interface Audio { music: boolean; fx: boolean; musicVol: number; fxVol: number }
export interface State { players: Player[]; current: string; items: Item[]; prizes: Prize[]; history: Spin[]; settings: Settings; audio: Audio; pending: string | null }
