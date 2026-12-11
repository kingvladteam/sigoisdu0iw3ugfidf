import { useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ShieldCheck, Send } from "lucide-react";
import { sendOrder } from "@/lib/order.functions";
import { orderSchema, type OrderInput } from "@/lib/order-schema";
import type { PaymentSummary } from "@/lib/payment";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useCart, type CartItem } from "@/lib/cart";

const DELIVERY_OPTIONS = [
  { value: "nova-poshta", label: "Нова пошта" },
  { value: "ukrposhta", label: "Укрпошта" },
  { value: "pickup", label: "Самовивіз" },
] as const;
const MESSENGERS = ["Telegram", "Viber", "WhatsApp"] as const;
export type DeliveryMethod = "nova-poshta" | "ukrposhta" | "pickup";

export function OrderForm({ items, onDeliveryChange, onOrderSuccess }: {
  items: CartItem[];
  onDeliveryChange?: (delivery: DeliveryMethod) => void;
  onOrderSuccess: (payment: PaymentSummary) => void;
}) {
  const sendOrderFn = useServerFn(sendOrder);
  const { clear } = useCart();
  const [delivery, setDelivery] = useState<DeliveryMethod>("nova-poshta");
  const [messenger, setMessenger] = useState<(typeof MESSENGERS)[number]>("Telegram");
  const [consentOffer, setConsentOffer] = useState(false);
  const [consentPrivacy, setConsentPrivacy] = useState(false);
  const consent = consentOffer && consentPrivacy;
  const mutation = useMutation({
    mutationFn: (data: OrderInput) => sendOrderFn({ data }),
    onSuccess: (result) => {
      onOrderSuccess(result.payment);
      clear();
    },
    onError: (error: Error) => toast.error(error.message || "Сталася помилка. Спробуйте ще раз."),
  });

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    if (!consent) { toast.error("Підтвердьте згоду з договором оферти та політикою конфіденційності."); return; }
    const fd = new FormData(event.currentTarget);
    const value = (key: string) => String(fd.get(key) || "").trim();
    const parsed = orderSchema.safeParse({
      firstName: value("firstName"), lastName: value("lastName"), patronymic: value("patronymic"),
      phone: value("phone"), messenger, telegram: messenger === "Telegram" ? value("telegram") : "",
      address: delivery === "pickup" ? "" : value("address"),
      branch: delivery === "pickup" ? "" : value("branch"), delivery, consent: true,
      comment: value("comment"),
      items: items.map((item) => ({ slug: item.slug, title: item.title, variant: item.variant,
        qty: item.qty, price: item.price, priceValue: item.priceValue })),
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message || "Перевірте дані замовлення."); return; }
    mutation.mutate(parsed.data);
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-border bg-card p-6 shadow-lg sm:p-8">
      <fieldset disabled={mutation.isPending} className="grid min-w-0 gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Прізвище" name="lastName" required><Input id="lastName" name="lastName" required maxLength={80} placeholder="Ваше прізвище" autoComplete="family-name" /></Field>
          <Field label="Ім'я" name="firstName" required><Input id="firstName" name="firstName" required maxLength={80} placeholder="Ваше ім'я" autoComplete="given-name" /></Field>
          <Field label="По батькові" name="patronymic" required><Input id="patronymic" name="patronymic" required maxLength={80} placeholder="Ваше по батькові" autoComplete="additional-name" /></Field>
        </div>
        <Field label="Номер телефону" name="phone" required><Input id="phone" name="phone" type="tel" required minLength={9} maxLength={40} placeholder="+380 __ ___ __ __" autoComplete="tel" /></Field>
        <div className="grid gap-2" role="group" aria-label="Месенджер для зв’язку">
          <Label className="text-sm">Месенджер для зв’язку</Label>
          <div className="grid grid-cols-3 gap-2">
            {MESSENGERS.map((option) => <Button key={option} type="button" variant="outline" aria-pressed={messenger === option}
              onClick={() => setMessenger(option)} className={`px-2 ${messenger === option ? "border-accent bg-accent/10 text-foreground" : "text-muted-foreground"}`}>{option}</Button>)}
          </div>
        </div>
        {messenger === "Telegram" && <Field label="Telegram нікнейм / контакт" name="telegram"><Input id="telegram" name="telegram" maxLength={80} placeholder="@Ваш_нікнейм (за наявності)" /></Field>}
        <div className="grid gap-2" role="group" aria-label="Спосіб доставки">
          <Label className="text-sm">Спосіб доставки <span className="text-accent">*</span></Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {DELIVERY_OPTIONS.map((option) => <Button key={option.value} type="button" variant="outline" aria-pressed={delivery === option.value}
              onClick={() => { setDelivery(option.value); onDeliveryChange?.(option.value); }}
              className={`h-auto whitespace-normal py-2.5 ${delivery === option.value ? "border-accent bg-accent/10 text-foreground" : "text-muted-foreground"}`}>{option.label}</Button>)}
          </div>
          <p className="text-xs text-muted-foreground">{delivery === "pickup"
            ? "Самовивіз із м. Київ — безкоштовно, за попередньою домовленістю."
            : "Нова пошта та Укрпошта — за тарифами перевізника. На замовлення від 1000 грн доставка безкоштовна."}</p>
        </div>
        {delivery !== "pickup" && <div className="grid gap-4">
          <Field label="Адреса" name="address" required><Input id="address" name="address" required maxLength={300} placeholder="Населений пункт, вулиця, адреса доставки" autoComplete="street-address" /></Field>
          <Field label="Номер відділення" name="branch" required><Input id="branch" name="branch" required maxLength={80} placeholder={delivery === "nova-poshta" ? "Номер відділення Нової пошти" : "Номер відділення Укрпошти"} /></Field>
        </div>}
        <Field label="Коментар" name="comment"><Textarea id="comment" name="comment" maxLength={1000} rows={3} placeholder="Додаткові побажання до замовлення" /></Field>
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs leading-relaxed text-foreground/80">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <span>Після підтвердження замовлення ви отримаєте реквізити для оплати. Якщо виникнуть питання, з вами зв’яжеться лише авторка в обраному месенджері або зателефонує. У Telegram — <a href="https://t.me/ingi_gerda" target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">@ingi_gerda</a>.</span>
        </div>
        <div className="mt-1 grid gap-2.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-foreground/80">
            <input type="checkbox" checked={consentOffer} onChange={(event) => setConsentOffer(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-accent)]" />
            <span>Я погоджуюсь з умовами <Link to="/offer" target="_blank" className="font-medium text-accent hover:underline">договору публічної оферти</Link>.</span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-foreground/80">
            <input type="checkbox" checked={consentPrivacy} onChange={(event) => setConsentPrivacy(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-accent)]" />
            <span>Я погоджуюсь з <Link to="/privacy" target="_blank" className="font-medium text-accent hover:underline">політикою конфіденційності</Link> та даю згоду на обробку моїх персональних даних (ПІБ, номер телефону, контакти та адреса доставки) для оформлення й доставки замовлення.</span>
          </label>
        </div>
        <Button type="submit" size="lg" disabled={mutation.isPending || items.length === 0 || !consent} className="mt-2 bg-accent text-accent-foreground transition-all duration-300 hover:scale-[1.02] hover:bg-accent/90 active:scale-95">
          <Send className="h-4 w-4" />{mutation.isPending ? "Надсилаю…" : "Підтвердити замовлення"}
        </Button>
      </fieldset>
    </form>
  );
}

function Field({ label, name, required, children }: { label: string; name: string; required?: boolean; children: ReactNode }) {
  return <div className="grid min-w-0 gap-1.5"><Label htmlFor={name} className="text-sm">{label} {required && <span className="text-accent">*</span>}</Label>{children}</div>;
}
