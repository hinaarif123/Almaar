"use client";

import { useState, useTransition } from "react";
import { transitionOrder, updateOrderDetails } from "@/actions/admin";
import { NEXT_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

export function OrderManager({
  orderId,
  status,
  tracking,
  notes,
  paymentStatus,
}: {
  orderId: string;
  status: OrderStatus;
  tracking: string;
  notes: string;
  paymentStatus: string;
}) {
  const next = NEXT_STATUSES[status];
  const [note, setNote] = useState("");
  const [trackingNumber, setTrackingNumber] = useState(tracking);
  const [internalNotes, setInternalNotes] = useState(notes);
  const [payment, setPayment] = useState(paymentStatus);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {next.map((target) => (
          <Button
            key={target}
            type="button"
            variant={target === "cancelled" || target === "returned" ? "danger" : "default"}
            disabled={pending}
            onClick={() => start(async () => {
              const result = await transitionOrder(orderId, target, note, trackingNumber);
              setMessage(result?.message ?? null);
              setNote("");
            })}
          >
            {target === "confirmed" ? "Confirm order" : `Mark ${ORDER_STATUS_LABELS[target]}`}
          </Button>
        ))}
      </div>
      <label className="block text-xs tracking-[0.14em] uppercase">
        Note for this status change
        <Textarea className="mt-2" value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="grid gap-4">
        <label className="text-xs tracking-[0.14em] uppercase">
          Tracking number
          <input className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} />
        </label>
        <label className="text-xs tracking-[0.14em] uppercase">
          Payment status
          <select className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm" value={payment} onChange={(event) => setPayment(event.target.value)}>
            <option value="unpaid">Unpaid</option>
            <option value="pending_verification">Pending verification</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
        <label className="text-xs tracking-[0.14em] uppercase">
          Internal notes
          <Textarea className="mt-2" value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => start(async () => {
            const result = await updateOrderDetails(orderId, internalNotes, trackingNumber, payment);
            setMessage(result?.message ?? null);
          })}
        >
          Save notes and payment
        </Button>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
    </div>
  );
}
