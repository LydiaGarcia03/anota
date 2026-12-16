// Placeholder until Phase 1 (docs/roadmap.md): proves the setup builds, deploys and installs.
export default function App() {
  return (
    <main className="placeholder">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="96" height="96" />
      <h1>{__APP__.name}</h1>
      <p>Setup is working. v{__APP__.version}</p>
    </main>
  )
}
