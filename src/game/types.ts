export type ZoneId = 'mare' | 'craters' | 'highlands' | 'darkside'

export type RoverStatus = 'idle' | 'enroute' | 'charging' | 'lost'
export type OrderStatus = 'open' | 'claimed' | 'delivered' | 'lost' | 'expired'
export type GameStatus = 'playing' | 'won' | 'lost'
export type DeliveryOutcome = 'success' | 'failed'

export type DispatchReason = 'overweight' | 'battery' | 'busy' | 'closed' | 'ended' | 'afterHours'

export type SidebarTab = 'orders' | 'rovers' | 'run'
export type UiPhase = 'boot' | 'title' | 'game'

export interface Point {
  x: number
  y: number
}

export interface GeoPoint {
  lat: number
  lon: number
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface Zone {
  id: ZoneId
  name: string
  speedMult: number
  riskAdd: number
  fill: string
}

export interface RoverRoute {
  orderId: string
  from: GeoPoint
  via: GeoPoint
  to: GeoPoint
  elapsedMs: number
  durationMs: number
  batteryCost: number
  risk: number
}

export interface Rover extends GeoPoint {
  id: string
  name: string
  battery: number
  maxBattery: number
  capacity: number
  status: RoverStatus
  route?: RoverRoute
}

export interface Order extends GeoPoint {
  id: string
  title: string
  zoneId: ZoneId
  weight: number
  reward: number
  urgency: number
  baseRisk: number
  status: OrderStatus
  impossible?: boolean
}

export interface Delivery {
  id: string
  day: number
  roverId: string
  orderId: string
  outcome: DeliveryOutcome
  batterySpent: number
  creditsDelta: number
  ratingDelta: number
  risk: number
}

export interface GameEvent {
  id: string
  day: number
  type: string
  message: string
}

export interface GameMeta {
  id: 'game'
  day: number
  minutes: number
  credits: number
  rating: number
  status: GameStatus
  selectedOrderId: string | null
  selectedRoverId: string | null
}

export interface GameSnapshot {
  meta: GameMeta
  rovers: Rover[]
  orders: Order[]
  deliveries: Delivery[]
  events: GameEvent[]
}

export interface RouteEstimate {
  distance: number
  pixelDistance: number
  speedMult: number
  cargoFactor: number
  batteryCost: number
  risk: number
  roverZoneId: ZoneId
  orderZoneId: ZoneId
  durationMs: number
}

export interface DispatchGate {
  ok: boolean
  reasons: DispatchReason[]
}

export type Rng = () => number
