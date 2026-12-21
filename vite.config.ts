import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [react()],
	test: {
		projects: [
			{
				extends: true,
				test: {
					name: 'game',
					include: ['src/**/*.spec.ts'],
					environment: 'node',
				},
			},
			'packages/*',
		],
	},
});
