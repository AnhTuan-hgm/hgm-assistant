'use client'

import { ReviewList, useReview } from '@/components/review-list'

/** The Review tab (AnhTuan's Loom, 2026-11-05): the Review list of the AI page's whole-team view, on a page of its own. */
export default function ReviewPage() {
  const review = useReview()
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <ReviewList {...review} page className="max-w-3xl px-6 pt-8 pb-10 md:px-10" />
    </main>
  )
}
