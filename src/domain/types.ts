export type BlockType = 'text' | 'photo' | 'voice' | 'drawing';

export interface Block {
  id: string;
  type: BlockType;
  text?: string;
  assetUri?: string;
  durationSec?: number;
}

export interface Version {
  seq: number;
  createdAt: number;
  blocks: Block[];
}

export interface Note {
  id: string;
  createdAt: number;
  text: string;
}

export type UnsaidState = 'draft' | 'kept' | 'sealed';

export interface Unsaid {
  id: string;
  createdAt: number;
  updatedAt: number;
  state: UnsaidState;
  /** blocks while still a draft */
  draft: Block[] | null;
  /** fixed history; the first one is the original and never changes */
  versions: Version[];
  sealedUntil: number | null;
  reminderAt: number | null;
  notes: Note[];
  hue: number;
}
