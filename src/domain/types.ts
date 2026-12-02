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
export interface Public { state: PublicState; text: string; at: number; versionSeq: number; publishedAt?: number }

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
}

/** "Bende de": the short text that also goes to the person you echoed. */
export interface EchoNote { to: string; text: string; at: number }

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
  sound: boolean;
  lock: boolean;
  notes: boolean;
  /** Gökyüzü: "Yakınımdakiler" turned on (off until you say yes) */
  near?: boolean;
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
  view: 'board' | 'list';
  hintSeen: boolean;
  promptDay: number | null;
  plus: boolean;
  notified: string[];
  hiddenNotes: string[];
}
