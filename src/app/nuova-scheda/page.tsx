import { Suspense } from "react";
import { ChatScheda } from "./ChatScheda";

export default function NuovaSchedaPage() {
  return (
    <Suspense>
      <ChatScheda />
    </Suspense>
  );
}
