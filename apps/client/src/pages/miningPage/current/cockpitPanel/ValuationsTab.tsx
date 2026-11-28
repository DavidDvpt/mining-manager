import { CurrentMiningSessionResponse } from "@/api/generated/model"

interface ValuationTabProps {
    session:CurrentMiningSessionResponse
}

export function ValuationsTab({session}:ValuationTabProps) {
  return (
    <div>ValuationsTab</div>
  )
}