import { Component } from 'react';
import Page from './Page.jsx';

// Le détail de l'erreur est écrit dans la console par React, jamais à l'écran.
export default class GardeErreur extends Component {
  state = { plante: false };

  static getDerivedStateFromError() {
    return { plante: true };
  }

  render() {
    if (!this.state.plante) return this.props.children;
    return (
      <Page titre="Cette page a rencontré un problème">
        <button type="button" className="bouton" onClick={() => window.location.reload()}>
          Recharger la page
        </button>
      </Page>
    );
  }
}
