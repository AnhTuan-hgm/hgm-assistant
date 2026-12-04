'use client'

import { useEffect, useState } from 'react'
import { Lightbulb02 } from '@untitledui/icons'
import { cx } from '@/lib/cx'
import { useLang } from '@/lib/i18n'

// What the screen can do, worded the way AnhTuan would ask for it (2026-10-16 Loom: rotating tips "so I can sometimes
// review the tip and know how to work with you").
const TIPS_EN = [
  'Say “morning” to plan your day: overview, new tasks, calendar blocks and the standup draft.',
  'Say “midday” to catch what came in since the standup.',
  'Say “EOD” to close finished tasks and draft the team update.',
  'Ask me to drop a message in Google Chat. Check the draft, then tap Send.',
  'Ask what is in an image someone sent you in Google Chat.',
  'Ask for a change on a site. Tap Run on the card to start it.',
  'Drop or paste an image, video, PDF, Word or Excel file, then ask about it.',
  'Paste a Loom or YouTube link, or a Google Docs or Sheets link, and ask about it.',
  'Drag a chat onto a group in the sidebar to file it there.',
  'Hold Space to talk, and let go when you are done.',
]
const TIPS_VI = [
  'Nói “morning” để lên kế hoạch ngày: tổng quan, task mới, lịch làm việc và bản nháp cập nhật.',
  'Nói “midday” để rà các đầu việc mới phát sinh từ buổi sáng.',
  'Nói “EOD” để đóng các task đã xong và soạn bản cập nhật cuối ngày.',
  'Nhờ gửi tin nhắn trên Google Chat, kiểm tra bản nháp rồi bấm Gửi.',
  'Hỏi nội dung trong ảnh ai đó vừa gửi cho anh trên Google Chat.',
  'Yêu cầu sửa trên một website, rồi bấm Chạy trên thẻ để bắt đầu.',
  'Kéo thả hoặc dán ảnh, video, PDF, Word hay Excel rồi hỏi về tệp đó.',
  'Dán link Loom, YouTube, Google Docs hoặc Sheets rồi đặt câu hỏi.',
  'Kéo một đoạn chat thả vào nhóm ở thanh bên để phân loại.',
  'Giữ phím Space để nói, và thả ra khi nói xong.',
]
const EVERY_MS = 8000

/** One tip under the photo, a new one every 8 seconds. Not a live region: a rotating announcement would only be noise. */
export function Tips() {
  const lang = useLang()
  const tips = lang === 'vi' ? TIPS_VI : TIPS_EN
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(true)
  useEffect(() => {
    let swap: ReturnType<typeof setTimeout> | undefined
    const id = setInterval(() => {
      setShown(false)
      swap = setTimeout(() => {
        setI((n) => (n + 1) % TIPS_EN.length)
        setShown(true)
      }, 200)
    }, EVERY_MS)
    return () => {
      clearInterval(id)
      clearTimeout(swap)
    }
  }, [])
  return (
    <p
      className={cx(
        'max-w-md px-4 text-center text-sm text-tertiary transition-opacity duration-200 motion-reduce:transition-none',
        shown ? 'opacity-100' : 'opacity-0',
      )}
    >
      {/* Inline, so on a two-line tip the bulb stays with the first word instead of floating in a column of its own. */}
      <Lightbulb02 aria-hidden="true" className="mr-1.5 inline size-4 -translate-y-px align-middle text-fg-warning-secondary" />
      {tips[i]}
    </p>
  )
}
