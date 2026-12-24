import Page from './Page.jsx';

export default function PageAttente({ titre, partie }) {
  return (
    <Page titre={titre}>
      <p>Écran à réaliser par {partie}</p>
    </Page>
  );
}
