import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { StoreProvider } from '../store/StoreProvider'

/** Renders a page inside the shared store, like App does. No sample data unless asked for. */
export function renderWithStore(ui: ReactElement, { sampleData = false } = {}) {
  return render(<StoreProvider sampleData={sampleData}>{ui}</StoreProvider>)
}
