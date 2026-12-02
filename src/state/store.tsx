import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Block, Unsaid } from '../domain/types.ts';
import * as rules from '../domain/rules.ts';
import { repo } from '../data/repo';

interface Store {
  ready: boolean;
  items: Unsaid[];
  get(id: string): Unsaid | undefined;
  createDraft(text: string): Unsaid;
  update(u: Unsaid): void;
  remove(id: string): void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Unsaid[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { repo.all().then(list => { setItems(list); setReady(true); }); }, []);

  const update = useCallback((u: Unsaid) => {
    setItems(prev => [u, ...prev.filter(x => x.id !== u.id)]);
    void repo.put(u);
  }, []);
  const remove = useCallback((id: string) => { setItems(prev => prev.filter(x => x.id !== id)); void repo.remove(id); }, []);
  const createDraft = useCallback((text: string) => {
    const blocks: Block[] = [{ id: rules.uid(), type: 'text', text }];
    const u = rules.newUnsaid(Date.now(), blocks);
    update(u);
    return u;
  }, [update]);

  const value = useMemo<Store>(() => ({ ready, items, get: id => items.find(x => x.id === id), createDraft, update, remove }), [ready, items, createDraft, update, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}
