import { Page } from '../components/layout/page'
import { EmptyState } from '../components/ui/empty-state'

export default function Export() {
  return (
    <Page title="Export">
      <EmptyState message="Pick categories to copy their attempts for an LLM." />
    </Page>
  )
}
