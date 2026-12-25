import { useSearchParams } from 'react-router-dom'
import { usePrGoOwnerEdition } from '../lib/prGoLaunchOwner'
import { isOwner2027Layout } from '../lib/owner2027'
export function useEditionBrand() {
  const [params] = useSearchParams()
  const { status } = usePrGoOwnerEdition()
  return isOwner2027Layout(status === 'allowed', params) ? 'Punta Rollers' : 'PR NEXT'
}
export default function EditionBrand() { return useEditionBrand() }
