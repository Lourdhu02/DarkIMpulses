"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Gift, Plus, ShoppingBag, Trash2, Undo2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Bar, Chip, CountUp, Panel, PanelHeader, buttonClass, motion, AnimatePresence, EASE } from "@/components/kit";
import { ApiError } from "@/lib/api";
import { fmtRelative } from "@/lib/format";
import { useRewardAction } from "@/lib/queries";
import type { Rewards, ShopReward } from "@/lib/types";
import { cn } from "@/lib/utils";

const fail = (err: unknown) => toast.error(err instanceof ApiError || err instanceof Error ? err.message : "Request failed");
const field = "h-10 border-input bg-card shadow-none focus-visible:border-ocean";

function RewardCard({ reward, balance }: { reward: ShopReward; balance: number }) {
  const action = useRewardAction();
  const can = balance >= reward.cost;
  const redeem = () =>
    action.mutate(
      { method: "POST", path: `/api/rewards/shop/${reward.id}/redeem` },
      { onSuccess: () => toast.success(`Redeemed: ${reward.title}`, { description: `${reward.cost} points spent` }), onError: fail },
    );
  const remove = () =>
    action.mutate({ method: "DELETE", path: `/api/rewards/shop/${reward.id}` }, { onSuccess: () => toast(`Removed ${reward.title}`), onError: fail });

  return (
    <motion.li
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25, ease: EASE }}
      className={cn("lift flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4", can ? "border-cherry-line" : "border-border")}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", can ? "bg-cherry text-white" : "bg-mist text-steel")}>
          <Gift className="size-5" />
        </span>
        <button
          type="button"
          onClick={remove}
          disabled={action.isPending}
          aria-label={`Remove ${reward.title}`}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-paper hover:text-cherry disabled:opacity-50"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      <div className="min-w-0">
        <div className="truncate text-[0.9375rem] font-semibold">{reward.title}</div>
        {reward.note && <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{reward.note}</div>}
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        <Bar value={Math.min(balance, reward.cost)} max={reward.cost} tone="cherry" label={`${reward.title} progress`} />
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-sm font-semibold tabular-nums">
            {reward.cost} <span className="font-sans text-xs font-normal text-muted-foreground">points</span>
          </span>
          <button type="button" onClick={redeem} disabled={!can || action.isPending} className={buttonClass(can ? "cherry" : "outline", "sm")}>
            {can ? "Redeem" : `${reward.cost - balance} to go`}
          </button>
        </div>
      </div>
    </motion.li>
  );
}

function AddReward() {
  const action = useRewardAction();
  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const price = Number(cost);
  const valid = title.trim().length > 0 && Number.isInteger(price) && price >= 1 && price <= 100000;

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!valid) return;
    action.mutate(
      { method: "POST", path: "/api/rewards/shop", body: { title: title.trim(), cost: price, note: note.trim() } },
      {
        onSuccess: () => {
          toast.success(`Added ${title.trim()}`);
          setTitle("");
          setCost("");
          setNote("");
        },
        onError: fail,
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-3 rounded-xl border border-dashed border-ash p-4 sm:grid-cols-[2fr_1fr_2fr_auto] sm:items-end">
      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Reward</span>
        <Input value={title} maxLength={80} placeholder="Film night" onChange={(e) => setTitle(e.target.value)} className={field} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Price</span>
        <Input value={cost} inputMode="numeric" maxLength={6} placeholder="300" onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))} className={field} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Note</span>
        <Input value={note} maxLength={200} placeholder="Optional" onChange={(e) => setNote(e.target.value)} className={field} />
      </label>
      <button type="submit" disabled={!valid || action.isPending} className={buttonClass("solid", "md")}>
        <Plus className="size-4" />
        Add
      </button>
    </form>
  );
}

export function Shop({ rewards, className }: { rewards: Rewards; className?: string }) {
  const action = useRewardAction();
  const refund = (id: string, title: string) =>
    action.mutate({ method: "DELETE", path: `/api/rewards/redemptions/${id}` }, { onSuccess: () => toast(`Refunded ${title}`), onError: fail });

  return (
    <Panel className={className}>
      <PanelHeader
        label="Reward shop"
        title="Your own treats, paid for with points"
        icon={<ShoppingBag className="size-4 text-cherry" />}
        actions={
          <Chip tone="cherry">
            <CountUp value={rewards.balance} /> to spend
          </Chip>
        }
      />
      <div className="flex flex-col gap-5">
        {rewards.shop.length === 0 ? (
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            Nothing in the shop yet. Add something you actually want and give it a price. Level and XP never drop when you spend.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence initial={false}>
              {rewards.shop.map((r) => (
                <RewardCard key={r.id} reward={r} balance={rewards.balance} />
              ))}
            </AnimatePresence>
          </ul>
        )}
        <AddReward />
        {rewards.redemptions.length > 0 && (
          <div>
            <div className="label-caps mb-2">Redeemed</div>
            <ul className="divide-y divide-border">
              {rewards.redemptions.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtRelative(r.at)}</span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-cherry-deep">−{r.cost}</span>
                  <button
                    type="button"
                    onClick={() => refund(r.id, r.title)}
                    disabled={action.isPending}
                    aria-label={`Refund ${r.title}`}
                    title="Undo this redemption"
                    className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-paper hover:text-foreground disabled:opacity-50"
                  >
                    <Undo2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}
