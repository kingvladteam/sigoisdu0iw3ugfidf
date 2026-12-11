import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { canOrder, type Book } from "./site-data";
import { CART_STORAGE_KEY, restoreCart } from "./cart-storage";

export type CartItem = {
  /** Унікальний ключ позиції: slug + варіант обкладинки */
  key: string;
  slug: string;
  title: string;
  variant?: string;
  price: string;
  priceValue: number;
  cover: string;
  qty: number;
};

export type CartVariant = { label: string; priceValue: number };

type CartCtx = {
  items: CartItem[];
  count: number;
  total: number;
  add: (book: Book, qty?: number, variant?: CartVariant) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    try {
      setItems(restoreCart(localStorage.getItem(CART_STORAGE_KEY)));
    } catch {
      // localStorage may be unavailable in private browsing.
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore persistence failures; the in-memory cart remains usable.
    }
  }, [items, restored]);

  const add: CartCtx["add"] = (book, qty = 1, variant) => {
    if (!canOrder(book)) return;
    const key = variant ? `${book.slug}::${variant.label}` : book.slug;
    setItems((curr) => {
      const existing = curr.find((i) => (i.key ?? i.slug) === key);
      if (existing) {
        return curr.map((i) => ((i.key ?? i.slug) === key ? { ...i, qty: Math.min(99, i.qty + qty) } : i));
      }
      const priceValue = variant ? variant.priceValue : book.priceValue;
      return [
        ...curr,
        {
          key,
          slug: book.slug,
          title: book.title,
          variant: variant?.label,
          price: `${priceValue} грн`,
          priceValue,
          cover: book.cover,
          qty: Math.min(99, Math.max(1, Math.trunc(qty))),
        },
      ];
    });
  };

  const remove: CartCtx["remove"] = (key) =>
    setItems((c) => c.filter((i) => (i.key ?? i.slug) !== key));

  const setQty: CartCtx["setQty"] = (key, qty) =>
    setItems((c) =>
      c
        .map((i) => ((i.key ?? i.slug) === key ? { ...i, qty: Math.min(99, Math.max(1, Math.trunc(qty))) } : i))
        .filter((i) => i.qty > 0),
    );

  const clear = () => setItems([]);

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.qty * i.priceValue, 0);

  return (
    <Ctx.Provider value={{ items, count, total, add, remove, setQty, clear }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
