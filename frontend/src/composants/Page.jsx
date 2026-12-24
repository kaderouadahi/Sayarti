export default function Page({ titre, children }) {
  return (
    <>
      <div className="bandeau-titre">
        <h1>{titre}</h1>
      </div>
      <div className="contenu">{children}</div>
    </>
  );
}
