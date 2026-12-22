import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@minotaur/ui/base.css';
import App from './scripts/App';
import { applySettings, gameStore, syncSeedToUrl } from './state';
import './styles/index.css';

applySettings(gameStore);
syncSeedToUrl(gameStore);

createRoot(document.getElementById('root') as HTMLElement).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
