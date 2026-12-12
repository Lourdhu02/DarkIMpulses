"use client";

import { PageHeader } from "@/components/swiss";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttemptsPanel } from "./attempts-panel";
import { SessionsPanel } from "./sessions-panel";

const trigger =
  "h-10 flex-none rounded-none border-0 px-0 text-sm font-medium text-muted-foreground hover:text-foreground data-active:font-semibold data-active:text-foreground group-data-horizontal/tabs:after:bottom-[-1px] group-data-horizontal/tabs:after:h-[2px]";

export function HistoryView() {
  return (
    <>
      <PageHeader
        index={4}
        kicker="History"
        title="History"
        description="Every study session and quiz attempt. Add time you studied away from the timer, fix mistakes, or export your log."
      />
      <Tabs defaultValue="sessions" className="gap-10">
        <TabsList variant="line" className="h-auto w-full justify-start gap-8 rounded-none border-b border-border p-0">
          <TabsTrigger value="sessions" className={trigger}>
            Sessions
          </TabsTrigger>
          <TabsTrigger value="attempts" className={trigger}>
            Attempts
          </TabsTrigger>
        </TabsList>
        <TabsContent value="sessions">
          <SessionsPanel />
        </TabsContent>
        <TabsContent value="attempts">
          <AttemptsPanel />
        </TabsContent>
      </Tabs>
    </>
  );
}
