export default function Logo3D({ text = 'Danilo', size = 'lg' }) {
  return (
    <div className={`logo3d logo3d--${size}`} aria-label={text} role="img">
      {text.split('').map((ch, i) => (
        <span key={i} className="logo3d__ch" style={{ animationDelay: `${i * 0.08}s` }} data-ch={ch}>
          {ch}
        </span>
      ))}
    </div>
  )
}
