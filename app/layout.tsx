import './globals.css'
import './workspace.css'
import './floor/office.css'
import './floor/workspace.css'
import './floor/frame.css'
import './studio.css'
import './floor/press.css'
import './auxiliary.css'
import './teamHome.css'
import './deskFinish.css'
import './employee.css'
import './collaboration.css'
import './entry.css'
export const metadata = {
  title: 'TAO Office · AI 워크스페이스',
  description: '나만의 AI 팀을 구성하고 회의와 업무를 한곳에서 관리하세요.',
  icons: { icon: '/favicon.svg' },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
