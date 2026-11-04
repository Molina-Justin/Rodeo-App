import { Link } from 'react-router'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'

export default function NotFound() {
  return (
    <Page title="Page not found">
      <EmptyState
        message="This page doesn't exist. Head back to the dashboard."
        action={
          <Button asChild>
            <Link to="/">Go to dashboard</Link>
          </Button>
        }
      />
    </Page>
  )
}
