// The data model, field for field the same as the v3 demo's state.
// Everything lives on the device. Asset files (photo, voice, drawing) are referenced by assetId.

export type BlockType = 'text' | 'voice' | 'photo' | 'drawing';
export interface Block {
  id: string;
  type: BlockType;
  text?: string;
  /** file in the app's private folder, for photo / voice / drawing */
  assetId?: string;
  /** voice length in seconds */
  duration?: number;
  /** drawing: the strokes themselves (so it stays sharp at any size) */
  strokes?: Stroke[];
  /** width / height of a photo or drawing */
  aspect?: number;
}

export type InkColor = 'ink' | 'accent' | 'rose' | 'sand';
/** one line of a drawing; points and width are relative to the drawing's width (0–1) */
export interface Stroke { c: InkColor; w: number; p: [number, number][] }

export interface Version {
  id: string;
  seq: number;
  createdAt: number;
  blocks: Block[];
}

/** A note you add later, tied to the version you were reading ("Not ekle"). */
export interface Reflection {
  id: string;
  versionSeq: number;
  createdAt: number;
  text: string;
}

export type ReminderState = 'scheduled' | 'fired' | 'cancelled';
export interface Reminder { at: number; state: ReminderState }

export type PublicState = 'pending' | 'published' | 'rejected' | 'withdrawn';
/** "Gökyüzüne bırak": an anonymous, redacted copy of one version. */
export interface Public {
  state: PublicState; text: string; at: number; versionSeq: number; publishedAt?: number;
  /** the server's id for it, once it has really gone up */
  sid?: string;
  /** which corner of the sky it goes to (aile, ozlem, …) */
  theme?: string;
  /** the last state the server has been told about (so a withdrawal is sent once) */
  synced?: PublicState;
  /** what has reached it so far, from the server: lights by kind (never who), "Bende de" words */
  recv?: { lights: Record<string, number>; echoes: { text: string; at: number }[] };
  /** waiting because today's limit is full: it goes up by itself later */
  held?: 'limit';
}

/** "Birine gönder" */
export type GrantMode = 'notify' | 'copy';
export type GrantView = 'queued' | 'scheduled' | 'available' | 'revoked' | 'expired';
export interface Grant {
  id: string;
  versionSeq: number;
  recipient: string;
  mode: GrantMode;
  deliverAt: number;
  openAt: number;
  expiry: number | null;
  state: 'active' | 'revoked';
  revokedAt?: number;
  createdAt: number;
  code: string;
  /** a real sending: the server's id and the link (its key lives only in the part after #) */
  sid?: string;
  url?: string;
}

/** "Bende de": the short text that also goes to the person you echoed. */
export interface EchoNote { to: string; text: string; at: number; /** delivered to the server */ sent?: boolean }

export type UnsaidState = 'draft' | 'kept' | 'sealed';
export interface Unsaid {
  id: string;
  state: UnsaidState;
  /** blocks while still a draft */
  draft: Block[] | null;
  /** fixed history; version 1 is the original and never changes */
  versions: Version[];
  reflections: Reflection[];
  shares: Grant[];
  reminder: Reminder | null;
  public: Public | null;
  /** index into HUES: its colour is its identity */
  hue: number;
  createdAt: number;
  updatedAt: number;
  /** where it sits in your universe (golden-angle spiral, can be dragged) */
  pos: { x: number; y: number };

  sealedUntil?: number | null;
  sealedAt?: number;
  sealTz?: string;
  earlyAt?: number | null;
  openedAt?: number;

  /** "Birine yaz": who it is for (a name, or '' while still unnamed) */
  to?: string;
  echoOf?: string | null;
  showTo?: boolean;
  note?: EchoNote;
  prompt?: string | null;
  future?: boolean;
  /** sample entry from "Örnek Unsaid'lerle dene" */
  demo?: boolean;
}

export interface Settings {
  photoPreviews: boolean;
  /** Gökyüzü: your own stars marked (bigger, ringed, "Senin"); off by default so the sky stays everyone's */
  markMine?: boolean;
  sound: boolean;
  lock: boolean;
  notes: boolean;
  /** Gökyüzü: "Yakınımdakiler" turned on (off until you say yes) */
  near?: boolean;
  /** Yakınımdakiler: a city-sized area code (geohash, 4 letters), never a position */
  cell?: string | null;
  /** isimsiz kullanım sayaçları; on unless turned off */
  usage?: boolean;
}

/** Gökyüzü (Human Space) progress: what you've seen, lit, hidden. Demo data until there is a server. */
export interface HumanState {
  introSeen: boolean;
  felt: string[];
  hidden: string[];
  round: string[];
  idx: number;
  seen: string[];
  theme: string;
  lights: Record<string, string>;
  slots: Record<string, (string | null)[]>;
  newIds: string[];
  lastVisit: number;
  cam: { x: number; y: number; z: number } | null;
}

/** Everything that is not an Unsaid: same keys as v3's state object. */
export interface AppState {
  v: 1;
  onboarded: boolean;
  seq: number;
  settings: Settings;
  /** demo-only time travel used by "Saati ileri al" in Sen */
  clockOffset: number;
  human: HumanState;
  camera: { x: number; y: number; z: number } | null;
  view: 'board' | 'list' | 'zaman';
  hintSeen: boolean;
  /** the sky said once that your universe is a locked cluster in it */
  mineHintSeen?: boolean;
  /** the sky said once that a cluster opens when you come close enough */
  regionHintSeen?: boolean;
  promptDay: number | null;
  plus: boolean;
  notified: string[];
  hiddenNotes: string[];
  /** when this phone moved from sample data to the real sky (the one-time clean-up ran) */
  liveSince?: number;
  /** set once the phone was wiped clean for the real test (everything before it was samples and tries) */
  fresh?: number;
  /** the location question was asked once, right after the first welcome */
  locAsked?: boolean;
  /** sky actions waiting for a connection: lights, reports, hides */
  outbox?: SkyOp[];
}

/** something you did in the sky that the server still has to hear about */
export type SkyOp =
  | { k: 'light'; id: string; kind: string }
  | { k: 'unlight'; id: string }
  | { k: 'report'; id: string; reason: 'zarar' | 'taciz' | 'kisisel' | 'spam' | 'diger'; block: boolean }
  | { k: 'hide'; id: string }
  | { k: 'withdraw'; sid: string };
