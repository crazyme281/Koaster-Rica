const JOURNAL = 'Koastal Rica International Multilingual Journal'
export default function LogoPair({ size = 'md', companyOnly = false }: { size?: 'md' | 'lg'; companyOnly?: boolean }) {
  return (<span className={`logopair ${size}`}>
    {!companyOnly && <img src="/logo-journal.jpg" alt="Koastal Rica journal logo" height="52"/>}</span>)
}
