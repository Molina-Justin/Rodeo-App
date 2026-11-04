import { Link } from 'react-router'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'

export default function Dashboard() {
  return (
    <Page title="Dashboard">
      <EmptyState
        message="Log an attempt and your progress shows up here."
        action={
          <Button asChild variant="primary">
            <Link to="/problems">Browse problems</Link>
          </Button>
        }
      />
    </Page>
  )
}
