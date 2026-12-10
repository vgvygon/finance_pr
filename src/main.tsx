import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { HashRouter } from 'react-router-dom';
import { store } from './store/store';
import { App } from './App';
import { SessionGate } from './components/SessionGate';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <HashRouter>
      <SessionGate>
        <App />
      </SessionGate>
    </HashRouter>
  </Provider>,
);
