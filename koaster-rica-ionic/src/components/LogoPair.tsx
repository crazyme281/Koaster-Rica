const JOURNAL = 'Koaster Rica International Bilingual Journal'
export default function LogoPair({ size = 'md', companyOnly = false }: { size?: 'md' | 'lg'; companyOnly?: boolean }) {
  return (<span className={`logopair ${size}`}>
    <img src="/logo-company.jpg" alt={JOURNAL} height="52"/>
    {!companyOnly && <img src="/logo-journal.jpg" alt="Koaster Rica journal logo" height="52"/>}</span>)
}
