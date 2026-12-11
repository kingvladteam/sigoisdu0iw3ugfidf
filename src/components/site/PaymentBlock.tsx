import { useEffect, useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BANK_DETAILS, bankDetailsText, type PaymentSummary } from "@/lib/payment";

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Скопійовано");
  } catch {
    toast.error("Не вдалося скопіювати. Виділіть і скопіюйте текст вручну.");
  }
}

export function PaymentBlock({ payment }: { payment: PaymentSummary }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    let active = true;
    setQr("");
    import("qrcode").then((module) => module.default.toDataURL(payment.url, { width: 320, margin: 4, errorCorrectionLevel: "M" }))
      .then((url) => { if (active) setQr(url); })
      .catch(() => { if (active) toast.error("QR-код недоступний. Скористайтеся посиланням або реквізитами."); });
    return () => { active = false; };
  }, [payment.url]);

  return (
    <div className="mt-8 space-y-5 border-t border-border pt-6" aria-label="Оплата замовлення">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">Оплата замовлення</h2>
        <strong className="text-xl text-accent">{payment.total.toFixed(2)} грн</strong>
      </div>
      <div className="grid gap-2">
        <span className="text-sm text-muted-foreground">Призначення платежу</span>
        <p className="break-words text-sm">{payment.purpose}</p>
        <Button type="button" variant="outline" className="w-fit max-w-full whitespace-normal" onClick={() => copy(payment.purpose)}>
          <Copy className="h-4 w-4 shrink-0" /> Копіювати призначення
        </Button>
      </div>
      <div className="flex flex-col items-center gap-4">
        <div className="flex aspect-square w-60 max-w-full items-center justify-center" aria-live="polite">
          {qr ? <img src={qr} alt="QR-код для оплати замовлення" width={240} height={240} /> : <span className="text-sm text-muted-foreground">Готую QR-код…</span>}
        </div>
        <Button asChild className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
          <a href={payment.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> Перейти до оплати</a>
        </Button>
      </div>
      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer text-sm font-medium">Оплата за реквізитами</summary>
        <dl className="mt-4 grid gap-3 text-sm">
          {[
            ["Отримувач", BANK_DETAILS.recipient], ["IBAN", BANK_DETAILS.iban],
            ["ІПН/ЄДРПОУ", BANK_DETAILS.taxId], ["Банк", BANK_DETAILS.bank],
            ["МФО", BANK_DETAILS.mfo], ["ЄДРПОУ Банку", BANK_DETAILS.bankCode],
            ["Призначення платежу", payment.purpose],
          ].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="break-all">{value}</dd></div>)}
        </dl>
        <Button type="button" variant="outline" className="mt-4 w-full" onClick={() => copy(bankDetailsText(payment.purpose))}>
          <Copy className="h-4 w-4" /> Копіювати всі реквізити
        </Button>
      </details>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Якщо всі дані вказано правильно, після оплати очікуйте на відправлення замовлення.
        Якщо виникнуть питання щодо оплати або доставки, з вами зв’яжеться авторка в обраному
        месенджері за вказаним номером телефону або Telegram-контактом. Якщо зв’язатися в месенджері
        не вдасться — авторка зателефонує.
      </p>
      <p className="text-xs text-muted-foreground">У Telegram авторка пише лише з @ingi_gerda. Не переказуйте кошти стороннім особам.</p>
    </div>
  );
}