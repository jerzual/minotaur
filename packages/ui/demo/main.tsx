import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles/base.css';
import { Demo } from './Demo';

createRoot(document.getElementById('root') as HTMLElement).render(
	<StrictMode>
		<Demo />
	</StrictMode>,
);
