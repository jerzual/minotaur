import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './scripts/App';
import { applySettings, gameStore } from './state';
import './styles/index.css';

applySettings(gameStore);

createRoot(document.getElementById('root') as HTMLElement).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
